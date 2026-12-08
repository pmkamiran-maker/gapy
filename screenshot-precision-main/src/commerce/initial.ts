import { defaults, schemas, type Kind, type Bi } from "./schema.ts";
export const pair = (ru: string, tk = ru): Bi => ({ ru, tk });
const blank = pair("");
export type Seed = { kind: Kind; id: string; doc: any };
const make = (kind: Kind, id: string, doc: unknown): Seed => ({
  kind,
  id,
  doc: schemas[kind].parse(doc),
});
export function setup(): Seed[] {
  const filters = [
    "color",
    "material",
    "width",
    "height",
    "glazing",
    "opening",
    "finish",
  ];
  return [
    make("settings", "store", defaults),
    ...[
      ["entrance", "Входные двери", "Giriş gapylary"],
      ["interior", "Межкомнатные двери", "Otagara gapylar"],
      ["hidden", "Скрытые двери", "Gizlin gapylar"],
      ["sliding", "Раздвижные двери", "Süýşýän gapylar"],
      ["hardware", "Фурнитура", "Gapy esbaplary"],
    ].map(([id, ru, tk]) =>
      make("category", id!, {
        name: pair(ru!, tk),
        filters: id === "hardware" ? ["material", "color"] : filters,
      }),
    ),
    ...[
      ["delivery", "Доставка", "Eltip bermek"],
      ["payment", "Оплата", "Töleg"],
      ["installation", "Монтаж", "Gurnama"],
      ["warranty", "Гарантия", "Kepillik"],
    ].map(([id, ru, tk]) =>
      make("page", id!, {
        name: pair(ru!, tk),
        body: pair(
          "Условия уточняются в салоне.",
          "Şertleri salondan anyklaň.",
        ),
      }),
    ),
  ];
}
const baseProduct = {
  collection: "",
  description: blank,
  terms: blank,
  material: blank,
  glazing: blank,
  unit: "leaf",
  state: "published",
  featured: false,
  demo: false,
  gallery: [],
  components: [],
};
const baseVariant = {
  color: blank,
  finish: blank,
  width: 0,
  height: 0,
  opening: blank,
  configuration: blank,
  image: "",
  price: null,
  promo: null,
  start: null,
  end: null,
  availability: "stock",
};
type Source = {
  id: string;
  kind: string;
  model: string;
  detail: string;
  asset: string;
  variants: {
    row: number;
    height: number;
    width: number;
    namedSize?: string;
    namedWidth?: number;
    listedLength?: number;
    opening?: string;
  }[];
};
const finishes: Record<string, string> = {
  "Техно-дерево №3": "Tehno agaç №3",
  "Слоновая кость": "Pil süňki reňki",
  "Серо-бежевый": "Çal-bež",
  "Орех Рейган №3": "Reýgan hozy №3",
  "Светло-серый": "Açyk çal",
  "Орех эмаль №2": "Emally hoz №2",
  "Дуб Эггер": "Egger duby",
  Одностворчатая: "Bir ganatly",
  "Полуторная (глухая)": "Bir ýarym ganatly (aýnasyz)",
  "Полуторная (в тон)": "Bir ýarym ganatly (bir reňkde)",
  Полуторная: "Bir ýarym ganatly",
};
export function workbook(doors: Source[]): Seed[] {
  return doors.flatMap((d, i) => {
    const name = pair(
        d.model,
        d.model
          .replace(/Зелёный кристалл|Зел\. Кристалл/g, "Ýaşyl kristal")
          .replace("Три квадрата", "Üç inedördül")
          .replace("Вставное стекло", "Aýnaly gapy"),
      ),
      finish = pair(d.detail, finishes[d.detail] ?? d.detail),
      src = "/catalog-doors/" + d.asset + ".webp";
    return [
      make("product", d.id, {
        ...baseProduct,
        name,
        category: d.kind === "steel" ? "entrance" : "interior",
        description: finish,
        featured: [0, 3, 8, 24].includes(i),
        gallery: [{ src, alt: name, view: "front" }],
      }),
      ...d.variants.map((v) =>
        make("variant", "excel-" + v.row, {
          ...baseVariant,
          product: d.id,
          color: finish,
          width: v.width,
          height: v.height,
          image: src,
          opening: pair(
            v.opening ?? "",
            v.opening === "Левые" ? "Çep" : v.opening === "Правые" ? "Sag" : "",
          ),
          configuration: pair(
            [
              v.namedSize,
              v.listedLength ? String(v.listedLength) + " mm" : "",
              v.namedWidth ? "B " + v.namedWidth : "",
            ]
              .filter(Boolean)
              .join(" · "),
          ),
        }),
      ),
    ];
  });
}
export function demo(): Seed[] {
  const rows: Seed[] = [
    make("collection", "demo", {
      name: pair("Коллекция образцов", "Nusgalar toplumy"),
    }),
  ];
  for (const suffix of ["A", "B"])
    rows.push(
      make("salon", "DEMO-" + suffix, {
        name: pair("Демо-салон " + suffix, "Nusgalyk salon " + suffix),
        address: blank,
        hours: blank,
        phone: "",
        active: true,
      }),
    );
  const accessories = [
    ["frame", "Коробка", "Çarçuwa", 32000, "trim"],
    ["casing", "Наличник", "Daşlyk", 6000, "trim"],
    ["extension", "Добор", "Goşmaça tagta", 4500, "trim"],
    ["handle", "Ручка", "Tutawaç", 14500, "handle-brass"],
    ["hinge", "Петля", "Şarnir", 2500, "hardware-set"],
    ["lock", "Замок", "Gulp", 8500, "hardware-set"],
    ["install", "Монтаж после замера", "Ölçegden soň gurnama", 0, "work-3"],
  ] as const;
  for (const [id, ru, tk, price, img] of accessories) {
    const sku = "DEMO-" + id,
      name = pair(ru, tk),
      src = "/images/" + img + ".webp";
    rows.push(
      make("product", "demo-" + id, {
        ...baseProduct,
        category: "hardware",
        collection: "demo",
        name,
        unit: id === "install" ? "service" : "piece",
        demo: true,
        gallery: [{ src, alt: name, view: "detail" }],
      }),
      make("variant", sku, {
        ...baseVariant,
        product: "demo-" + id,
        price,
        image: src,
        availability: id === "install" ? "measure" : "stock",
      }),
    );
  }
  const names = [
    "Arça",
    "Merw",
    "Ahal",
    "Balkan",
    "Kenar",
    "Güneş",
    "Ak öý",
    "Sähra",
    "Nur",
    "Ýaprak",
    "Däne",
    "Gök",
  ];
  names.forEach((n, i) => {
    const id = "demo-" + String(i + 1).padStart(2, "0"),
      cat = ["interior", "entrance", "hidden", "sliding"][i % 4],
      name = pair(n),
      img =
        cat === "entrance"
          ? "entrance-bronze"
          : ["door-oak", "door-white", "door-gray", "door-walnut"][i % 4],
      src = "/images/" + img + ".webp";
    rows.push(
      make("product", id, {
        ...baseProduct,
        name,
        category: cat,
        collection: "demo",
        demo: true,
        featured: i < 4,
        description: pair(
          "Образец для подбора цвета, размера и комплекта.",
          "Reňki, ölçegi we toplumy saýlamak üçin nusga.",
        ),
        material: pair("Дерево", "Agaç"),
        glazing: pair("Без стекла", "Aýnasyz"),
        unit: i === 1 ? "set" : "leaf",
        gallery: [
          { src, alt: name, view: cat === "entrance" ? "outside" : "front" },
          {
            src:
              "/images/" +
              (cat === "entrance" ? "entrance-dark" : "work-1") +
              ".webp",
            alt: pair("Образец отделки", "Bezeg nusgasy"),
            view: cat === "entrance" ? "inside" : "interior",
          },
        ],
        components: accessories.map(([k]) => ({
          sku: "DEMO-" + k,
          qty: k === "hinge" ? 2 : 1,
          included: i === 1 && k === "hinge",
          unit: pair("шт.", "sany"),
        })),
      }),
    );
    for (const [j, width] of [800, 900].entries()) {
      const price = 95000 + i * 12500 + j * 10500;
      rows.push(
        make("variant", id.toUpperCase() + "-" + width, {
          ...baseVariant,
          product: id,
          price,
          color: j ? pair("Графит", "Grafit") : pair("Натуральный", "Tebigy"),
          finish: pair("Матовый", "Öçügsi"),
          image: j ? "/images/door-gray.webp" : src,
          width,
          height: 2000,
          opening: j ? pair("Правая", "Sag") : pair("Левая", "Çep"),
          availability: i === 11 ? "order" : "stock",
          ...(i === 0 && !j
            ? {
                promo: price - 15000,
                start: "2020-01-01T00:00:00Z",
                end: "2040-01-01T00:00:00Z",
              }
            : {}),
        }),
      );
    }
  });
  rows.push(
    make("project", "demo-project", {
      name: pair("Демонстрационный интерьер", "Nusgalyk interýer"),
      description: pair(
        "Пример сочетания двери и отделки.",
        "Gapy bilen bezegiň utgaşygynyň mysaly.",
      ),
      image: "/images/work-2.webp",
      product: "demo-01",
    }),
  );
  return rows;
}
