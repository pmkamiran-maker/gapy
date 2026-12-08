import { createServerFn } from "@tanstack/react-start";
export const loadStore = createServerFn({ method: "GET" }).handler(async () => {
  const { catalog } = await import("./db.server");
  if (process.env["DATABASE_URL"])
    return {
      data: await catalog(),
      online: true,
      base: process.env["PUBLIC_URL"] ?? process.env["BETTER_AUTH_URL"] ?? "",
    };
  const { setup, workbook } = await import("./initial");
  const { default: source } = await import("../data/workbook-doors.json");
  const all = [...setup(), ...workbook(source)];
  const get = (k: string) =>
    all.filter((r) => r.kind === k).map((r) => ({ ...r.doc, id: r.id }));
  return {
    online: false,
    base: process.env["PUBLIC_URL"] ?? "",
    data: {
      settings: get("settings")[0],
      products: get("product").map(({ note, external, ...v }) => v),
      variants: get("variant").map(({ cost, external, ...v }) => ({
        ...v,
        current: null,
      })),
      collections: [],
      categories: get("category"),
      stock: [],
      salons: [],
      projects: [],
      pages: get("page"),
    } as import("./schema").Catalog,
  };
});
