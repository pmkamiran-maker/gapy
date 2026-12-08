import { type Catalog, type Choice, type Bi } from "./schema.ts";
export type QuoteRow = {
  sku: string;
  name: Bi;
  detail: Bi;
  qty: number;
  unit: Bi;
  price: number;
  total: number;
  included: boolean;
  later: boolean;
};
export type Line = {
  sku: string;
  qty: number;
  rows: QuoteRow[];
  total: number;
};
export class QuoteError extends Error {
  sku: string;
  constructor(reason: string, sku: string) {
    super(reason);
    this.sku = sku;
  }
}
export function quote(
  data: Catalog,
  items: Choice[],
  salon: string,
  method: string,
) {
  const s = data.settings;
  if (
    !s.cash ||
    !(method === "pickup" ? s.pickup : s.delivery) ||
    !data.salons.some((x) => x.id === salon)
  )
    throw new QuoteError("method", salon);
  const allocations: Record<string, number> = Object.create(null);
  const variantMap = new Map(data.variants.map((v) => [v.id, v])),
    productMap = new Map(data.products.map((p) => [p.id, p]));
  const lines: Line[] = items.map((item) => {
    const v = variantMap.get(item.sku),
      p = v && productMap.get(v.product);
    if (!v || !p || v.current === null || v.availability === "measure")
      throw new QuoteError("unavailable", item.sku);
    const makeRow = (
      sku: string,
      qty: number,
      unit: Bi,
      included = false,
    ): QuoteRow => {
      const opt = variantMap.get(sku),
        model = opt && productMap.get(opt.product);
      if (
        !opt ||
        !model ||
        (!included && opt.current === null && opt.availability !== "measure") ||
        (model.unit === "service" && !s.installation)
      )
        throw new QuoteError("compatibility", sku);
      const later = opt.availability === "measure" && !included,
        price = included || later ? 0 : opt.current!;
      if (!included && model.unit !== "service" && opt.availability === "stock")
        allocations[sku] = (allocations[sku] ?? 0) + qty * item.qty;
      const detail = (lang: "ru" | "tk") =>
        [
          opt.color[lang],
          opt.finish[lang],
          opt.width && opt.height ? `${opt.width}×${opt.height}` : "",
          opt.opening[lang],
          opt.configuration[lang],
        ]
          .filter(Boolean)
          .join(" · ");
      return {
        sku,
        name: model.name,
        detail: { ru: detail("ru"), tk: detail("tk") },
        qty,
        unit,
        included,
        later,
        price,
        total: price * qty,
      };
    };
    const rows = [makeRow(v.id, 1, { tk: "sany", ru: "шт." })];
    const compatible = p.components.filter(
      (c) => !c.variants?.length || c.variants.includes(v.id),
    );
    const selected = new Set(item.addons);
    if (
      selected.size !== item.addons.length ||
      item.addons.some((id) => !compatible.some((c) => c.sku === id))
    )
      throw new QuoteError("compatibility", v.id);
    for (const c of compatible) {
      const included = c.included || v.included.includes(c.sku);
      if (included || selected.has(c.sku))
        rows.push(makeRow(c.sku, c.qty, c.unit, included));
    }
    return {
      sku: v.id,
      qty: item.qty,
      rows,
      total: rows.reduce((t, r) => t + r.total, 0) * item.qty,
    };
  });
  for (const [sku, count] of Object.entries(allocations)) {
    if (
      (data.stock.find((s) => s.sku === sku && s.salon === salon)?.available ??
        0) < count
    )
      throw new QuoteError("stock", sku);
  }
  const delivery = method === "delivery" ? s.deliveryFee : 0;
  const total = lines.reduce((t, l) => t + l.total, delivery);
  if (!Number.isSafeInteger(total)) throw new QuoteError("invalid", "");
  return { lines, delivery, total, allocations };
}
