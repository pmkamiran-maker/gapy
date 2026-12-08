import { z } from "zod";
import { parse } from "csv-parse/sync";
import { createHash } from "node:crypto";
import { schemas, key, kinds, type Kind } from "./schema.ts";
import {
  audit,
  entries,
  fail,
  permit,
  pool,
  save,
  transaction,
  type DB,
} from "./db.server.ts";
export type Staff = { email: string; role: string };
export const inventoryRoles = ["warehouse"];
const editors = ["content"];
const validRoles = [
  "owner",
  "content",
  "sales",
  "warehouse",
  "disabled",
] as const;
export function sectionAccess(a: Staff, section: string) {
  if (["orders", "measures"].includes(section)) permit(a, "sales");
  else if (section === "stock") permit(a, "warehouse", "sales");
  else if (["audit", "staff", "import", "prices"].includes(section)) permit(a);
  else if (section === "salon") permit(a, "content", "warehouse");
  else if (section !== "dashboard") permit(a, ...editors);
}
export async function putEntry(a: Staff, raw: unknown) {
  const b = z
    .object({
      kind: z.enum(kinds),
      id: key,
      doc: z.record(z.string(), z.unknown()),
    })
    .parse(raw);
  sectionAccess(a, b.kind);
  return transaction(async (db) => {
    const old = (
      await db.query("select doc from entries where kind=$1 and id=$2", [
        b.kind,
        b.id,
      ])
    ).rows[0]?.doc;
    if (b.kind === "settings" && b.id !== "store") fail("invalid");
    if (b.kind === "product" && a.role !== "owner")
      b.doc["note"] = old?.note ?? "";
    if (b.kind === "variant" && a.role !== "owner")
      b.doc["cost"] = old?.cost ?? null;
    const doc = schemas[b.kind].parse(b.doc);
    const exists = async (kind: Kind, id: string) =>
      (
        await db.query("select 1 from entries where kind=$1 and id=$2", [
          kind,
          id,
        ])
      ).rowCount;
    if (b.kind === "product") {
      const doc = schemas.product.parse(b.doc);
      if (
        !(await exists("category", doc.category)) ||
        (doc.collection && !(await exists("collection", doc.collection)))
      )
        fail("reference");
      if (
        new Set(doc.components.map((x) => x.sku)).size !== doc.components.length
      )
        fail("duplicate");
      for (const c of doc.components) {
        const variant = (
          await db.query(
            "select doc from entries where kind='variant' and id=$1",
            [c.sku],
          )
        ).rows[0];
        if (!variant || variant.doc.product === b.id) fail("reference");
        for (const id of c.variants ?? []) {
          const opt = (
            await db.query(
              "select doc from entries where kind='variant' and id=$1",
              [id],
            )
          ).rows[0];
          if (opt?.doc.product !== b.id) fail("reference");
        }
      }
      if (
        doc.state === "published" &&
        (!doc.name.ru ||
          !doc.name.tk ||
          !(
            await db.query(
              "select 1 from entries where kind='variant' and doc->>'product'=$1",
              [b.id],
            )
          ).rowCount)
      )
        fail("publish");
    }
    if (
      "product" in doc &&
      doc.product &&
      !(await exists("product", doc.product))
    )
      fail("reference");
    if (b.kind === "variant" && old && old.product !== b.doc["product"])
      fail("reference");
    if ("included" in doc) {
      const p = (
        await db.query(
          "select doc from entries where kind='product' and id=$1",
          [doc.product],
        )
      ).rows[0];
      if (
        doc.included.some(
          (k) => !p?.doc.components.some((c: { sku: string }) => c.sku === k),
        )
      )
        fail("reference");
    }
    await save(db, b.kind, b.id, doc);
    if (b.kind === "variant")
      await audit(db, a.email, "price", b.id, {
        before: old?.price ?? null,
        after: b.doc["price"],
        promo: b.doc["promo"],
      });
    return { id: b.id };
  });
}
export async function duplicate(a: Staff, id: string) {
  permit(a, "content");
  return transaction(async (db) => {
    const product = (await entries(db, "product")).find((p) => p.id === id);
    if (!product) fail("missing", 404);
    const dest = id.slice(0, 65) + "-" + crypto.randomUUID().slice(0, 8);
    const variants = (await entries(db, "variant")).filter(
      (v) => v.product === id,
    );
    const copies = new Map(
      variants.map((v) => [
        v.id,
        v.id.slice(0, 52) + "-" + crypto.randomUUID().slice(0, 12),
      ]),
    );
    const { id: _, ...p } = product;
    await save(db, "product", dest, {
      ...p,
      components: p.components.map((c) => ({
        ...c,
        variants: (c.variants ?? []).flatMap((k) =>
          copies.has(k) ? [copies.get(k)!] : [],
        ),
      })),
      external: "",
      note: a.role === "owner" ? p.note : "",
      state: "draft",
      name: { ru: p.name.ru + " (копия)", tk: p.name.tk + " (nusga)" },
    });
    for (const { id: sku, ...v } of variants)
      await save(db, "variant", copies.get(sku)!, {
        ...v,
        external: "",
        product: dest,
        cost: a.role === "owner" ? v.cost : null,
      });
    return { id: dest };
  });
}
export async function adjust(
  db: DB,
  actor: string,
  sku: string,
  salon: string,
  physical: number,
  reason: string,
) {
  if (
    !(
      await db.query("select 1 from entries where kind='variant' and id=$1", [
        sku,
      ])
    ).rowCount ||
    !(
      await db.query("select 1 from entries where kind='salon' and id=$1", [
        salon,
      ])
    ).rowCount
  )
    fail("reference");
  const prior = (
    await db.query("select * from stock where sku=$1 and salon=$2", [
      sku,
      salon,
    ])
  ).rows[0];
  if (physical < (prior?.reserved ?? 0)) fail("reserved", 409);
  await db.query(
    "insert into stock(sku,salon,physical) values($1,$2,$3) on conflict(sku,salon) do update set physical=excluded.physical",
    [sku, salon, physical],
  );
  await audit(db, actor, "stock", sku, {
    salon,
    before: prior?.physical ?? 0,
    after: physical,
    reason,
  });
}
export async function stock(a: Staff, raw: unknown) {
  permit(a, "warehouse");
  const b = z
    .object({
      sku: key,
      salon: key,
      physical: z.number().int().min(0).max(1000000),
      reason: z.string().trim().min(2).max(500),
    })
    .parse(raw);
  return transaction(async (db) => {
    await adjust(db, a.email, b.sku, b.salon, b.physical, b.reason);
    return { ok: true };
  });
}
export async function role(a: Staff, raw: unknown) {
  permit(a);
  const b = z
    .object({ email: z.email().toLowerCase(), role: z.enum(validRoles) })
    .parse(raw);
  return transaction(async (db) => {
    if (
      !(await db.query('select 1 from "user" where lower(email)=$1', [b.email]))
        .rowCount
    )
      fail("unknown_user");
    if (a.email === b.email && b.role !== "owner") fail("self");
    await db.query(
      "insert into staff values($1,$2) on conflict(email) do update set role=excluded.role",
      [b.email, b.role],
    );
    await audit(db, a.email, "role", b.email, { role: b.role });
    return { ok: true };
  });
}
const sha = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
export async function prices(a: Staff, raw: unknown) {
  permit(a);
  const b = z
    .object({
      skus: z.array(key).min(1).max(1500),
      percent: z.number().min(-99).max(1000),
      accept: z.string().optional(),
    })
    .parse(raw);
  return transaction(async (db) => {
    const variants = (await entries(db, "variant")).filter((v) =>
      b.skus.includes(v.id),
    );
    const changes = variants.map((v) => ({
      sku: v.id,
      before: v.price,
      after:
        v.price === null ? null : Math.round(v.price * (1 + b.percent / 100)),
    }));
    const signature = sha(changes);
    if (b.accept) {
      if (b.accept !== signature) fail("changed", 409);
      for (const [i, v] of variants.entries()) {
        const { id, ...doc } = v;
        const next = schemas.variant.parse({
          ...doc,
          price: changes[i]!.after,
        });
        await save(db, "variant", id, next);
        await audit(db, a.email, "price", id, changes[i]);
      }
    }
    return { changes, signature };
  });
}
export const csvHeader = [
  "product",
  "title_ru",
  "title_tk",
  "category",
  "sku",
  "salon",
  "price_tmt",
  "physical",
  "external",
];
export async function importCSV(a: Staff, raw: unknown) {
  permit(a);
  const b = z
    .object({ csv: z.string().max(400000), accept: z.string().optional() })
    .parse(raw);
  let records: string[][];
  try {
    records = parse(b.csv, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    });
  } catch {
    fail("csv");
  }
  if (records.length > 2001 || records[0]?.join() !== csvHeader.join())
    fail("csv");
  return transaction(async (db) => {
    const existing = new Map(
        (await entries(db, "variant")).map((v) => [v.id, v]),
      ),
      products = new Map((await entries(db, "product")).map((p) => [p.id, p]));
    const salons = new Set((await entries(db, "salon")).map((v) => v.id)),
      categories = new Set((await entries(db, "category")).map((v) => v.id));
    const prev = new Map(
      (await db.query("select * from stock")).rows.map((v) => [
        v.sku + "|" + v.salon,
        v,
      ]),
    );
    const seen = new Set<string>(),
      seenSkus = new Map<string, string>(),
      seenProducts = new Map<string, string>();
    const changes = records.slice(1).map((cells, i) => {
      const [
          product = "",
          ru = "",
          tk = "",
          category = "",
          sku = "",
          salon = "",
          price = "",
          count = "",
          external = "",
        ] = cells,
        physical = Number(count),
        minor = Math.round(Number(price) * 100);
      const v = existing.get(sku),
        p = products.get(product),
        pair = sku + "|" + salon,
        prior = prev.get(pair),
        def = JSON.stringify([product, minor, external]),
        pd = JSON.stringify([ru, tk, category]);
      let error = "";
      if (
        cells.length !== csvHeader.length ||
        ![product, sku].every((x) => key.safeParse(x).success) ||
        !ru ||
        !tk ||
        Math.max(ru.length, tk.length, external.length) > 150 ||
        !salons.has(salon) ||
        !categories.has(category) ||
        !/^\d{1,7}(\.\d{1,2})?$/.test(price) ||
        !/^\d{1,6}$/.test(count)
      )
        error = "Неверные поля, категория или салон";
      else if (
        seen.has(pair) ||
        (seenSkus.has(sku) && seenSkus.get(sku) !== def) ||
        (seenProducts.has(product) && seenProducts.get(product) !== pd)
      )
        error = "Повтор или конфликт данных";
      else if (
        (v && v.product !== product) ||
        physical < (prior?.reserved ?? 0) ||
        (v?.promo != null && v.promo >= minor)
      )
        error = "Конфликт модели, акции или резерва";
      seen.add(pair);
      seenSkus.set(sku, def);
      seenProducts.set(product, pd);
      const action = !v
        ? "create"
        : p?.name.ru !== ru ||
            p?.name.tk !== tk ||
            p?.category !== category ||
            v.price !== minor ||
            prior?.physical !== physical ||
            v.external !== external
          ? "update"
          : "same";
      return {
        row: i + 2,
        product,
        ru,
        tk,
        category,
        sku,
        salon,
        minor,
        physical,
        external,
        error,
        action,
        before: v?.price ?? null,
        previousStock: prior?.physical ?? null,
      };
    });
    const signature = sha(changes);
    if (b.accept) {
      if (b.accept !== signature || changes.some((c) => c.error))
        fail("preview", 409);
      for (const c of changes.filter((c) => c.action !== "same")) {
        const p = products.get(c.product),
          v = existing.get(c.sku);
        const product = schemas.product.parse({
          ...{
            collection: "",
            description: { tk: "", ru: "" },
            material: { tk: "", ru: "" },
            glazing: { tk: "", ru: "" },
            unit: "leaf",
            state: "draft",
            featured: false,
            demo: false,
            gallery: [],
            components: [],
          },
          ...p,
          name: { tk: c.tk, ru: c.ru },
          category: c.category,
        });
        await save(db, "product", c.product, product);
        const blank = { ru: "", tk: "" };
        const variant = schemas.variant.parse({
          ...{
            color: blank,
            finish: blank,
            width: 0,
            height: 0,
            opening: blank,
            configuration: blank,
            image: "",
            promo: null,
            start: null,
            end: null,
            availability: "stock",
          },
          ...v,
          product: c.product,
          price: c.minor,
          external: c.external,
        });
        await save(db, "variant", c.sku, variant);
        if (c.before !== c.minor)
          await audit(db, a.email, "price", c.sku, {
            before: c.before,
            after: c.minor,
          });
        if (c.previousStock !== c.physical)
          await adjust(db, a.email, c.sku, c.salon, c.physical, "Импорт CSV");
      }
    }
    return { changes, signature };
  });
}
export async function listAdmin(a: Staff, section: string) {
  sectionAccess(a, section);
  if (kinds.includes(section as Kind)) {
    const data = await entries(pool, section as Kind);
    return data.map((item) => {
      const v = { ...item } as Record<string, unknown>;
      if (a.role !== "owner") {
        delete v["cost"];
        delete v["note"];
      }
      return v;
    });
  }
  if (section === "orders")
    return (
      await pool.query(
        "select id,created,status,assigned,client,salon,lines,total,measure from orders order by id desc",
      )
    ).rows;
  if (section === "measures")
    return (
      await pool.query(
        "select m.*,o.id as order_id from measures m left join orders o on o.measure=m.id order by m.id desc",
      )
    ).rows;
  if (section === "stock")
    return (
      await pool.query(
        "select *,physical-reserved as available from stock order by sku,salon",
      )
    ).rows;
  if (section === "staff")
    return (await pool.query("select * from staff order by email")).rows;
  if (section === "audit")
    return (await pool.query("select * from audit order by id desc")).rows;
  if (section === "media")
    return (await pool.query("select id,mime,alt from uploads order by id"))
      .rows;
  fail("missing", 404);
}
