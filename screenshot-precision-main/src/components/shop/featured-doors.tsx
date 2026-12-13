import { useRef } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";

import { workbookDoors } from "@/data/workbook-doors";
import { useShopLocale } from "@/lib/shop-locale";
import { useShop } from "@/lib/shop-store";
import { positionPriceTmt, type CatalogPosition } from "@/lib/live-catalog";

const familyByVariant = new Map(
  workbookDoors.flatMap((door) => door.variants.map((variant) => ["excel-" + variant.row, door.id] as const)),
);

const copy = {
  ru: {
    eyebrow: "ВЫБРАННЫЕ МОДЕЛИ / BERK GAPY",
    title: "Форма. Фактура. Пространство.",
    intro: "Подборка дверей из каталога. Выберите модель — размеры и варианты открывания доступны внутри.",
    all: "Весь каталог", image: "Иллюстрация", from: "Ориентировочно от",
    wood: "Деревянные двери", steel: "Стальные двери", next: "Следующие модели", prev: "Предыдущие модели",
  },
  tk: {
    eyebrow: "SAÝLANAN MODELLER / BERK GAPY",
    title: "Görnüş. Dokuma. Giňişlik.",
    intro: "Katalogdan gapylar. Modeli saýlaň — ölçegleri we açylyş görnüşleri onuň sahypasynda bar.",
    all: "Ähli katalog", image: "Görkezme şekili", from: "Takmynan baha",
    wood: "Agaç gapylar", steel: "Polat gapylar", next: "Indiki modeller", prev: "Öňki modeller",
  },
  en: {
    eyebrow: "SELECTED MODELS / BERK GAPY",
    title: "Form. Texture. Space.",
    intro: "A considered selection from the catalog. Explore a model to compare its available sizes and opening directions.",
    all: "Explore catalog", image: "Illustration", from: "Indicative price from",
    wood: "Wooden doors", steel: "Steel doors", next: "Next models", prev: "Previous models",
  },
} as const;

function spaced(models: CatalogPosition[], count: number): CatalogPosition[] {
  if (models.length <= count) return models;
  const seen = new Set<string>();
  return [0, Math.floor(models.length / 2), models.length - 1]
    .map((index) => models[index]!)
    .filter((item) => !seen.has(item.id) && seen.add(item.id))
    .slice(0, count);
}

export function FeaturedDoors() {
  const rail = useRef<HTMLDivElement>(null);
  const { locale, t, price } = useShopLocale();
  const { positions, catalogStatus } = useShop();
  const c = copy[locale];

  const families = new Map<string, CatalogPosition>();
  for (const item of positions) {
    const key = familyByVariant.get(item.id) ?? item.id;
    if (!families.has(key)) families.set(key, item);
  }
  const models = [...families.values()];
  const featured = [
    ...spaced(models.filter((item) => item.kind === "wood"), 3),
    ...spaced(models.filter((item) => item.kind === "steel"), 3),
  ];

  function move(direction: number) {
    const target = rail.current;
    if (!target) return;
    const card = target.querySelector<HTMLElement>(".berk-feature-card");
    const distance = card ? card.getBoundingClientRect().width + 18 : target.clientWidth * 0.8;
    target.scrollBy({
      left: direction * distance,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <section className="berk-featured" id="berk-featured" aria-labelledby="berk-featured-title">
      <div className="shop-wrap">
        <div className="berk-featured-head">
          <div>
            <span className="berk-section-kicker">{c.eyebrow}</span>
            <h2 id="berk-featured-title">{c.title}</h2>
            <p>{c.intro}</p>
          </div>
          <div className="berk-featured-actions">
            <a href="/doors" className="berk-inline-link">{c.all} <ArrowUpRight size={17} aria-hidden="true" /></a>
            {featured.length > 3 && (
              <div className="berk-featured-arrows">
                <button type="button" onClick={() => move(-1)} aria-label={c.prev}><ArrowLeft size={20} aria-hidden="true" /></button>
                <button type="button" onClick={() => move(1)} aria-label={c.next}><ArrowRight size={20} aria-hidden="true" /></button>
              </div>
            )}
          </div>
        </div>
        {catalogStatus !== "ready" ? (
          <div className="berk-featured-loading" aria-busy={true} role="status">{t("Загружаем каталог…")}</div>
        ) : (
          <div className="berk-feature-rail" ref={rail} aria-label={c.title}>
            {featured.map((item,index) => (
              <article className="berk-feature-card" key={item.id}>
                <a href={"/doors/" + encodeURIComponent(item.id)} aria-label={t(item.name)}>
                  <div className="berk-feature-media">
                    <img src={item.image} alt="" loading="lazy" decoding="async" width={420} height={550} />
                    <span>{c.image}</span>
                  </div>
                  <div className="berk-feature-text">
                    <span className="berk-feature-meta">0{index + 1} / {item.kind === "wood" ? c.wood : c.steel}</span>
                    <h3>{t(item.name)}</h3>
                    <p>{t(item.detail)}</p>
                    <div className="berk-feature-bottom">
                      <span>{c.from} {price(positionPriceTmt(item.price))}</span>
                      <ArrowUpRight size={19} aria-hidden="true" />
                    </div>
                  </div>
                </a>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
