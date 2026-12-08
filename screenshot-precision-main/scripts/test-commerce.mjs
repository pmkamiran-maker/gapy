// Run only against the dedicated local test database with demo data installed.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
const base = process.env.BETTER_AUTH_URL,
  db = process.env.DATABASE_URL;
if (
  !base ||
  !["localhost", "127.0.0.1"].includes(new URL(base).hostname) ||
  !db ||
  !new URL(db).pathname.endsWith("_test")
)
  throw Error("Use a local server and a separate *_test database.");
const tag = "qa-" + randomUUID().slice(0, 8),
  name = { tk: tag + " TM", ru: tag + " RU" };
async function req(path, body, cookie = "", expect = 200) {
  const r = await fetch(base + "/api/store/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { origin: base, "content-type": "application/json", cookie },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const out = await r.json();
  assert.equal(
    r.status,
    expect,
    path + " " + JSON.stringify(out).slice(0, 250),
  );
  return out;
}
async function login(email, password) {
  const r = await fetch(base + "/api/store/login", {
    method: "POST",
    headers: { origin: base, "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(r.status, 200, "login");
  return r.headers
    .getSetCookie()
    .map((x) => x.split(";")[0])
    .join("; ");
}
const owner = await login(process.env.OWNER_EMAIL, process.env.OWNER_PASSWORD);
const admin = (p, b) => req(p, b, owner);
const oldData = await req("catalog");
const upload = await fetch(base + "/api/store/upload", {
  method: "POST",
  headers: { cookie: owner, origin: base, "content-type": "image/webp" },
  body: await readFile(
    new URL("../public/images/door-oak.webp", import.meta.url),
  ),
});
assert.equal(upload.status, 200, "upload");
const { src } = await upload.json();
assert.equal(
  (await fetch(base + src)).headers.get("content-type"),
  "image/webp",
);
const original = oldData.products.find((p) => p.id === "demo-01"),
  opt = oldData.variants.find((v) => v.id === "DEMO-01-800");
const p = {
  ...original,
  name,
  state: "draft",
  gallery: [{ src, view: "front", alt: name }],
  note: "private-note-" + tag,
};
const sku = tag + "-800",
  v = {
    ...opt,
    product: tag,
    price: 100000,
    promo: null,
    start: null,
    end: null,
    cost: 12345,
    image: src,
  };
await admin("save", { kind: "product", id: tag, doc: p });
await admin("save", { kind: "variant", id: sku, doc: v });
await admin("save", {
  kind: "variant",
  id: tag + "-900",
  doc: { ...v, width: 900, color: { ru: "Белый", tk: "Ak" } },
});
await admin("stock", { sku, salon: "DEMO-A", physical: 1, reason: "QA" });
await admin("save", {
  kind: "product",
  id: tag,
  doc: { ...p, state: "published" },
});
for (const lang of ["tk", "ru"]) {
  const html = await (await fetch(base + "/" + lang + "/door/" + tag)).text();
  assert.ok(html.includes(name[lang]));
  assert.ok(!html.includes(p.note));
}
const published = await req("catalog");
assert.equal(published.variants.find((v) => v.id === sku).cost, undefined);
assert.equal(published.products.find((p) => p.id === tag).note, undefined);
console.log(
  "PASS 1 · admin upload, two variants, stock, publication, two languages and private fields",
);
const input = {
  items: [{ sku, qty: 1, addons: ["DEMO-handle"] }],
  method: "pickup",
  salon: "DEMO-A",
};
const q = await req("quote", input),
  client = {
    name: "Test Customer",
    phone: "+99365000001",
    address: "Test address",
    comment: "",
    method: "pickup",
  };
assert.equal(q.total, 114500);
const orderBody = {
  ...input,
  client,
  accepted: q.signature,
  token: randomUUID(),
};
const race = await Promise.all(
  [orderBody, { ...orderBody, token: randomUUID() }].map((body) =>
    fetch(base + "/api/store/order", {
      method: "POST",
      headers: { origin: base, "content-type": "application/json" },
      body: JSON.stringify(body),
    }).then(async (r) => ({ status: r.status, o: await r.json(), body })),
  ),
);
assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
const won = race.find((r) => r.status === 200);
assert.equal(won.o.id, (await req("order", won.body)).id);
assert.equal(won.o.total, q.total);
let orders = await admin("list/orders");
assert.equal(Number(orders.find((x) => x.id === won.o.id).total), q.total);
console.log(
  "PASS 2 · server quote, selected hardware, immutable receipt and admin total",
);
await admin("order-status", {
  id: won.o.id,
  status: "cancelled",
  assigned: process.env.OWNER_EMAIL.toLowerCase(),
  note: "Проверка отмены",
});
assert.equal((await req("quote", input)).total, q.total);
console.log(
  "PASS 3 · two concurrent orders for last unit, one reservation, idempotent retry, cancellation",
);
const m = await req("measure", {
  phone: client.phone,
  address: client.address,
  name: client.name,
  comment: "",
  date: "2035-01-01",
  model: sku,
});
const sizes = [
  { label: "1", width: 820, height: 2050, depth: 110 },
  { label: "2", width: 920, height: 2100, depth: 120 },
];
await admin("schedule", {
  id: m.id,
  status: "scheduled",
  assigned: process.env.OWNER_EMAIL.toLowerCase(),
  appointment: "2035-01-01T10:00:00+05:00",
  openings: [],
  note: "",
});
await admin("schedule", {
  id: m.id,
  status: "done",
  assigned: process.env.OWNER_EMAIL.toLowerCase(),
  appointment: "2035-01-01T10:00:00+05:00",
  openings: sizes,
  note: "Готово",
});
await admin("save", { kind: "variant", id: sku, doc: { ...v, price: 109900 } });
await req("order", { ...orderBody, token: randomUUID() }, "", 409);
const updated = await req("quote", input);
assert.equal(updated.total, 124400);
const linked = await admin("linked-order", {
  ...orderBody,
  accepted: updated.signature,
  token: randomUUID(),
  measure: m.id,
});
const measures = await admin("list/measures");
assert.equal(measures.find((x) => x.id === m.id).order_id, linked.id);
assert.equal(measures.find((x) => x.id === m.id).openings.length, 2);
console.log("PASS 4 · measurement, appointment, two openings, linked order");
orders = await admin("list/orders");
assert.equal(Number(orders.find((x) => x.id === won.o.id).total), 114500);
assert.equal(Number(orders.find((x) => x.id === linked.id).total), 124400);
console.log(
  "PASS 5 · changed price requires acceptance and preserves earlier order",
);
const staff = {
  email: tag + "@example.test",
  name: "QA content",
  password: randomUUID(),
  role: "content",
};
await admin("new-staff", staff);
const content = await login(staff.email, staff.password);
await req("list/orders", undefined, content, 403);
await req("role", { email: staff.email, role: "owner" }, content, 403);
await req(
  "save",
  {
    kind: "settings",
    id: "store",
    doc: { ...oldData.settings, headline: name },
  },
  content,
);
console.log(
  "PASS 6 · content role edits banner, direct orders and role APIs forbidden",
);
const csv = [
  "product,title_ru,title_tk,category,sku,salon,price_tmt,physical,external",
  [
    tag + "-csv",
    "Образец",
    "Nusga",
    "interior",
    tag + "-import",
    "DEMO-A",
    "840.55",
    "3",
    "demo-ext",
  ].join(","),
].join("\n");
const bad = await admin("import", { csv: csv + "\n" + csv.split("\n")[1] });
assert.equal(bad.changes[1].row, 3);
assert.ok(bad.changes[1].error);
await req(
  "import",
  { csv: csv + "\n" + csv.split("\n")[1], accept: bad.signature },
  owner,
  409,
);
const pre = await admin("import", { csv });
assert.equal(pre.changes[0].action, "create");
await admin("import", { csv, accept: pre.signature });
const again = await admin("import", { csv });
assert.equal(again.changes[0].action, "same");
await admin("import", { csv, accept: again.signature });
assert.equal(
  (await admin("list/variant")).filter((v) => v.id === tag + "-import").length,
  1,
);
console.log("PASS 8 · CSV row errors, no partial writes, idempotent import");
const fsPath = process.env.BERK_RESTART_EVIDENCE;
if (fsPath)
  await writeFile(
    fsPath,
    JSON.stringify({ src, sku, tag, name, id: linked.id, total: linked.total }),
    { mode: 0o600 },
  );
