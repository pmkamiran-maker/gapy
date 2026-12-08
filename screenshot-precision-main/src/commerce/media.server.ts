import sharp from "sharp";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { bi } from "./schema.ts";
import { fail, pool, transaction } from "./db.server.ts";
function bucket() {
  const url = process.env["SUPABASE_URL"],
    key = process.env["SUPABASE_SERVICE_ROLE_KEY"],
    name = process.env["SUPABASE_STORAGE_BUCKET"];
  if (!url && !key && !name) return null;
  if (!url || !key || !name) fail("storage", 503);
  return createClient(url, key, {
    auth: { persistSession: false },
  }).storage.from(name);
}
export async function bounded(req: Request, max: number) {
  if (Number(req.headers.get("content-length")) > max) fail("size", 413);
  const reader = req.body?.getReader();
  if (!reader) fail("invalid");
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      fail("size", 413);
    }
    parts.push(value);
  }
  return Buffer.concat(parts);
}
export async function upload(req: Request, id: string | null) {
  const mime = req.headers.get("content-type") ?? "",
    expected = (
      {
        "image/jpeg": "jpeg",
        "image/png": "png",
        "image/webp": "webp",
      } as Record<string, string>
    )[mime];
  if (!expected) fail("image");
  const raw = await bounded(req, 4 * 1024 * 1024);
  let buf: Buffer;
  try {
    const im = sharp(raw, { limitInputPixels: 24000000 });
    if ((await im.metadata()).format !== expected) fail("image");
    buf = await im
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    fail("image");
  }
  const uid = id ? z.uuid().parse(id) : crypto.randomUUID();
  const storage = bucket();
  const object = storage ? "doors/" + crypto.randomUUID() + ".webp" : null;
  if (storage && object) {
    const { error } = await storage.upload(object, buf, {
      contentType: "image/webp",
    });
    if (error) fail("storage", 503);
  }
  try {
    const prior = await transaction(async (db) => {
      const old = (
        await db.query("select object_key from uploads where id=$1", [uid])
      ).rows[0];
      if (id && !old) fail("missing", 404);
      await db.query(
        "insert into uploads values($1,'image/webp',$2,$3,$4) on conflict(id) do update set bytes=excluded.bytes,object_key=excluded.object_key",
        [uid, object ? null : buf, object, { ru: "", tk: "" }],
      );
      return old?.object_key;
    });
    if (prior && storage) await storage.remove([prior]);
    return { id: uid, src: "/media/" + uid };
  } catch (e) {
    if (storage && object) await storage.remove([object]);
    throw e;
  }
}
export async function getImage(id: string) {
  if (!z.uuid().safeParse(id).success) fail("missing", 404);
  const r = (
    await pool.query("select bytes,object_key from uploads where id=$1", [id])
  ).rows[0];
  if (!r) fail("missing", 404);
  let data = r.bytes;
  if (r.object_key) {
    const store = bucket();
    if (!store) fail("storage", 503);
    const b = await store.download(r.object_key);
    if (!b.data) fail("storage", 503);
    data = await b.data.arrayBuffer();
  }
  return new Response(data, {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=0, must-revalidate",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export async function mediaAction(raw: unknown) {
  const b = z
    .object({
      id: z.uuid(),
      action: z.enum(["where", "delete", "alt"]),
      alt: bi.optional(),
    })
    .parse(raw);
  return transaction(async (db) => {
    const path = "/media/" + b.id;
    const references = (
      await db.query(
        "select kind,id from entries where position($1 in doc::text)>0",
        [path],
      )
    ).rows;
    if (b.action === "alt" && b.alt)
      await db.query("update uploads set alt=$2 where id=$1", [b.id, b.alt]);
    if (b.action === "delete") {
      if (references.length) fail("used", 409, references);
      const old = (
        await db.query("delete from uploads where id=$1 returning object_key", [
          b.id,
        ])
      ).rows[0];
      if (old?.object_key) await bucket()?.remove([old.object_key]);
    }
    return { references };
  });
}
