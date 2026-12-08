import pg from "pg";
import { betterAuth } from "better-auth";
import { createHash } from "node:crypto";
import {
  defaults,
  effective,
  type Catalog,
  type Entry,
  type Kind,
} from "./schema.ts";
export const pool = new pg.Pool({
  connectionString: process.env["DATABASE_URL"],
  max: 4,
  connectionTimeoutMillis: 6000,
  options: "-c search_path=berk,public",
});
export type DB = Pick<pg.PoolClient, "query">;
export class Failure extends Error {
  status: number;
  extra: unknown;
  constructor(code: string, status = 400, extra?: unknown) {
    super(code);
    this.status = status;
    this.extra = extra;
  }
}
export function fail(code: string, status = 400, extra?: unknown): never {
  throw new Failure(code, status, extra);
}
export function ensureDB() {
  if (!process.env["DATABASE_URL"]) fail("unconfigured", 503);
}
export async function transaction<T>(fn: (db: DB) => Promise<T>) {
  ensureDB();
  const conn = await pool.connect();
  try {
    await conn.query("begin");
    await conn.query("select pg_advisory_xact_lock(784310529)");
    const out = await fn(conn);
    await conn.query("commit");
    return out;
  } catch (e) {
    await conn.query("rollback");
    throw e;
  } finally {
    conn.release();
  }
}
let authInstance: ReturnType<typeof makeAuth> | undefined;
function makeAuth() {
  ensureDB();
  if (!process.env["BETTER_AUTH_SECRET"] || !process.env["BETTER_AUTH_URL"])
    fail("unconfigured", 503);
  return betterAuth({
    logger: { disabled: true },
    database: pool,
    baseURL: process.env["BETTER_AUTH_URL"]!,
    secret: process.env["BETTER_AUTH_SECRET"]!,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      autoSignIn: false,
    },
    session: { expiresIn: 8 * 3600 },
    advanced: { disableCSRFCheck: false },
    telemetry: { enabled: false },
  });
}
export function auth() {
  return (authInstance ??= makeAuth());
}
export async function actor(req: Request) {
  const session = await auth().api.getSession({ headers: req.headers });
  if (!session) fail("login", 401);
  const email = session.user.email.toLowerCase();
  const { rows } = await pool.query("select role from staff where email=$1", [
    email,
  ]);
  if (!rows[0] || rows[0].role === "disabled") fail("forbidden", 403);
  return { email, role: String(rows[0].role) };
}
export function permit(a: { role: string }, ...roles: string[]) {
  if (a.role !== "owner" && !roles.includes(a.role)) fail("forbidden", 403);
}
export async function audit(
  db: DB,
  who: string,
  kind: string,
  id: string,
  detail: unknown,
) {
  await db.query(
    "insert into audit(actor,kind,subject,detail) values($1,$2,$3,$4::jsonb)",
    [who, kind, id, JSON.stringify(detail)],
  );
}
export async function save(db: DB, kind: Kind, id: string, doc: unknown) {
  await db.query(
    "insert into entries values($1,$2,$3) on conflict(kind,id) do update set doc=excluded.doc",
    [kind, id, doc],
  );
}
export async function entries<K extends Kind>(
  db: DB,
  kind: K,
): Promise<Entry<K>[]> {
  return (
    await db.query("select id,doc from entries where kind=$1 order by id", [
      kind,
    ])
  ).rows.map((r) => ({ ...r.doc, id: r.id }));
}
export async function catalog(db: DB = pool, preview = ""): Promise<Catalog> {
  ensureDB();
  const sets = await db.query("select kind,id,doc from entries order by id");
  const list = <K extends Kind>(kind: K): Entry<K>[] =>
    sets.rows
      .filter((r) => r.kind === kind)
      .map((r) => ({ ...r.doc, id: r.id }));
  const mediaAlts = new Map(
    (await db.query("select id,alt from uploads")).rows.map((r) => [
      "/media/" + r.id,
      r.alt,
    ]),
  );
  const products = list("product")
    .filter((v) => v.state === "published" || v.id === preview)
    .map(({ note, external, ...v }) => ({
      ...v,
      gallery: v.gallery.map((g) => {
        const alt = mediaAlts.get(g.src);
        return {
          ...g,
          alt: { ru: alt?.ru || g.alt.ru, tk: alt?.tk || g.alt.tk },
        };
      }),
    }));
  const ids = new Set(products.map((p) => p.id)),
    variants = list("variant")
      .filter((v) => ids.has(v.product))
      .map(({ cost, external, ...v }) => ({ ...v, current: effective(v) }));
  const skus = new Set(variants.map((v) => v.id)),
    salons = list("salon").filter((s) => s.active);
  const stock = (
    await db.query(
      "select sku,salon,physical-reserved as available from stock order by sku,salon",
    )
  ).rows.filter((s) => skus.has(s.sku) && salons.some((p) => p.id === s.salon));
  return {
    categories: list("category"),
    collections: list("collection"),
    settings:
      list("settings")[0] ??
      ({ ...defaults, id: "store" } as Catalog["settings"]),
    pages: list("page"),
    projects: list("project"),
    products,
    variants,
    salons,
    stock,
  };
}
export async function limit(req: Request, action: string, max: number) {
  // Only the platform-issued address is trusted on Vercel. Other hosts share a quota unless configured behind a sanitizing proxy.
  const ip = process.env["VERCEL"]
    ? req.headers.get("x-vercel-forwarded-for")
    : null;
  const k = createHash("sha256")
    .update(action + "|" + (ip ?? "local"))
    .digest("hex");
  const q = await pool.query(
    `insert into rate_limits values($1,1,now()+interval '10 minutes') on conflict(key) do update set hits=case when rate_limits.until<now() then 1 else rate_limits.hits+1 end,until=case when rate_limits.until<now() then excluded.until else rate_limits.until end returning hits`,
    [k],
  );
  if (q.rows[0].hits > max) fail("rate", 429);
}
