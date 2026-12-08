import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const base = process.env.BETTER_AUTH_URL;
if (!base || !["127.0.0.1", "localhost"].includes(new URL(base).hostname))
  throw Error("Local test server required");
const b = JSON.parse(await readFile(process.env.BERK_RESTART_EVIDENCE, "utf8"));
const data = await (await fetch(base + "/api/store/catalog")).json();
assert.equal(data.settings.headline.tk, b.name.tk);
assert.equal(data.variants.find((v) => v.id === b.sku).current, 109900);
assert.equal(
  data.stock.find((s) => s.sku === b.sku && s.salon === "DEMO-A").available,
  0,
);
const img = await fetch(base + b.src);
assert.equal(img.status, 200);
assert.ok((await img.arrayBuffer()).byteLength > 100);
const login = await fetch(base + "/api/store/login", {
  method: "POST",
  headers: { origin: base, "content-type": "application/json" },
  body: JSON.stringify({
    email: process.env.OWNER_EMAIL,
    password: process.env.OWNER_PASSWORD,
  }),
});
const cookie = login.headers
  .getSetCookie()
  .map((c) => c.split(";")[0])
  .join("; ");
const orders = await (
  await fetch(base + "/api/store/list/orders", { headers: { cookie } })
).json();
assert.equal(Number(orders.find((o) => o.id === b.id).total), b.total);
console.log(
  "PASS 7 · persisted photo, price, reservation, order and banner after process restart",
);
