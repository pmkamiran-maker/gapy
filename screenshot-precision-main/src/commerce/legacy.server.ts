// The earlier Supabase storefront stored requests separately from confirmed orders.
import { z } from "zod";
import { audit, fail, pool, transaction } from "./db.server.ts";
export async function oldRequests() {
  if (
    !(
      await pool.query(
        "select to_regclass('public.gapy_door_requests') as table_name",
      )
    ).rows[0].table_name
  )
    return [];
  return (
    await pool.query(
      "select id,position_id,phone,locale,item,status,created_at as created from public.gapy_door_requests order by created_at desc",
    )
  ).rows;
}
export async function contactOld(raw: unknown, email: string) {
  const id = z.uuid().parse(raw);
  return transaction(async (db) => {
    const r = await db.query(
      "update public.gapy_door_requests set status='contacted' where id=$1",
      [id],
    );
    if (!r.rowCount) fail("missing", 404);
    await audit(db, email, "legacy", id, { status: "contacted" });
    return { id };
  });
}
