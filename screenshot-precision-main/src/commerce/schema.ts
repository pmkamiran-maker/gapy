import { z } from "zod";
export const key = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/);
const label = z.string().trim().max(300);
export const bi = z.object({ tk: label, ru: label });
const story = z.object({ tk: z.string().max(5000), ru: z.string().max(5000) });
const empty = { tk: "", ru: "" };
export const imagePath = z
  .string()
  .regex(/^\/(catalog-doors|images|media)\/[\w.-]+$/);
export const kinds = [
  "category",
  "collection",
  "salon",
  "product",
  "variant",
  "settings",
  "page",
  "project",
] as const;
export type Kind = (typeof kinds)[number];
const base = { name: bi, external: z.string().max(150).default("") };
export const schemas = {
  category: z.object({
    ...base,
    filters: z
      .array(
        z.enum([
          "color",
          "material",
          "width",
          "height",
          "glazing",
          "opening",
          "finish",
        ]),
      )
      .default([]),
  }),
  collection: z.object(base),
  salon: z.object({
    ...base,
    address: bi,
    hours: bi,
    phone: label,
    active: z.boolean(),
  }),
  product: z.object({
    ...base,
    category: key,
    collection: z.string().max(96),
    description: story,
    material: bi,
    glazing: bi,
    terms: story.default(empty),
    unit: z.enum(["leaf", "set", "piece", "service"]),
    state: z.enum(["draft", "published", "archived"]),
    featured: z.boolean(),
    demo: z.boolean(),
    gallery: z
      .array(
        z.object({
          src: imagePath,
          alt: bi,
          view: z.enum(["interior", "front", "detail", "outside", "inside"]),
        }),
      )
      .max(30),
    components: z
      .array(
        z.object({
          sku: key,
          qty: z.number().int().min(1).max(100),
          unit: bi,
          included: z.boolean(),
          variants: z.array(key).max(200).default([]),
        }),
      )
      .max(40),
    note: z.string().max(3000).default(""),
  }),
  variant: z
    .object({
      product: key,
      external: label.default(""),
      color: bi,
      finish: bi,
      width: z.number().int().min(0).max(10000),
      height: z.number().int().min(0).max(10000),
      opening: bi,
      configuration: bi,
      image: z.union([imagePath, z.literal("")]),
      price: z.number().int().min(0).max(999999999).nullable(),
      cost: z.number().int().min(0).max(999999999).nullable().default(null),
      promo: z.number().int().min(0).max(999999999).nullable(),
      start: z.iso.datetime({ offset: true }).nullable(),
      end: z.iso.datetime({ offset: true }).nullable(),
      availability: z.enum(["stock", "order", "measure"]),
      included: z.array(key).max(40).default([]),
    })
    .refine(
      (v) =>
        v.promo === null ||
        (v.start &&
          v.end &&
          Date.parse(v.end) > Date.parse(v.start) &&
          v.price !== null &&
          v.promo < v.price),
      "Проверьте цену и период акции",
    ),
  settings: z.object({
    showHero: z.boolean().default(true),
    categoryTitle: bi.optional(),
    featuredTitle: bi.optional(),
    projectTitle: bi.optional(),
    salonTitle: bi.optional(),
    measureTitle: bi.optional(),
    measureText: story.optional(),
    name: bi,
    headline: bi,
    intro: story,
    hero: imagePath,
    whatsapp: z.string().regex(/^(\d{7,15})?$/),
    pickup: z.boolean(),
    delivery: z.boolean(),
    installation: z.boolean(),
    cash: z.boolean(),
    deliveryFee: z.number().int().nonnegative(),
    blocks: z
      .array(
        z.enum(["categories", "featured", "projects", "measure", "salons"]),
      )
      .max(5),
    menu: z
      .array(
        z.object({
          name: bi,
          path: z.string().regex(/^(catalog|measure|cart|page\/[a-z0-9-]+)$/),
        }),
      )
      .max(20),
  }),
  page: z.object({ name: bi, body: story }),
  project: z.object({
    name: bi,
    description: story,
    image: imagePath,
    product: z.union([key, z.literal("")]),
  }),
};
export type Entry<K extends Kind> = z.infer<(typeof schemas)[K]> & {
  id: string;
};
export type Catalog = {
  categories: Entry<"category">[];
  collections: Entry<"collection">[];
  salons: Entry<"salon">[];
  products: Omit<Entry<"product">, "note" | "external">[];
  variants: (Omit<Entry<"variant">, "cost" | "external"> & {
    current: number | null;
  })[];
  settings: Entry<"settings">;
  pages: Entry<"page">[];
  projects: Entry<"project">[];
  stock: { sku: string; salon: string; available: number }[];
};
export const defaults = {
  name: { ru: "BERK GAPY", tk: "BERK GAPY" },
  headline: { ru: "Двери для вашего дома", tk: "Öýüňiz üçin gapylar" },
  intro: {
    ru: "Выберите дверь, подберите отделку и рассчитайте комплект.",
    tk: "Gapyny saýlaň, bezegini kesgitläň we toplumyň bahasyny hasaplaň.",
  },
  hero: "/images/work-1.webp",
  showHero: true,
  categoryTitle: { ru: "Категории", tk: "Görnüşler" },
  featuredTitle: { ru: "Выбор салона", tk: "Salonyň saýlawy" },
  projectTitle: { ru: "Двери в интерьере", tk: "Interýerdäki gapylar" },
  salonTitle: { ru: "Салоны", tk: "Salonlar" },
  measureTitle: { ru: "Замер и монтаж", tk: "Ölçeg we gurnama" },
  measureText: {
    ru: "Оставьте адрес и удобную дату. Менеджер согласует время визита.",
    tk: "Salgyňyzy we amatly senäni ýazyň. Işgärimiz geljek wagtyny ylalaşar.",
  },
  whatsapp: "",
  pickup: true,
  delivery: false,
  installation: true,
  cash: true,
  deliveryFee: 0,
  blocks: ["categories", "featured", "projects", "measure", "salons"],
  menu: [
    { path: "catalog", name: { ru: "Каталог", tk: "Katalog" } },
    { path: "measure", name: { ru: "Замер", tk: "Ölçeg" } },
  ],
};
export function effective(
  v: {
    price: number | null;
    promo: number | null;
    start: string | null;
    end: string | null;
  },
  now = Date.now(),
) {
  return v.promo !== null &&
    v.start &&
    v.end &&
    Date.parse(v.start) <= now &&
    now < Date.parse(v.end)
    ? v.promo
    : v.price;
}
export const choice = z.object({
  sku: key,
  addons: z.array(key).max(40),
  qty: z.number().int().min(1).max(99),
});
export const basket = z.array(choice).min(1).max(60);
export const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,25}$/)
  .refine((s) => /^[0-9]{7,15}$/.test(s.replace(/\D/g, "")));
export const customer = z.object({
  name: z.string().trim().min(2).max(120),
  phone,
  address: z.string().trim().max(400),
  comment: z.string().trim().max(1000),
  method: z.enum(["pickup", "delivery"]),
});
export const measureInput = z.object({
  phone,
  address: z.string().trim().min(3).max(400),
  date: z.iso.date(),
  comment: z.string().max(1000),
  name: z.string().max(120),
  model: z.string().max(100),
});
export type Choice = z.infer<typeof choice>;
export type Bi = z.infer<typeof bi>;
export function money(n: number, lang = "ru") {
  const whole = Math.floor(n / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, lang === "tk" ? "." : "\u00a0");
  const fraction = Math.round(n) % 100;
  return (
    whole + (fraction ? "," + String(fraction).padStart(2, "0") : "") + " TMT"
  );
}
