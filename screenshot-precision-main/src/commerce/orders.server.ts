import { z } from "zod";
import { createHash } from "node:crypto";
import { basket, key, customer, measureInput } from "./schema.ts";
import { quote, QuoteError } from "./checkout.ts";
import { audit, catalog, fail, transaction, type DB } from "./db.server.ts";
export const calculation = z.object({
  items: basket,
  salon: key,
  method: z.enum(["pickup", "delivery"]),
});
const submission = calculation.extend({
  token: z.uuid(),
  accepted: z.string().length(64),
  client: customer,
  measure: z.number().int().positive().optional(),
});
const hash = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
async function calculate(db: DB, input: z.infer<typeof calculation>) {
  try {
    const q = quote(await catalog(db), input.items, input.salon, input.method);
    return {
      ...q,
      signature: hash([input.salon, input.method, q.lines, q.delivery]),
    };
  } catch (e) {
    if (e instanceof QuoteError) fail(e.message, 409, { sku: e.sku });
    throw e;
  }
}
export function getQuote(body: unknown) {
  const input = calculation.parse(body);
  return transaction((db) => calculate(db, input));
}
export async function order(body: unknown, staff?: string) {
  const input = submission.parse(body);
  if (input.measure && !staff) fail("forbidden", 403);
  if (
    input.client.method !== input.method ||
    (input.method === "delivery" && input.client.address.length < 3)
  )
    fail("invalid");
  const fp = hash(input);
  return transaction(async (db) => {
    const old = (
      await db.query(
        "select id,fingerprint,lines,total from orders where token=$1",
        [input.token],
      )
    ).rows[0];
    if (old) {
      if (old.fingerprint !== fp) fail("token", 409);
      return { id: old.id, lines: old.lines, total: Number(old.total) };
    }
    const q = await calculate(db, input);
    if (q.signature !== input.accepted) fail("changed", 409, q);
    if (input.measure) {
      const m = (
        await db.query("select status from measures where id=$1", [
          input.measure,
        ])
      ).rows[0];
      if (
        m?.status !== "done" ||
        (
          await db.query("select 1 from orders where measure=$1", [
            input.measure,
          ])
        ).rowCount
      )
        fail("measure", 409);
    }
    for (const [sku, n] of Object.entries(q.allocations)) {
      const res = await db.query(
        "update stock set reserved=reserved+$3 where sku=$1 and salon=$2 and physical-reserved>=$3",
        [sku, input.salon, n],
      );
      if (!res.rowCount) fail("stock", 409, { sku });
    }
    const res = await db.query(
      "insert into orders(token,fingerprint,client,salon,lines,total,allocations,measure) values($1,$2,$3,$4,$5,$6,$7,$8) returning id",
      [
        input.token,
        fp,
        { ...input.client, deliveryFee: q.delivery },
        input.salon,
        JSON.stringify(q.lines),
        q.total,
        q.allocations,
        input.measure ?? null,
      ],
    );
    const id = res.rows[0].id;
    await audit(db, staff ?? "store", "order", String(id), { status: "new" });
    return { id, lines: q.lines, total: q.total };
  });
}
export const orderStates = [
  "new",
  "confirmed",
  "ready",
  "delivered",
  "cancelled",
] as const;
const transitions: Record<string, string[]> = {
  new: ["confirmed", "cancelled"],
  confirmed: ["ready", "cancelled"],
  ready: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};
async function checkAssignee(db: DB, email: string) {
  if (
    email &&
    !(
      await db.query(
        "select 1 from staff where email=$1 and role in ('owner','sales')",
        [email],
      )
    ).rowCount
  )
    fail("unknown_user");
}
export async function changeOrder(raw: unknown, who: string) {
  const b = z
    .object({
      id: z.number().int(),
      status: z.enum(orderStates),
      assigned: z.string().max(150),
      note: z.string().max(1200),
    })
    .parse(raw);
  return transaction(async (db) => {
    await checkAssignee(db, b.assigned);
    const o = (
      await db.query("select * from orders where id=$1 for update", [b.id])
    ).rows[0];
    if (!o) fail("missing", 404);
    if (b.status !== o.status) {
      if (
        !transitions[o.status]?.includes(b.status) ||
        (b.status === "cancelled" && !b.note.trim())
      )
        fail("transition");
      if (b.status === "cancelled" || b.status === "delivered")
        for (const [sku, n] of Object.entries(o.allocations))
          await db.query(
            "update stock set reserved=reserved-$3,physical=physical-$4 where salon=$1 and sku=$2",
            [o.salon, sku, n, b.status === "delivered" ? n : 0],
          );
    }
    await db.query("update orders set status=$2,assigned=$3 where id=$1", [
      b.id,
      b.status,
      b.assigned,
    ]);
    await audit(db, who, "order", String(b.id), {
      from: o.status,
      status: b.status,
      assigned: b.assigned,
      note: b.note,
    });
    return { id: b.id };
  });
}
export async function measure(raw: unknown) {
  const b = measureInput.parse(raw);
  if (b.date < new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10))
    fail("date");
  return transaction(
    async (db) =>
      (
        await db.query("insert into measures(client) values($1) returning id", [
          b,
        ])
      ).rows[0],
  );
}
export async function schedule(raw: unknown, who: string) {
  const b = z
    .object({
      id: z.number().int(),
      status: z.enum(["new", "scheduled", "done", "cancelled"]),
      assigned: z.string().max(150),
      appointment: z.iso.datetime({ offset: true }).nullable(),
      openings: z
        .array(
          z.object({
            label: z.string().max(150),
            width: z.number().int().positive().max(10000),
            height: z.number().int().positive().max(10000),
            depth: z.number().int().positive().max(3000),
          }),
        )
        .max(40),
      note: z.string().max(1500),
    })
    .parse(raw);
  if (
    (b.status === "scheduled" && (!b.appointment || !b.assigned)) ||
    (b.status === "done" && !b.openings.length)
  )
    fail("measure");
  return transaction(async (db) => {
    await checkAssignee(db, b.assigned);
    const r = await db.query(
      "update measures set status=$2,assigned=$3,appointment=$4,openings=$5,note=$6 where id=$1",
      [
        b.id,
        b.status,
        b.assigned,
        b.appointment,
        JSON.stringify(b.openings),
        b.note,
      ],
    );
    if (!r.rowCount) fail("missing", 404);
    await audit(db, who, "measure", String(b.id), { status: b.status });
    return { id: b.id };
  });
}
