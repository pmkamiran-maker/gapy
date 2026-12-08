// Overlay the former Supabase editor before the first catalog import. Never
// interpret old workbook USD prices as TMT or infer a quantity from a stock flag.
export async function originalCatalog(db, rows) {
  if (
    !(await db.query("select to_regclass('public.gapy_catalog_changes') as t"))
      .rows[0].t
  )
    return rows;
  const patches = (
    await db.query("select id,hidden,patch from public.gapy_catalog_changes")
  ).rows;
  const products = new Map(
      rows.filter((r) => r.kind === "product").map((r) => [r.id, r]),
    ),
    variants = new Map(
      rows.filter((r) => r.kind === "variant").map((r) => [r.id, r]),
    );
  const sample = rows.find((r) => r.kind === "variant").doc;
  for (const { id, hidden, patch } of patches) {
    const variant = variants.get(id);
    if (!variant && !id.startsWith("item-")) continue;
    if (hidden) {
      variants.delete(id);
      continue;
    }
    if (!variant && (!patch.name || !patch.kind)) continue;
    const old = variant && products.get(variant.doc.product);
    const productId = "legacy-" + id;
    // Old edits can differ by workbook row. Keep those records distinct.
    const base = old?.doc ?? rows.find((r) => r.kind === "product").doc;
    const publicImage = /^\/(catalog-doors|images|media)\/[\w.-]+$/.test(
      patch.image ?? "",
    )
      ? patch.image
      : "";
    const category =
      {
        steel: "entrance",
        wood: "interior",
        hardware: "hardware",
        trim: "hardware",
      }[patch.kind] ?? base.category;
    const name = patch.name ? { ru: patch.name, tk: patch.name } : base.name,
      description = patch.detail
        ? { ru: patch.detail, tk: "" }
        : base.description;
    products.set(productId, {
      kind: "product",
      id: productId,
      doc: {
        ...base,
        category,
        name,
        description,
        featured: false,
        external: id,
        gallery: publicImage
          ? [{ src: publicImage, alt: name, view: "front" }]
          : old
            ? base.gallery
            : [],
        note:
          patch.image && !publicImage
            ? "Исходное изображение: " + patch.image
            : "",
      },
    });
    const v = variant?.doc ?? {
      ...sample,
      color: { tk: "", ru: "" },
      finish: { tk: "", ru: "" },
      configuration: { tk: "", ru: "" },
      width: 0,
      height: 0,
      image: "",
    };
    variants.set(id, {
      kind: "variant",
      id,
      doc: {
        ...v,
        product: productId,
        external: id,
        image: publicImage || v.image,
        price: null,
        width: patch.width ?? v.width,
        height: patch.height ?? v.height,
        opening: patch.opening
          ? { ru: patch.opening, tk: patch.opening === "Левые" ? "Çep" : "Sag" }
          : v.opening,
        availability: patch.availability === "order" ? "order" : "stock",
      },
    });
  }
  const used = new Set([...variants.values()].map((v) => v.doc.product));
  return [...products.values()]
    .filter((p) => used.has(p.id))
    .concat([...variants.values()]);
}
