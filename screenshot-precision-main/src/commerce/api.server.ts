import { z } from "zod";
import {
  actor,
  audit,
  auth,
  catalog,
  ensureDB,
  fail,
  Failure,
  limit,
  permit,
  pool,
  transaction,
} from "./db.server.ts";
import {
  changeOrder,
  getQuote,
  measure,
  order,
  schedule,
} from "./orders.server.ts";
import {
  duplicate,
  importCSV,
  listAdmin,
  prices,
  putEntry,
  role,
  stock,
} from "./admin.server.ts";
import { bounded, getImage, mediaAction, upload } from "./media.server.ts";
import { key } from "./schema.ts";
import { oldRequests, contactOld } from "./legacy.server.ts";
const json = (v: unknown, status = 200) =>
  Response.json(v, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
export async function api(req: Request): Promise<Response> {
  try {
    const url = new URL(req.url),
      p = url.pathname.replace(/^\/api\/store\/?/, "");
    ensureDB();
    if (url.pathname.startsWith("/media/") && req.method === "GET")
      return await getImage(url.pathname.slice(7));
    if (url.pathname === "/sitemap.xml") {
      const base = process.env["PUBLIC_URL"] ?? process.env["BETTER_AUTH_URL"];
      if (!base) fail("unconfigured", 503);
      const data = await catalog();
      const paths = [
        "",
        "/catalog",
        "/measure",
        ...data.products.map((x) => "/door/" + x.id),
        ...data.pages.map((x) => "/page/" + x.id),
      ];
      const root = new URL(base).origin;
      return new Response(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          ["tk", "ru"]
            .flatMap((l) =>
              paths.map(
                (s) => "<url><loc>" + root + "/" + l + s + "</loc></url>",
              ),
            )
            .join("") +
          "</urlset>",
        { headers: { "Content-Type": "application/xml" } },
      );
    }
    if (req.method === "GET") {
      if (p === "catalog") return json(await catalog());
      const a = await actor(req);
      if (p === "me") return json(a);
      if (p === "assignees") {
        permit(a, "sales");
        return json(
          (
            await pool.query(
              "select email from staff where role in ('owner','sales') order by email",
            )
          ).rows.map((r) => r.email),
        );
      }
      if (p === "preview") {
        permit(a, "content");
        return json(await catalog(pool, key.parse(url.searchParams.get("id"))));
      }
      if (p === "dashboard") {
        const sales = ["owner", "sales"].includes(a.role),
          warehouse = ["owner", "warehouse"].includes(a.role),
          days = z.coerce
            .number()
            .int()
            .min(1)
            .max(366)
            .parse(url.searchParams.get("days") || 30);
        const q = sales
          ? (
              await pool.query(
                "select count(*) filter(where status='new')::int as orders,coalesce(sum(total) filter(where status='delivered' and created>=now()-$1*interval '1 day'),0)::text as revenue from orders",
                [days],
              )
            ).rows[0]
          : {};
        if (sales)
          q.measures = (
            await pool.query(
              "select count(*)::int as n from measures where status='new'",
            )
          ).rows[0].n;
        if (warehouse)
          q.low = (
            await pool.query(
              "select count(*)::int as n from stock where physical-reserved<=2",
            )
          ).rows[0].n;
        return json(q);
      }
      if (p === "history") {
        const kind = z
          .enum(["order", "stock", "measure"])
          .parse(url.searchParams.get("kind"));
        permit(a, ...(kind === "stock" ? ["warehouse"] : ["sales"]));
        return json(
          (
            await pool.query(
              "select at,actor,detail from audit where kind=$1 and subject=$2 order by id desc",
              [kind, url.searchParams.get("id")],
            )
          ).rows,
        );
      }
      if (p === "list/legacy") {
        permit(a, "sales");
        return json(await oldRequests());
      }
      if (p.startsWith("list/")) return json(await listAdmin(a, p.slice(5)));
      fail("missing", 404);
    }
    if (req.method !== "POST") fail("method", 405);
    const expected = new URL(process.env["BETTER_AUTH_URL"] ?? req.url).origin;
    if (req.headers.get("origin") !== expected) fail("origin", 403);
    if (p === "upload") {
      const a = await actor(req);
      permit(a, "content");
      return json(await upload(req, url.searchParams.get("id")));
    }
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      fail("invalid", 415);
    const buffer = await bounded(req, 550000);
    let body;
    try {
      body = JSON.parse(buffer.toString("utf8"));
    } catch {
      fail("invalid");
    }
    if (p === "login") {
      await limit(req, "login", 20);
      const data = z
        .object({ email: z.email(), password: z.string().min(1).max(200) })
        .parse(body);
      const r = await auth().api.signInEmail({
        body: data,
        headers: req.headers,
        asResponse: true,
      });
      if (!r.ok) fail("credentials", 401);
      const h = new Headers({
        "Cache-Control": "no-store",
        "Content-Type": "application/json",
      });
      for (const c of r.headers.getSetCookie()) h.append("set-cookie", c);
      return new Response('{"ok":true}', { headers: h });
    }
    if (p === "logout")
      return await auth().api.signOut({
        headers: req.headers,
        asResponse: true,
      });
    if (p === "quote") {
      await limit(req, "quote", 400);
      return json(await getQuote(body));
    }
    if (p === "order") {
      await limit(req, "order", 60);
      return json(await order(body));
    }
    if (p === "measure") {
      await limit(req, "measure", 30);
      return json(await measure(body));
    }
    const a = await actor(req);
    if (p === "save") return json(await putEntry(a, body));
    if (p === "duplicate") return json(await duplicate(a, key.parse(body.id)));
    if (p === "stock") return json(await stock(a, body));
    if (p === "role") return json(await role(a, body));
    if (p === "new-staff") {
      permit(a);
      const b = z
        .object({
          name: z.string().trim().min(1).max(120),
          email: z.email().toLowerCase(),
          password: z.string().min(12).max(128),
          role: z.enum(["content", "warehouse", "sales", "owner"]),
        })
        .parse(body);
      await auth().api.signUpEmail({
        body: { name: b.name, email: b.email, password: b.password },
      });
      return json(await role(a, b));
    }
    if (p === "prices") return json(await prices(a, body));
    if (p === "import") return json(await importCSV(a, body));
    if (p === "media") {
      permit(a, "content");
      return json(await mediaAction(body));
    }
    if (p === "legacy-status") {
      permit(a, "sales");
      return json(await contactOld(body.id, a.email));
    }
    if (p === "schedule") {
      permit(a, "sales");
      return json(await schedule(body, a.email));
    }
    if (p === "order-status") {
      permit(a, "sales");
      return json(await changeOrder(body, a.email));
    }
    if (p === "linked-order") {
      permit(a, "sales");
      return json(await order(body, a.email));
    }
    fail("missing", 404);
  } catch (e) {
    if (e instanceof Failure)
      return json({ error: e.message, detail: e.extra }, e.status);
    if (e instanceof z.ZodError)
      return json(
        { error: "invalid", fields: e.issues.map((i) => i.path.join(".")) },
        422,
      );
    if (e && typeof e === "object" && "statusCode" in e)
      return json({ error: "invalid" }, 400);
    return json({ error: "service" }, 503);
  }
}
