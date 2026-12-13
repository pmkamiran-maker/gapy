import { ChevronDown, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { PositionRequestForm } from "@/components/shop/position-request-form";
import { ProductCard } from "@/components/shop/product-card";
import { workbookDoors } from "@/data/workbook-doors";
import {
  CATALOG_SLUGS,
  CATALOG_TITLES,
  type CatalogSlug,
  type Product,
} from "@/data/catalog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  availabilityLabel,
  positionPriceTmt,
  positionSize,
  CATALOG_AVAILABILITY,
  type CatalogAvailability,
  type CatalogKind,
  type CatalogPosition,
} from "@/lib/live-catalog";
import { useShop } from "@/lib/shop-store";
import {
  SORT_OPTIONS,
  filterProducts,
  matchesQuery,
  paginate,
  sortProducts,
  type SortKey,
} from "@/lib/catalog-search";
import { useShopLocale } from "@/lib/shop-locale";
import { STORE } from "@/lib/store-config";

export const DOOR_CATALOG_TITLE = "Каталог дверей и фурнитуры";

type Source = "all" | "priceList" | "demo";
export type Category = CatalogKind | CatalogSlug;
type CatalogView = "models" | "variants";

const familyByVariant = new Map(workbookDoors.flatMap(door => door.variants.map(variant => ["excel-" + variant.row, door.id] as const)));
const viewCopy = {
  ru: { view:"Режим просмотра", models:"Модели", variants:"Все варианты", result:"Найдено моделей: {count}", combined:"Найдено моделей и товаров: {count}", choose:"Выбрать модель", variations:"Вариантов: {count}", from:"От", availability:"Наличие вариантов уточняется" },
  tk: { view:"Görkeziliş görnüşi", models:"Modeller", variants:"Ähli görnüşler", result:"Tapylan modeller: {count}", combined:"Tapylan modeller we harytlar: {count}", choose:"Modeli saýla", variations:"Görnüşler: {count}", from:"Başlap", availability:"Görnüşleriň elýeterliligi anyklanýar" },
  en: { view:"View catalog", models:"Models", variants:"All variants", result:"Models found: {count}", combined:"Models and products found: {count}", choose:"Choose model", variations:"Variants: {count}", from:"From", availability:"Variant availability on request" },
} as const;

const groups: Record<CatalogKind, string> = {
  wood: "Деревянные двери",
  steel: "Стальные двери",
  hardware: "Фурнитура",
  trim: "Погонаж",
};

function catalogPrice(locale: string, price: number) {
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(positionPriceTmt(price))} TMT`;
}

function PositionAvailability({ item }: { item: CatalogPosition }) {
  const { t, locale } = useShopLocale();
  const days = item.leadTimeDays;
  return (
    <div className="catalog-availability">
      <span className="shop-stock" data-stock={item.availability}>
        {t(availabilityLabel(item.availability))}
      </span>
      {days !== undefined && (
        <span className="catalog-lead-time">
          {t("Срок поставки: {duration}", {
            duration: new Intl.NumberFormat(locale, {
              style: "unit",
              unit: "day",
              unitDisplay: "long",
            }).format(days),
          })}
        </span>
      )}
    </div>
  );
}

function DoorDetails({
  item,
  requestOpen,
  close,
  restoreFocus,
}: {
  item: CatalogPosition;
  requestOpen: boolean;
  close: () => void;
  restoreFocus: (event: Event) => void;
}) {
  const { t, locale } = useShopLocale();
  const { addToCart } = useShop();
  const [requesting, setRequesting] = useState(requestOpen);
  const size = positionSize(item);
  const price = catalogPrice(locale, item.price);
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent
        className="shop-dialog shop-panel-wide workbook-dialog"
        closeLabel={t("Закрыть")}
        onCloseAutoFocus={restoreFocus}
      >
        <div className="workbook-dialog-heading">
          <img src={item.image} alt="" width={105} height={140} />
          <div>
            <DialogTitle className="shop-dialog-title">
              {t(item.name)}
            </DialogTitle>
            <DialogDescription className="shop-dialog-description">
              {t(item.detail)}
            </DialogDescription>
            <strong className="catalog-position-price">{price}</strong>
            {(size || item.opening) && (
              <p className="catalog-position-spec">
                {[size && `${size} ${t("мм")}`, item.opening && t(item.opening)]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            <PositionAvailability item={item} />
            {item.image.startsWith("/catalog-doors/") && (
              <p>{t("Иллюстрация по описанию")}</p>
            )}
          </div>
        </div>
        {!requesting && item.availability !== "out" && (
          <button className="shop-button" type="button" onClick={() => { addToCart(item.id); close(); }}>
            {t("В корзину")}
          </button>
        )}
        {requesting ? (
          <PositionRequestForm positionId={item.id} />
        ) : (
          <button
            className="shop-button"
            type="button"
            onClick={() => setRequesting(true)}
          >
            {t("Уточнить наличие и заказать")}
          </button>
        )}
        <details className="catalog-technical">
          <summary>{t("Технические данные")}</summary>
          <div
            className="shop-comparison"
            role="region"
            aria-label={t("Размеры и цены")}
            tabIndex={0}
          >
            <table className="workbook-variants">
              <thead>
                <tr>
                  <th scope="col">{t("Строка Excel")}</th>
                  <th scope="col">{t("Ширина × высота, мм")}</th>
                  <th scope="col">{t("Размер в названии")}</th>
                  <th scope="col">{t("Поле «Длина»")}</th>
                  <th scope="col">{t("Открывание")}</th>
                  <th scope="col">{t("Цена, TMT")}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">{item.row ?? "—"}</th>
                  <td>
                    {item.width && item.height
                      ? `${item.width} × ${item.height}`
                      : "—"}
                  </td>
                  <td>
                    {item.namedSize ?? item.namedWidth ?? "—"}
                    {item.namedWidth !== undefined &&
                      item.namedWidth !== item.width && (
                        <strong className="workbook-discrepancy">
                          {t("Ширина расходится")}
                        </strong>
                      )}
                  </td>
                  <td>{item.listedLength ?? "—"}</td>
                  <td>{item.opening ? t(item.opening) : "—"}</td>
                  <td>{price}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {item.row && (
            <p className="workbook-note">
              {t(
                "Размеры показаны по исходным записям. Подпись «см» в Excel интерпретирована как «мм» для ширины и высоты.",
              )}
            </p>
          )}
        </details>
      </DialogContent>
    </Dialog>
  );
}

export function DoorCatalog({
  initialCategory = "all",
  initialSource = "all",
  initialWidth = "",
  initialOpening = "",
  initialView = "variants",
  embedded = false,
  onProduct,
}: {
  initialCategory?: Category;
  initialSource?: Source;
  initialWidth?: string;
  initialOpening?: string;
  initialView?: CatalogView;
  embedded?: boolean;
  onProduct: (product: Product) => void;
}) {
  const { t, locale, productText } = useShopLocale();
  const { positions, products, catalogStatus, addToCart } = useShop();
  const [category, setCategory] = useState<Category>(initialCategory);
  const [source, setSource] = useState<Source>(initialSource);
  const [view, setView] = useState<CatalogView>(initialView);
  const cv = viewCopy[locale];
  const [sort, setSort] = useState<SortKey>("popular");
  const [availability, setAvailability] = useState<CatalogAvailability | "all">(
    "all",
  );
  const [exactWidth, setExactWidth] = useState(initialWidth);
  const [openingSide, setOpeningSide] = useState(initialOpening);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<{
    item: CatalogPosition;
    requestOpen: boolean;
  } | null>(null);
  const catalogStart = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!embedded) document.title = `${t(DOOR_CATALOG_TITLE)} — ${t(STORE.name)}`;
  }, [t, embedded]);

  const needle = query.trim().toLowerCase();
  const widths = [
    ...new Set(
      positions.flatMap(({ width }) => (width === undefined ? [] : [width])),
    ),
  ].sort((a, b) => a - b);
  const fromWorkbook =
    source === "demo"
      ? []
      : positions.filter((item) => {
          if (category !== "all" && category !== item.kind) return false;
          if (availability !== "all" && item.availability !== availability)
            return false;
          if (exactWidth && item.width !== Number(exactWidth)) return false;
          if (openingSide && item.opening !== openingSide) return false;
          if (!needle) return true;
          const { namedSize, width, namedWidth, height, opening } = item;
          const fields = [
            item.name,
            item.detail,
            t(item.name),
            t(item.detail),
            namedSize,
            width,
            namedWidth,
            height,
            `${width} × ${height}`,
            opening,
            opening && t(opening),
          ];
          return fields.some(
            (field) =>
              field !== undefined &&
              String(field).toLowerCase().includes(needle),
          );
        });
  const fromDemo =
    source === "priceList" ||
    category === "wood" ||
    category === "steel" ||
    exactWidth ||
    openingSide
      ? []
      : filterProducts(products, category, {}).filter((product) => {
          if (availability !== "all" && product.stock !== availability)
            return false;
          if (!needle) return true;
          const { name, description } = productText(product);
          return (
            matchesQuery(product, needle) ||
            [name, description, t(product.collection)].some((text) =>
              text.toLowerCase().includes(needle),
            )
          );
        });
  const modelGroups = new Map<string, CatalogPosition[]>();
  for (const item of fromWorkbook) {
    const key = familyByVariant.get(item.id) ?? item.id;
    const group = modelGroups.get(key) ?? [];
    group.push(item);
    modelGroups.set(key, group);
  }
  const visibleWorkbook = view === "models"
    ? [...modelGroups.values()].map(variants => ({ item: variants[0]!, variants, source: "priceList" as const }))
    : fromWorkbook.map(item => ({ item, variants: [item], source: "priceList" as const }));
  const entries = [
    ...visibleWorkbook,
    ...sortProducts(fromDemo, source === "demo" ? sort : "popular").map(
      (product) => ({ product, source: "demo" as const }),
    ),
  ];
  const { items, pages, current } = paginate(entries, page);

  return (
    <div className="shop-wrap workbook-main" ref={catalogStart}>
      <header className="catalog-heading">
        <span className="berk-section-kicker">BERK GAPY / CATALOG</span>
        {embedded ? <h2>{t(DOOR_CATALOG_TITLE)}</h2> : <h1>{t(DOOR_CATALOG_TITLE)}</h1>}
      </header>
      <p className="workbook-note">
        {t(
          "Изображения иллюстративные. Исходные цены USD пересчитаны по согласованному курсу магазина: 1 USD = 20 TMT.",
        )}{" "}
        {t("Цены и наличие демотоваров приведены для примера.")}
      </p>
      <div className="berk-catalog-view" role="group" aria-label={cv.view}>
        <button type="button" aria-pressed={view === "models"} onClick={() => { setView("models"); setPage(1); }}>{cv.models}</button>
        <button type="button" aria-pressed={view === "variants"} onClick={() => { setView("variants"); setPage(1); }}>{cv.variants}</button>
      </div>
      <div className="workbook-controls">
        <label className="shop-search">
          <Search size={19} aria-hidden="true" />
          <span className="sr-only">{t("Поиск по каталогу")}</span>
          <input
            id="door-search"
            type="search"
            value={query}
            placeholder={t("Модель, отделка или размер")}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="shop-sort">
          <span className="sr-only">{t("Категории каталога")}</span>
          <select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value as Category);
              setPage(1);
            }}
          >
            <option value="all">{t("Все категории")}</option>
            {source !== "demo" && (
              <>
                <option value="wood">{t(groups.wood)}</option>
                <option value="steel">{t(groups.steel)}</option>
              </>
            )}
            {CATALOG_SLUGS.filter(
              (slug) =>
                slug !== "all" &&
                (source !== "priceList" ||
                  slug === "hardware" ||
                  slug === "trim"),
            ).map((slug) => (
              <option key={slug} value={slug}>
                {t(CATALOG_TITLES[slug])}
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </label>
        <label className="shop-sort">
          <span className="sr-only">{t("Источник товаров")}</span>
          <select
            value={source}
            onChange={(event) => {
              setSource(event.target.value as Source);
              if (event.target.value === "demo") {
                setExactWidth("");
                setOpeningSide("");
                if (availability === "unknown") setAvailability("all");
              }
              setCategory("all");
              setPage(1);
            }}
          >
            <option value="all">{t("Все товары")}</option>
            <option value="priceList">{t("Основной каталог")}</option>
            <option value="demo">{t("Демотовары")}</option>
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </label>
        {source === "demo" && (
          <label className="shop-sort">
            <span className="sr-only">{t("Сортировка")}</span>
            <select
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as SortKey);
                setPage(1);
              }}
            >
              {SORT_OPTIONS.map(({ key, label }) => (
                <option key={key} value={key}>
                  {t(label)}
                </option>
              ))}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </label>
        )}
      </div>
      <div className="workbook-controls catalog-fit-filters">
        <label className="shop-sort">
          <span className="sr-only">{t("Наличие")}</span>
          <select
            value={availability}
            onChange={(event) => {
              setAvailability(
                event.target.value as CatalogAvailability | "all",
              );
              setPage(1);
            }}
          >
            <option value="all">{t("Любое наличие")}</option>
            {CATALOG_AVAILABILITY.filter(
              (value) => source !== "demo" || value !== "unknown",
            ).map((value) => (
              <option key={value} value={value}>
                {t(availabilityLabel(value))}
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </label>
        {source !== "demo" && (
          <>
            <label className="shop-sort">
              <span className="sr-only">{t("Ширина, мм")}</span>
              <select
                value={exactWidth}
                onChange={(event) => {
                  setExactWidth(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("Любая ширина")}</option>
                {widths.map((width) => (
                  <option key={width} value={width}>
                    {width} {t("мм")}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </label>
            <label className="shop-sort">
              <span className="sr-only">{t("Открывание")}</span>
              <select
                value={openingSide}
                onChange={(event) => {
                  setOpeningSide(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("Любое открывание")}</option>
                <option value="Левые">{t("Левые")}</option>
                <option value="Правые">{t("Правые")}</option>
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </label>
          </>
        )}
        {(category !== "all" ||
          source !== "all" ||
          query ||
          availability !== "all" ||
          exactWidth ||
          openingSide) && (
          <button
            className="shop-text-link"
            type="button"
            onClick={() => {
              setCategory("all");
              setSource("all");
              setQuery("");
              setAvailability("all");
              setExactWidth("");
              setOpeningSide("");
              setSort("popular");
              setPage(1);
            }}
          >
            {t("Сбросить фильтры")}
          </button>
        )}
      </div>
      <p className="workbook-results" role="status">
        {catalogStatus === "ready"
          ? view === "variants" || source === "demo"
            ? t("Найдено позиций: {count}", { count: entries.length })
            : (source === "all" ? cv.combined : cv.result).replace("{count}", String(entries.length))
          : t(
              catalogStatus === "loading"
                ? "Загружаем каталог…"
                : "Каталог временно недоступен. Обновите страницу.",
            )}
      </p>
      {catalogStatus === "ready" &&
        (items.length ? (
          <div className="shop-grid workbook-grid">
            {items.map((entry, index) => {
              if (entry.source === "demo") {
                return (
                  <ProductCard
                    key={entry.product.id}
                    product={entry.product}
                    onOpen={() => onProduct(entry.product)}
                  />
                );
              }
              const { item, variants } = entry;
              const size = positionSize(item);
              const hasVariants = view === "models" && variants.length > 1;
              const minPrice = Math.min(...variants.map(variant => variant.price));
              return (
                <article className="shop-card" key={item.id}>
                  <a
                    className="berk-position-image-link"
                    href={`/doors/${encodeURIComponent(item.id)}`}
                    aria-label={t(item.name)}
                  >
                    <img
                      src={item.image}
                      alt=""
                      loading={current === 1 && index < 4 ? "eager" : "lazy"}
                      decoding="async"
                      width={314}
                      height={418}
                    />
                    {item.image.startsWith("/catalog-doors/") && (
                      <span className="berk-position-image-note">{t("Иллюстрация по описанию")}</span>
                    )}
                  </a>
                  <div className="shop-card-body">
                    <p className="shop-card-brand">{t(groups[item.kind])}</p>
                    <h2><a className="berk-position-name" href={`/doors/${encodeURIComponent(item.id)}`}>{t(item.name)}</a></h2>
                    <p>{t(item.detail)}</p>
                    {hasVariants ? (
                      <p className="catalog-position-spec">{cv.variations.replace("{count}", String(variants.length))}</p>
                    ) : (size || item.opening) && (
                      <p className="catalog-position-spec">
                        {[
                          size && `${size} ${t("мм")}`,
                          item.opening && t(item.opening),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                    <strong className="catalog-position-price">
                      {hasVariants && <span className="berk-from-price">{cv.from} </span>}
                      {catalogPrice(locale, minPrice)}
                    </strong>
                    {hasVariants ? <p className="berk-card-availability">{cv.availability}</p> : <PositionAvailability item={item} />}
                    <div className="catalog-position-actions">
                      <a className="berk-position-more" href={`/doors/${encodeURIComponent(item.id)}`}>
                        {view === "models" ? cv.choose : t("Подробнее")} <span aria-hidden="true">↗</span>
                      </a>
                      {view === "variants" && (
                        <>
                      {item.availability !== "out" && (
                        <button type="button" className="shop-button" onClick={() => addToCart(item.id)}>
                          {t("В корзину")}
                        </button>
                      )}
                      <button
                        type="button"
                        className="shop-text-link"
                        onClick={(event) => {
                          opener.current = event.currentTarget;
                          setSelected({ item, requestOpen: true });
                        }}
                      >
                        {t("Оставить заявку")}
                      </button>
                      <button
                        type="button"
                        className="shop-text-link"
                        onClick={(event) => {
                          opener.current = event.currentTarget;
                          setSelected({ item, requestOpen: false });
                        }}
                        aria-label={t("Размеры и цены для {name}", {
                          name: item.row
                            ? `${t(item.name)} · ${t(item.detail)} · ${t("Строка Excel")} ${item.row}`
                            : t(item.name),
                        })}
                      >
                        {t("Размеры и цены")}
                      </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="shop-empty">{t("Товары не найдены")}</p>
        ))}
      {catalogStatus === "ready" && pages > 1 && (
        <nav className="shop-pagination" aria-label={t("Страницы каталога")}>
          {Array.from({ length: pages }, (_, index) => index + 1).map(
            (number) => (
              <button
                type="button"
                key={number}
                aria-label={t("Страница {number}", { number })}
                aria-current={current === number ? "page" : undefined}
                onClick={() => {
                  setPage(number);
                  catalogStart.current?.scrollIntoView({ block: "start" });
                }}
              >
                {number}
              </button>
            ),
          )}
        </nav>
      )}
      {selected && (
        <DoorDetails
          item={selected.item}
          requestOpen={selected.requestOpen}
          close={() => setSelected(null)}
          restoreFocus={(event) => {
            event.preventDefault();
            opener.current?.focus();
          }}
        />
      )}
    </div>
  );
}
