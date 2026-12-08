import { readFile, readdir } from "node:fs/promises";
import { getMigrations } from "better-auth/db/migration";
import {
  pool,
  auth,
  transaction,
  ensureDB,
} from "../src/commerce/db.server.ts";
import { originalCatalog } from "./catalog-migration.mjs";
import { setup, workbook, demo } from "../src/commerce/initial.ts";
const task = process.argv[2];
async function run() {
  ensureDB();
  if (task === "migrate") {
    await transaction(async (db) => {
      await db.query("create schema if not exists berk");
      await db.query(
        "create table if not exists berk.schema_history(name text primary key,applied timestamptz default now())",
      );
      for (const f of (await readdir(new URL("./db/", import.meta.url)))
        .filter((n) => n.endsWith(".sql"))
        .sort()) {
        if (
          (
            await db.query("select 1 from berk.schema_history where name=$1", [
              f,
            ])
          ).rowCount
        )
          continue;
        await db.query(
          await readFile(new URL("./db/" + f, import.meta.url), "utf8"),
        );
        await db.query("insert into berk.schema_history(name) values($1)", [f]);
      }
      for (const r of setup())
        await db.query(
          "insert into entries values($1,$2,$3) on conflict do nothing",
          [r.kind, r.id, r.doc],
        );
    });
    await (
      await getMigrations(auth().options, { throwOnUnsafe: true })
    ).runMigrations();
  } else if (task === "owner") {
    const email = process.env.OWNER_EMAIL?.toLowerCase(),
      password = process.env.OWNER_PASSWORD;
    if (!email || !password || password.length < 12)
      throw Error(
        "Задайте OWNER_EMAIL и OWNER_PASSWORD (не менее 12 символов).",
      );
    await transaction(async (db) => {
      if ((await db.query("select 1 from staff where role='owner'")).rowCount)
        throw Error("Владелец уже есть.");
      // Existing accounts are never promoted by an unauthenticated public endpoint.
      if (
        !(await db.query('select 1 from "user" where email=$1', [email]))
          .rowCount
      )
        await auth().api.signUpEmail({
          body: { email, password, name: "Владелец" },
        });
      await db.query("insert into staff values($1,'owner')", [email]);
      await db.query(
        "insert into audit(actor,kind,subject,detail) values($1,'role',$1,$2)",
        [email, { role: "owner" }],
      );
    });
  } else if (task === "demo" || task === "catalog") {
    const data =
      task === "demo"
        ? demo()
        : workbook(
            JSON.parse(
              await readFile(
                new URL("../src/data/workbook-doors.json", import.meta.url),
                "utf8",
              ),
            ),
          );
    await transaction(async (db) => {
      const records =
        task === "catalog" ? await originalCatalog(db, data) : data;
      for (const r of records) {
        await db.query(
          "insert into entries values($1,$2,$3) on conflict do nothing",
          [r.kind, r.id, r.doc],
        );
        if (
          task === "demo" &&
          r.kind === "variant" &&
          r.doc.availability === "stock"
        )
          for (const salon of ["DEMO-A", "DEMO-B"])
            await db.query(
              "insert into stock(sku,salon,physical) values($1,$2,$3) on conflict do nothing",
              [
                r.id,
                salon,
                r.doc.width === 900 ? (salon === "DEMO-A" ? 1 : 0) : 12,
              ],
            );
      }
    });
  } else throw Error("migrate | owner | catalog | demo");
  console.log("OK", task);
}
try {
  await run();
} catch (e) {
  console.error(e instanceof Error ? e.message : "Операция не выполнена");
  process.exitCode = 1;
} finally {
  await pool.end();
}
