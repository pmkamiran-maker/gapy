import { useMemo, useState, type FormEvent } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { useShopLocale } from "@/lib/shop-locale";
import { useShop } from "@/lib/shop-store";

const copy = {
  ru: {
    eyebrow: "Помощь в выборе",
    title: "Найдите подходящий вариант.",
    intro: "Укажите известные параметры. Покажем только позиции из каталога, без выдуманных размеров.",
    type: "Тип двери", all: "Все двери", wood: "Деревянные", steel: "Стальные",
    width: "Ширина по прайс-листу", anyWidth: "Любая ширина",
    opening: "Открывание", anyOpening: "Не важно", left: "Левое", right: "Правое",
    button: "Показать варианты", count: "Подходящих позиций: {count}",
    note: "Размер проёма и комплектацию окончательно согласует менеджер.",
  },
  tk: {
    eyebrow: "Saýlamaga kömek", title: "Gerekli gapyny tapyň.",
    intro: "Belli ölçegleri görkeziň. Diňe katalogdaky bar bolan görnüşleri görkezýäris.",
    type: "Gapynyň görnüşi", all: "Ähli gapylar", wood: "Agaç gapylar", steel: "Polat gapylar",
    width: "Sanawdaky ini", anyWidth: "Islendik in",
    opening: "Açylyş tarapy", anyOpening: "Tapawudy ýok", left: "Çep", right: "Sag",
    button: "Görnüşleri görkez", count: "Laýyk gelýänler: {count}",
    note: "Gapy ýeriniň ölçegini we toplumyny menejer tassyklaýar.",
  },
  en: {
    eyebrow: "Find your fit", title: "Find the right door.",
    intro: "Choose the specifications you know. Only real catalog variants are listed.",
    type: "Door type", all: "All doors", wood: "Wooden", steel: "Steel",
    width: "Price-list width", anyWidth: "Any width",
    opening: "Opening direction", anyOpening: "Either", left: "Left", right: "Right",
    button: "View matching variants", count: "Matching variants: {count}",
    note: "Final doorway measurements and configuration are confirmed by the store.",
  },
} as const;

export function DoorFinder() {
  const { locale, t } = useShopLocale();
  const { positions, catalogStatus } = useShop();
  const c = copy[locale];
  const [category, setCategory] = useState("all");
  const [width, setWidth] = useState("");
  const [opening, setOpening] = useState("");

  const widths = useMemo(() =>
    [...new Set(
      positions
        .filter((item) => category === "all" || item.kind === category)
        .map((item) => item.width)
        .filter((value): value is number => typeof value === "number"),
    )].sort((a, b) => a - b), [positions, category],
  );
  const count = positions.filter((item) =>
    (category === "all" || item.kind === category) &&
    (!width || item.width === Number(width)) &&
    (!opening || item.opening === opening),
  ).length;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const url = new URL("/doors", window.location.origin);
    if (category !== "all") url.searchParams.set("category", category);
    if (width) url.searchParams.set("width", width);
    if (opening) url.searchParams.set("opening", opening);
    window.location.assign(url.pathname + url.search + "#door-search");
  }

  return (
    <section className="berk-finder" id="berk-finder" aria-labelledby="berk-finder-title">
      <div className="shop-wrap berk-finder-inner">
        <div className="berk-finder-heading">
          <span className="berk-section-kicker">{c.eyebrow}</span>
          <h2 id="berk-finder-title">{c.title}</h2>
          <p>{c.intro}</p>
        </div>
        <form className="berk-finder-form" onSubmit={onSubmit}>
          <label>
            <span>{c.type}</span>
            <select value={category} name="category" onChange={(event) => { setCategory(event.target.value); setWidth(""); setOpening(""); }}>
              <option value="all">{c.all}</option>
              <option value="wood">{c.wood}</option>
              <option value="steel">{c.steel}</option>
            </select>
          </label>
          <label>
            <span>{c.width}</span>
            <select value={width} name="width" onChange={(event) => setWidth(event.target.value)}>
              <option value="">{c.anyWidth}</option>
              {widths.map((value) => (
                <option key={value} value={value}>{value} {locale === "en" ? "mm" : t("мм")}</option>
              ))}
            </select>
          </label>
          <label>
            <span>{c.opening}</span>
            <select value={opening} name="opening" onChange={(event) => setOpening(event.target.value)}>
              <option value="">{c.anyOpening}</option>
              <option value="Левые">{c.left}</option>
              <option value="Правые">{c.right}</option>
            </select>
          </label>
          <button type="submit" className="berk-finder-submit">
            <Search size={17} aria-hidden="true" /> {c.button} <ArrowUpRight size={17} aria-hidden="true" />
          </button>
        </form>
        <div className="berk-finder-foot">
          {catalogStatus === "ready" && <span>{c.count.replace("{count}", String(count))}</span>}
          <span>{c.note}</span>
        </div>
      </div>
    </section>
  );
}
