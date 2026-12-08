import { useEffect, useState, type FormEvent } from "react";
import { useRouterState } from "@tanstack/react-router";
import {
  Heart,
  SlidersHorizontal,
  ShoppingBag,
  ArrowRight,
  Scale,
  Ruler,
  Menu,
  X,
} from "lucide-react";
import { type Catalog, type Choice, type Bi, money } from "./schema";
import { call, problem, RequestError } from "./http";
import { type Line } from "./checkout";
import "./store.css";
type Lang = "ru" | "tk";
type Row = Choice & { key: string };
type Product = Catalog["products"][number];
type Variant = Catalog["variants"][number];
type Props = {
  data: Catalog;
  lang: Lang;
  screen: string;
  id: string;
  online: boolean;
};
function useSaved<T>(key: string, initial: T) {
  const [v, set] = useState(initial);
  useEffect(() => {
    try {
      const s = localStorage.getItem(key);
      if (s) set(JSON.parse(s));
    } catch {}
  }, [key]);
  return [
    v,
    (n: T) => {
      set(n);
      try {
        localStorage.setItem(key, JSON.stringify(n));
      } catch {}
    },
  ] as const;
}
const label = (b: Bi, l: Lang) => b[l] || b[l === "ru" ? "tk" : "ru"];
const display = (v: Variant, l: Lang) =>
  [
    v.color[l],
    v.width && v.height ? v.width + "×" + v.height : "",
    v.opening[l],
    v.configuration[l],
  ]
    .filter(Boolean)
    .join(" · ");
export function Store({ data: d, lang: l, screen, id, online }: Props) {
  const t = (ru: string, tk: string) => (l === "ru" ? ru : tk),
    root = "/" + l;
  const url = useRouterState({ select: (s) => s.location }),
    params = new URLSearchParams(url.searchStr);
  const [cart, setCart] = useSaved<Row[]>("berk-cart-v1", []),
    [fav, setFav] = useSaved<string[]>("berk-favorites", []),
    [compare, setCompare] = useSaved<string[]>("berk-compare", []);
  const [mobile, setMobile] = useState(false);
  const toggle = (ids: string[], k: string, save: (v: string[]) => void) =>
    save(ids.includes(k) ? ids.filter((v) => v !== k) : [...ids, k]);
  const p = d.products.find((x) => x.id === id);
  const nav = d.settings.menu;
  function card(p: Product, match?: Variant[]) {
    const variants = match ?? d.variants.filter((v) => v.product === p.id),
      prices = variants.map((v) => v.current).filter((n) => n !== null),
      min = prices.length ? Math.min(...prices) : null;
    const best = match?.find((v) => v.current === min) ?? match?.[0],
      href =
        root +
        "/door/" +
        p.id +
        (best ? "?sku=" + encodeURIComponent(best.id) : "");
    const has = d.stock.some(
      (s) => s.available > 0 && variants.some((v) => v.id === s.sku),
    );
    return (
      <article className="model" key={p.id}>
        <a className="modelphoto" href={href}>
          {(best?.image || p.gallery[0]) && (
            <img
              loading="lazy"
              src={best?.image || p.gallery[0]?.src}
              alt={label(p.gallery[0]?.alt ?? p.name, l)}
            />
          )}
        </a>
        <button
          className="heart"
          aria-label={t("Избранное", "Halanlarym")}
          aria-pressed={fav.includes(p.id)}
          onClick={() => toggle(fav, p.id, setFav)}
        >
          <Heart
            size={18}
            fill={fav.includes(p.id) ? "currentColor" : "none"}
          />
        </button>
        <div className="micro">
          {p.demo ? "DEMO · " : ""}
          {label(
            d.categories.find((c) => c.id === p.category)?.name ?? p.name,
            l,
          )}
        </div>
        <h3>
          <a href={href}>{label(p.name, l)}</a>
        </h3>
        <strong>
          {min === null
            ? t("Цена по запросу", "Baha sorag boýunça")
            : (prices.some((n) => n !== min) ? t("от ", "başlap ") : "") +
              money(min, l)}
        </strong>
        {p.unit === "leaf" && min !== null && (
          <small> / {t("за полотно", "gapy ganaty")}</small>
        )}
        <div className="modelbottom">
          <span>
            {has
              ? t("В наличии", "Ammarda bar")
              : variants.some((v) => v.availability === "order")
                ? t("Под заказ", "Sargyt boýunça")
                : t("Уточнить наличие", "Elýeterliligini soraň")}
          </span>
          <button
            aria-label={t("Сравнить", "Deňeşdir")}
            aria-pressed={compare.includes(p.id)}
            onClick={() => toggle(compare, p.id, setCompare)}
          >
            <Scale size={16} />
          </button>
        </div>
      </article>
    );
  }
  const grid = (ps: Product[], matches?: Map<string, Variant[]>) => (
    <div className="models">{ps.map((p) => card(p, matches?.get(p.id)))}</div>
  );
  return (
    <div className="berk">
      <header className="bhead">
        <a className="wordmark" href={root}>
          <i aria-hidden="true" />
          {label(d.settings.name, l)}
        </a>
        <nav className={mobile ? "open" : ""}>
          {nav.map((n, i) => (
            <a key={i} href={root + "/" + n.path}>
              {label(n.name, l)}
            </a>
          ))}
        </nav>
        <div className="tools">
          <a
            className="switch"
            href={
              "/" +
              (l === "ru" ? "tk" : "ru") +
              url.pathname.slice(3) +
              url.searchStr
            }
            onClick={(e) => {
              e.preventDefault();
              location.href =
                "/" +
                (l === "ru" ? "tk" : "ru") +
                location.pathname.slice(3) +
                location.search;
            }}
          >
            {l === "ru" ? "TM" : "RU"}
          </a>
          <a
            href={root + "/favorites"}
            aria-label={t("Избранное", "Halanlarym")}
          >
            <Heart />
          </a>
          <a href={root + "/compare"} aria-label={t("Сравнение", "Deňeşdirme")}>
            <Scale />
          </a>
          <a href={root + "/cart"} aria-label={t("Корзина", "Sebet")}>
            <ShoppingBag />
            {cart.length > 0 && <b>{cart.length}</b>}
          </a>
          <button
            className="hamb"
            onClick={() => setMobile(!mobile)}
            aria-label={t("Меню", "Menýu")}
          >
            {mobile ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main>
        {screen === "" && (
          <>
            {d.settings.showHero !== false && (
              <section className="showcase">
                <img
                  src={d.settings.hero}
                  fetchPriority="high"
                  alt={t("Дверь в интерьере", "Interýerdäki gapy")}
                />
                <div>
                  <div className="eyebrow">{label(d.settings.name, l)}</div>
                  <h1>{label(d.settings.headline, l)}</h1>
                  <p>{label(d.settings.intro, l)}</p>
                  <a className="btn ivory" href={root + "/catalog"}>
                    {t("Смотреть каталог", "Katalogy gör")}{" "}
                    <ArrowRight size={17} />
                  </a>
                </div>
              </section>
            )}
            {d.settings.blocks.map((block) => (
              <section className="band" key={block}>
                {block === "categories" ? (
                  <>
                    <h2>
                      {d.settings.categoryTitle?.[l] ??
                        t("Категории", "Görnüşler")}
                    </h2>
                    <div className="catlinks">
                      {d.categories.map((c) => (
                        <a key={c.id} href={root + "/catalog?category=" + c.id}>
                          {label(c.name, l)} <ArrowRight size={17} />
                        </a>
                      ))}
                    </div>
                  </>
                ) : block === "featured" ? (
                  <>
                    <h2>
                      {d.settings.featuredTitle?.[l] ??
                        t("Выбор салона", "Salonyň saýlawy")}
                    </h2>
                    {grid(d.products.filter((p) => p.featured).slice(0, 8))}
                  </>
                ) : block === "measure" ? (
                  <div className="measbanner">
                    <Ruler />
                    <div>
                      <h2>
                        {d.settings.measureTitle?.[l] ??
                          t("Замер и монтаж", "Ölçeg we gurnama")}
                      </h2>
                      <p>
                        {d.settings.measureText?.[l] ??
                          t(
                            "Оставьте адрес и удобную дату. Менеджер согласует время визита.",
                            "Salgyňyzy we amatly senäni ýazyň. Işgärimiz geljek wagtyny ylalaşar.",
                          )}
                      </p>
                    </div>
                    <a className="btn" href={root + "/measure"}>
                      {t("Вызвать замерщика", "Ölçeýji çagyrmak")}
                    </a>
                  </div>
                ) : block === "projects" && d.projects.length ? (
                  <>
                    <h2>
                      {d.settings.projectTitle?.[l] ??
                        t("Двери в интерьере", "Interýerdäki gapylar")}
                    </h2>
                    <div className="projects">
                      {d.projects.map((x) => (
                        <figure key={x.id}>
                          <img
                            loading="lazy"
                            src={x.image}
                            alt={label(x.name, l)}
                          />
                          <figcaption>
                            <strong>{label(x.name, l)}</strong>{" "}
                            {label(x.description, l)}{" "}
                            {x.product && (
                              <a href={root + "/door/" + x.product}>↗</a>
                            )}
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  </>
                ) : block === "salons" && d.salons.length ? (
                  <>
                    <h2>
                      {d.settings.salonTitle?.[l] ?? t("Салоны", "Salonlar")}
                    </h2>
                    <div className="catlinks">
                      {d.salons.map((s) => (
                        <div key={s.id}>
                          <b>{label(s.name, l)}</b>
                          <p>
                            {[s.address[l], s.hours[l], s.phone]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                      ))}
                    </div>
                  </>
                ) : null}
              </section>
            ))}
          </>
        )}
        {screen === "catalog" && <Listing d={d} l={l} q={params} grid={grid} />}
        {screen === "door" && p && (
          <Door d={d} p={p} l={l} q={params} cart={cart} setCart={setCart} />
        )}
        {screen === "cart" && (
          <Cart d={d} l={l} cart={cart} setCart={setCart} online={online} />
        )}
        {screen === "measure" && (
          <Measure
            l={l}
            model={params.get("model") ?? ""}
            custom={params.has("custom")}
            online={online}
          />
        )}
        {screen === "favorites" && (
          <section className="band">
            <h1>{t("Избранное", "Halanlarym")}</h1>
            {fav.length ? (
              grid(d.products.filter((p) => fav.includes(p.id)))
            ) : (
              <p>
                {t(
                  "Сохраните модели с помощью сердца в каталоге.",
                  "Katalogda ýürek düwmesi bilen gapylary saklaň.",
                )}
              </p>
            )}
          </section>
        )}
        {screen === "compare" && (
          <section className="band">
            <h1>{t("Сравнение", "Deňeşdirme")}</h1>
            {compare.length ? (
              <div className="overflow">
                <table>
                  <thead>
                    <tr>
                      <th></th>
                      {d.products
                        .filter((p) => compare.includes(p.id))
                        .map((p) => (
                          <th key={p.id}>
                            <a href={root + "/door/" + p.id}>
                              {label(p.name, l)}
                            </a>{" "}
                            <button
                              aria-label={t("Удалить", "Aýyrmak")}
                              onClick={() => toggle(compare, p.id, setCompare)}
                            >
                              ×
                            </button>
                          </th>
                        ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      [
                        "material",
                        "glazing",
                        "color",
                        "width",
                        "height",
                        "price",
                      ] as const
                    ).map((k, i) => (
                      <tr key={k}>
                        <th>
                          {
                            [
                              t("Материал", "Material"),
                              t("Остекление", "Aýna"),
                              t("Цвет", "Reňk"),
                              t("Ширина, мм", "Ini, mm"),
                              t("Высота, мм", "Boýy, mm"),
                              t("Цена", "Baha"),
                            ][i]
                          }
                        </th>
                        {d.products
                          .filter((p) => compare.includes(p.id))
                          .map((p) => (
                            <td key={p.id}>
                              {k === "material" || k === "glazing"
                                ? label(p[k], l)
                                : [
                                    ...new Set(
                                      d.variants
                                        .filter((v) => v.product === p.id)
                                        .map((v) =>
                                          k === "color"
                                            ? label(v.color, l)
                                            : k === "price"
                                              ? v.current === null
                                                ? "—"
                                                : money(v.current, l)
                                              : v[k],
                                        ),
                                    ),
                                  ].join(" / ") || "—"}
                            </td>
                          ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>
                {t(
                  "Добавьте модели значком весов в каталоге.",
                  "Katalogda terezi nyşany bilen görnüşleri goşuň.",
                )}
              </p>
            )}
          </section>
        )}
        {screen === "page" && (
          <section className="band article">
            <h1>{d.pages.find((p) => p.id === id)?.name[l]}</h1>
            <p>{d.pages.find((p) => p.id === id)?.body[l]}</p>
          </section>
        )}
      </main>
      <footer>
        <a className="wordmark" href={root}>
          <i />
          {label(d.settings.name, l)}
        </a>
        <div>
          {d.pages.map((p) => (
            <a key={p.id} href={root + "/page/" + p.id}>
              {label(p.name, l)}
            </a>
          ))}
        </div>
      </footer>
    </div>
  );
}
function Listing({
  d,
  l,
  q,
  grid,
}: {
  d: Catalog;
  l: Lang;
  q: URLSearchParams;
  grid: (p: Product[], matches?: Map<string, Variant[]>) => React.ReactNode;
}) {
  const t = (a: string, b: string) => (l === "ru" ? a : b),
    cat = q.get("category") ?? "",
    catRow = d.categories.find((c) => c.id === cat),
    [open, setOpen] = useState(false);
  const source = d.products.filter((p) => !cat || p.category === cat),
    variants = d.variants.filter((v) => source.some((p) => p.id === v.product));
  const fields = catRow?.filters ?? [
    ...new Set(d.categories.flatMap((c) => c.filters)),
  ];
  const names = {
    color: t("Цвет", "Reňk"),
    material: t("Материал", "Material"),
    width: t("Ширина, мм", "Ini, mm"),
    height: t("Высота, мм", "Boýy, mm"),
    glazing: t("Остекление", "Aýna"),
    opening: t("Открывание", "Açylyşy"),
    finish: t("Покрытие", "Örtük"),
  };
  const options = (pairs: [string, string][]) =>
    [...new Map(pairs.filter((x) => x[0] && x[0] !== "0")).entries()].map(
      ([k, n]) => (
        <option key={k} value={k}>
          {n}
        </option>
      ),
    );
  const attr = (
    v: Variant,
    p: Product,
    k: (typeof fields)[number],
    lang: Lang,
  ) => {
    if (k === "glazing" || k === "material") return p[k][lang];
    if (k === "height" || k === "width") return String(v[k]);
    return v[k][lang];
  };
  const salon = q.get("salon"),
    avail = q.get("availability"),
    search = (q.get("q") || "").trim().toLowerCase();
  const matches = source.flatMap((p) => {
    if (q.get("collection") && p.collection !== q.get("collection")) return [];
    const vs = variants.filter(
      (v) =>
        v.product === p.id &&
        (!search ||
          [p.name.ru, p.name.tk, v.id]
            .join(" ")
            .toLowerCase()
            .includes(search)) &&
        fields.every((k) => !q.get(k) || q.get(k) === attr(v, p, k, "ru")) &&
        (!q.get("min") ||
          (v.current !== null && v.current >= Number(q.get("min")) * 100)) &&
        (!q.get("max") ||
          (v.current !== null && v.current <= Number(q.get("max")) * 100)) &&
        ((!salon && !avail) || avail === "order"
          ? !avail || v.availability === "order"
          : d.stock.some(
              (s) =>
                s.sku === v.id &&
                (!salon || s.salon === salon) &&
                s.available > 0,
            )),
    );
    if (!vs.length) return [];
    const vals = vs.map((v) => v.current).filter((x) => x !== null);
    return [{ p, vs, price: vals.length ? Math.min(...vals) : null }];
  });
  const sort = q.get("sort");
  matches.sort((a, b) =>
    sort === "name"
      ? a.p.name[l].localeCompare(b.p.name[l])
      : a.price === null
        ? Number(b.price !== null)
        : b.price === null
          ? -1
          : (sort === "desc" ? -1 : 1) * (a.price - b.price),
  );
  const page = Math.max(
    1,
    Math.min(Math.ceil(matches.length / 18), Number(q.get("page")) || 1),
  );
  const sel = (k: string, title: string, opts: React.ReactNode) => (
    <label key={k}>
      {title}
      <select name={k} defaultValue={q.get(k) ?? ""}>
        <option value="">{t("Все", "Ählisi")}</option>
        {opts}
      </select>
    </label>
  );
  return (
    <section className="band">
      <h1>{t("Каталог дверей", "Gapy katalogy")}</h1>
      <div className="categorytabs">
        <a className={!cat ? "active" : ""} href={"/" + l + "/catalog"}>
          {t("Все", "Ählisi")}
        </a>
        {d.categories.map((c) => (
          <a
            className={cat === c.id ? "active" : ""}
            key={c.id}
            href={"/" + l + "/catalog?category=" + c.id}
          >
            {label(c.name, l)}
          </a>
        ))}
      </div>
      <button className="filtermobile" onClick={() => setOpen(!open)}>
        <SlidersHorizontal size={17} />
        {t("Фильтры", "Süzgüçler")}
      </button>
      <div className="cataloglayout">
        <form className={"filters " + (open ? "visible" : "")} method="get">
          <input type="hidden" name="category" value={cat} />
          <label>
            {t("Название или артикул", "Ady ýa-da artikuly")}
            <input name="q" defaultValue={q.get("q") ?? ""} type="search" />
          </label>
          {sel(
            "sort",
            t("Сортировка", "Tertiplemek"),
            options([
              ["asc", t("Сначала дешевле", "Arzandan gymmada")],
              ["desc", t("Сначала дороже", "Gymmatdan arzana")],
              ["name", t("По названию", "Ady boýunça")],
            ]),
          )}
          <div className="twocol">
            {["min", "max"].map((k, i) => (
              <label key={k}>
                {i ? t("До TMT", "Çenli TMT") : t("От TMT", "Başlap TMT")}
                <input
                  name={k}
                  defaultValue={q.get(k) ?? ""}
                  type="number"
                  min="0"
                  step=".01"
                />
              </label>
            ))}
          </div>
          {sel(
            "availability",
            t("Наличие", "Elýeterlilik"),
            options([
              ["in", t("В наличии", "Ammarda bar")],
              ["order", t("Под заказ", "Sargyt boýunça")],
            ]),
          )}
          {sel(
            "salon",
            t("Салон", "Salon"),
            options(d.salons.map((s) => [s.id, label(s.name, l)])),
          )}
          {d.collections.length > 0 &&
            sel(
              "collection",
              t("Коллекция", "Toplum"),
              options(d.collections.map((c) => [c.id, label(c.name, l)])),
            )}
          {fields.map((k) => {
            const pairs = variants.map((v) => {
              const p = source.find((x) => x.id === v.product)!;
              return [attr(v, p, k, "ru"), attr(v, p, k, l)] as [
                string,
                string,
              ];
            });
            return (
              pairs.some((x) => x[0] && x[0] !== "0") &&
              sel(k, names[k], options(pairs))
            );
          })}
          <button className="btn">{t("Применить", "Görkez")}</button>
          <a href={"/" + l + "/catalog"}>
            {t("Сбросить фильтры", "Süzgüçleri aýyrmak")}
          </a>
        </form>
        <div>
          <p className="resultcount">
            {t("Найдено моделей", "Tapylan görnüşler")} · {matches.length}
          </p>
          {grid(
            matches.slice((page - 1) * 18, page * 18).map((m) => m.p),
            new Map(matches.map((m) => [m.p.id, m.vs])),
          )}
          <div className="pages">
            {Array.from({ length: Math.ceil(matches.length / 18) }, (_, i) => {
              const next = new URLSearchParams(q);
              next.set("page", String(i + 1));
              return (
                <a
                  className={page === i + 1 ? "active" : ""}
                  key={i}
                  href={"?" + next}
                >
                  {i + 1}
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
function Door({
  d,
  p,
  l,
  q,
  cart,
  setCart,
}: {
  d: Catalog;
  p: Product;
  l: Lang;
  q: URLSearchParams;
  cart: Row[];
  setCart: (r: Row[]) => void;
}) {
  const t = (a: string, b: string) => (l === "ru" ? a : b),
    vs = d.variants.filter((v) => v.product === p.id),
    [sku, select] = useState(q.get("sku") ?? vs[0]?.id ?? ""),
    v = vs.find((v) => v.id === sku) ?? vs[0];
  const [addons, setAddons] = useState<string[]>(q.getAll("add")),
    [photo, setPhoto] = useState(""),
    [added, setAdded] = useState(false);
  const url = (sk: string, opts: string[]) => {
    const s = new URLSearchParams(location.search);
    s.set("sku", sk);
    s.delete("add");
    opts.forEach((x) => s.append("add", x));
    history.replaceState(null, "", "?" + s);
  };
  if (!v)
    return (
      <section className="band">
        <h1>{label(p.name, l)}</h1>
        <a href={"/" + l + "/measure?model=" + p.id}>
          {t("Запросить расчёт", "Hasaplama soramak")}
        </a>
      </section>
    );
  const rules = p.components
    .filter((c) => !c.variants?.length || c.variants.includes(v.id))
    .flatMap((c) => {
      const opt = d.variants.find((v) => v.id === c.sku),
        m = opt && d.products.find((p) => p.id === opt.product);
      if (!opt || !m || (m.unit === "service" && !d.settings.installation))
        return [];
      return [{ ...c, opt, m, inc: c.included || v.included.includes(c.sku) }];
    });
  const chosen = rules.filter((c) => c.inc || addons.includes(c.sku)),
    total =
      (v.current ?? 0) +
      chosen.reduce(
        (n, c) => n + (c.inc ? 0 : (c.opt.current ?? 0) * c.qty),
        0,
      );
  const isAvailable =
    v.availability === "order" ||
    d.stock.some((s) => s.sku === v.id && s.available > 0);
  const fields = [
    "color",
    "finish",
    "width",
    "height",
    "opening",
    "configuration",
  ] as const;
  const val = (o: Variant, k: (typeof fields)[number]) =>
    typeof o[k] === "number" ? String(o[k]) : (o[k] as Bi)[l];
  const choose = (sk: string) => {
    select(sk);
    setPhoto("");
    setAdded(false);
    url(sk, addons);
  };
  const link = "/" + l + "/door/" + p.id + "?sku=" + v.id;
  const pics = [
      ...new Set([v.image, ...p.gallery.map((g) => g.src)].filter(Boolean)),
    ],
    main = photo || pics[0];
  return (
    <section className="band">
      <a className="back" href={"/" + l + "/catalog"}>
        ← {t("Каталог", "Katalog")}
      </a>
      <div className="doorlayout">
        <div>
          {main && (
            <a href={main} target="_blank" rel="noreferrer">
              <img
                className="doorphoto"
                src={main}
                alt={label(
                  p.gallery.find((x) => x.src === main)?.alt ?? p.name,
                  l,
                )}
              />
            </a>
          )}
          <div className="thumbs">
            {pics.map((src) => (
              <button key={src} onClick={() => setPhoto(src)}>
                <img
                  src={src}
                  alt={label(
                    p.gallery.find((x) => x.src === src)?.alt ?? p.name,
                    l,
                  )}
                />
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="micro">
            {p.demo ? "DEMO · " : ""}
            {d.categories.find((c) => c.id === p.category)?.name[l]}
          </div>
          <h1>{label(p.name, l)}</h1>
          <small>
            {t("Артикул", "Artikul")} · {v.id}
          </small>
          <p>{label(p.description, l)}</p>
          <div className="bprice">
            {v.current === null
              ? t("Цена по запросу", "Baha sorag boýunça")
              : money(v.current, l)}{" "}
            {v.current !== v.price && v.price !== null && (
              <del>{money(v.price, l)}</del>
            )}
          </div>
          <small>
            {p.unit === "leaf"
              ? t("за полотно", "gapy ganaty üçin")
              : p.unit === "set"
                ? t("за комплект", "toplum üçin")
                : ""}
          </small>
          <div className="variantgrid">
            {fields.map((k, i) => {
              const eligible = vs.filter((o) =>
                  fields
                    .slice(0, i)
                    .every((prev) => val(v, prev) === val(o, prev)),
                ),
                values = [...new Set(eligible.map((o) => val(o, k)))];
              if (!values.some((x) => x && x !== "0")) return null;
              return (
                <label key={k}>
                  {
                    [
                      t("Цвет", "Reňk"),
                      t("Покрытие", "Örtük"),
                      t("Ширина, мм", "Ini, mm"),
                      t("Высота, мм", "Boýy, mm"),
                      t("Открывание", "Açylyşy"),
                      t("Исполнение", "Görnüşi"),
                    ][i]
                  }
                  <select
                    value={val(v, k)}
                    onChange={(e) =>
                      choose(
                        eligible.find((o) => val(o, k) === e.target.value)!.id,
                      )
                    }
                  >
                    {values.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
              );
            })}
          </div>
          {vs.length > 1 && (
            <label>
              {t("Вариант / артикул", "Görnüş / artikul")}
              <select value={v.id} onChange={(e) => choose(e.target.value)}>
                {vs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.id} · {display(o, l)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p>
            {[p.material[l], p.glazing[l], p.terms[l]]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {d.salons.map((s) => (
            <small className="stockline" key={s.id}>
              {label(s.name, l)} ·{" "}
              {v.availability === "order"
                ? t("Под заказ", "Sargyt boýunça")
                : (d.stock.find((r) => r.sku === v.id && r.salon === s.id)
                    ?.available ?? 0)}
            </small>
          ))}
          {rules.length > 0 && (
            <fieldset>
              <legend>{t("Соберите комплект", "Toplumy düzüň")}</legend>
              {rules.map((c) => (
                <label className="check" key={c.sku}>
                  <input
                    type="checkbox"
                    checked={c.inc || addons.includes(c.sku)}
                    disabled={
                      c.inc ||
                      (c.opt.current === null &&
                        c.opt.availability !== "measure")
                    }
                    onChange={(e) => {
                      const opts = e.target.checked
                        ? [...addons, c.sku]
                        : addons.filter((x) => x !== c.sku);
                      setAddons(opts);
                      url(v.id, opts);
                      setAdded(false);
                    }}
                  />
                  <span>
                    {label(c.m.name, l)} · {c.qty} {label(c.unit, l)}
                  </span>
                  <b>
                    {c.inc
                      ? t("Включено", "Topluma girýär")
                      : c.opt.availability === "measure"
                        ? t("После замера", "Ölçegden soň")
                        : money((c.opt.current ?? 0) * c.qty, l)}
                  </b>
                </label>
              ))}
            </fieldset>
          )}
          {v.current !== null && (
            <div className="sum">
              <span>{t("Известная сумма", "Belli bolan jemi")}</span>
              <b>{money(total, l)}</b>
            </div>
          )}
          <div className="actions">
            {v.current !== null && isAvailable && p.unit !== "service" && (
              <button
                className="btn"
                onClick={() => {
                  const edit = q.get("edit"),
                    row = {
                      key: edit || crypto.randomUUID(),
                      sku: v.id,
                      addons: chosen.filter((c) => !c.inc).map((c) => c.sku),
                      qty: 1,
                    };
                  setCart(
                    edit && cart.some((r) => r.key === edit)
                      ? cart.map((r) =>
                          r.key === edit ? { ...row, qty: r.qty } : r,
                        )
                      : [...cart, row],
                  );
                  setAdded(true);
                }}
              >
                {q.has("edit")
                  ? t("Сохранить комплект", "Toplumy sakla")
                  : t("В корзину", "Sebede goş")}
              </button>
            )}
            {added && (
              <a href={"/" + l + "/cart"}>
                {t("Открыть корзину", "Sebedi aç")} →
              </a>
            )}
            <a href={"/" + l + "/measure?model=" + v.id}>
              {t("Заказать замер", "Ölçeg sargamak")}
            </a>
            <a href={"/" + l + "/measure?custom=1&model=" + v.id}>
              {t("Нестандартный размер", "Aýratyn ölçeg")}
            </a>
            {d.settings.whatsapp && (
              <a
                href={
                  "https://wa.me/" +
                  d.settings.whatsapp +
                  "?text=" +
                  encodeURIComponent(
                    [
                      label(p.name, l),
                      v.id,
                      display(v, l),
                      ...chosen.map((c) => label(c.m.name, l) + " × " + c.qty),
                      (typeof location === "undefined" ? "" : location.origin) +
                        link,
                    ].join("\n"),
                  )
                }
              >
                WhatsApp ↗
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
type Quote = {
  lines: Line[];
  total: number;
  delivery: number;
  signature: string;
};
export function Lines({ lines, l }: { lines: Line[]; l: Lang }) {
  return (
    <div>
      {lines.map((line, i) => (
        <div className="receiptline" key={i}>
          <b>
            {line.rows[0]?.name[l]} · {line.sku} × {line.qty}
          </b>
          {line.rows.map((r) => (
            <div key={r.sku}>
              <span>
                {r.name[l]} {r.detail[l]} · {r.qty} {r.unit[l]}
              </span>
              <span>
                {r.included
                  ? l === "ru"
                    ? "Включено"
                    : "Topluma girýär"
                  : r.later
                    ? l === "ru"
                      ? "После замера"
                      : "Ölçegden soň"
                    : money(r.total, l)}
              </span>
            </div>
          ))}
          <strong>{money(line.total, l)}</strong>
        </div>
      ))}
    </div>
  );
}
function Cart({
  d,
  l,
  cart,
  setCart,
  online,
}: {
  d: Catalog;
  l: Lang;
  cart: Row[];
  setCart: (r: Row[]) => void;
  online: boolean;
}) {
  const t = (a: string, b: string) => (l === "ru" ? a : b),
    [salon, setSalon] = useState(d.salons[0]?.id ?? ""),
    [method, setMethod] = useState(d.settings.pickup ? "pickup" : "delivery"),
    [est, setEst] = useState<Quote | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [done, setDone] = useState<{
      id: number;
      total: number;
      lines: Line[];
    } | null>(null);
  const [token, setToken] = useState(""),
    [info, setInfo] = useState({
      name: "",
      phone: "",
      address: "",
      comment: "",
    });
  const items = cart.map(({ key, ...r }) => r),
    payload = { items, salon, method };
  const signature = JSON.stringify(payload);
  useEffect(() => {
    let current = true;
    setEst(null);
    setError("");
    if (items.length && salon && online)
      call<Quote>("quote", payload)
        .then((v) => {
          if (current) setEst(v);
        })
        .catch((e) => {
          if (current) setError(problem(e, l));
        });
    return () => {
      current = false;
    };
  }, [signature, online, l]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !est) return;
    setBusy(true);
    setError("");
    const fingerprint = JSON.stringify([signature, est.signature, info]);
    let key = token || crypto.randomUUID();
    try {
      const saved = JSON.parse(
        sessionStorage.getItem("berk-checkout") || "null",
      );
      key =
        saved?.fingerprint === fingerprint ? saved.key : crypto.randomUUID();
      sessionStorage.setItem(
        "berk-checkout",
        JSON.stringify({ fingerprint, key }),
      );
    } catch {}
    setToken(key);
    try {
      const order = await call("order", {
        ...payload,
        token: key,
        accepted: est.signature,
        client: { ...info, method },
      });
      setDone(order);
      setCart([]);
      sessionStorage.removeItem("berk-checkout");
    } catch (e) {
      setError(problem(e, l));
      if (e instanceof RequestError && e.message === "changed") {
        setError(
          problem(e, l) +
            " · " +
            money(est.total, l) +
            " → " +
            money(e.detail.total, l),
        );
        setEst(e.detail);
      } else if (
        e instanceof RequestError &&
        ["stock", "compatibility", "unavailable"].includes(e.message)
      )
        setEst(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="band narrow">
      <h1>
        {done
          ? t("Заказ принят", "Sargyt kabul edildi") + " № " + done.id
          : t("Корзина", "Sebet")}
      </h1>
      {done ? (
        <>
          <Lines lines={done.lines} l={l} />
          <div className="sum">
            {t("Итого", "Jemi")} <b>{money(done.total, l)}</b>
          </div>
        </>
      ) : !cart.length ? (
        <p>
          {t("В корзине пока пусто.", "Sebet häzir boş.")}{" "}
          <a href={"/" + l + "/catalog"}>
            {t("Смотреть каталог", "Katalogy gör")} →
          </a>
        </p>
      ) : (
        <>
          {cart.map((r) => {
            const v = d.variants.find((v) => v.id === r.sku),
              p = d.products.find((p) => p.id === v?.product);
            const qs = new URLSearchParams({ sku: r.sku, edit: r.key });
            r.addons.forEach((x) => qs.append("add", x));
            return (
              <article className="cartrow" key={r.key}>
                {v?.image && <img src={v.image} alt="" />}
                <div>
                  <b>{p?.name[l] ?? r.sku}</b>
                  <small>
                    {r.sku} · {v && display(v, l)}
                  </small>
                  <small>{r.addons.join(", ")}</small>
                  {p && (
                    <a href={"/" + l + "/door/" + p.id + "?" + qs}>
                      {t("Изменить комплект", "Toplumy üýtget")}
                    </a>
                  )}
                </div>
                <label>
                  {t("Кол-во", "Sany")}
                  <input
                    aria-label={t("Количество", "Mukdar")}
                    type="number"
                    min="1"
                    max="99"
                    value={r.qty}
                    onChange={(e) =>
                      setCart(
                        cart.map((x) =>
                          x.key === r.key
                            ? {
                                ...x,
                                qty: Math.max(
                                  1,
                                  Math.min(99, Number(e.target.value) || 1),
                                ),
                              }
                            : x,
                        ),
                      )
                    }
                  />
                </label>
                <button
                  aria-label={t("Удалить", "Aýyrmak")}
                  onClick={() => setCart(cart.filter((x) => x.key !== r.key))}
                >
                  <X size={18} />
                </button>
              </article>
            );
          })}
          <form className="stack" onSubmit={submit}>
            <h2>{t("Оформление", "Sargyt etmek")}</h2>
            <div className="twocol">
              <label>
                {t("Салон", "Salon")}
                <select
                  value={salon}
                  onChange={(e) => setSalon(e.target.value)}
                >
                  {d.salons.map((s) => (
                    <option value={s.id} key={s.id}>
                      {s.name[l]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Получение", "Almagyň usuly")}
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                >
                  {d.settings.pickup && (
                    <option value="pickup">
                      {t("Самовывоз", "Salondan almak")}
                    </option>
                  )}
                  {d.settings.delivery && (
                    <option value="delivery">
                      {t("Доставка", "Eltip bermek")}
                    </option>
                  )}
                </select>
              </label>
            </div>
            {(["name", "phone", "address", "comment"] as const)
              .filter((k) => k !== "address" || method === "delivery")
              .map((k) => (
                <label key={k}>
                  {
                    {
                      name: t("Имя", "Adyňyz"),
                      phone: t("Телефон", "Telefon"),
                      address: t("Адрес доставки", "Eltip bermeli salgy"),
                      comment: t("Комментарий", "Bellik"),
                    }[k]
                  }
                  <input
                    required={k !== "comment"}
                    type={k === "phone" ? "tel" : "text"}
                    value={info[k]}
                    onChange={(e) => setInfo({ ...info, [k]: e.target.value })}
                  />
                </label>
              ))}
            {est && (
              <>
                <Lines lines={est.lines} l={l} />
                {method === "delivery" && (
                  <p>
                    {t("Доставка", "Eltip bermek")} · {money(est.delivery, l)}
                  </p>
                )}
                <div className="sum">
                  {t("Оплата при получении", "Haryt alnanda töleg")}
                  <b>{money(est.total, l)}</b>
                </div>
              </>
            )}
            {online && !d.salons.length && (
              <p>
                {t(
                  "Приём заказов откроется после настройки салона.",
                  "Salon sazlanylandan soň sargyt kabul ediler.",
                )}
              </p>
            )}
            {!online && <p>{problem(new Error("unconfigured"), l)}</p>}
            {error && <p role="alert">{error}</p>}
            <button className="btn" disabled={!est || busy}>
              {t("Подтвердить заказ", "Sargydy tassykla")}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
function Measure({
  l,
  model,
  custom,
  online,
}: {
  l: Lang;
  model: string;
  custom: boolean;
  online: boolean;
}) {
  const t = (a: string, b: string) => (l === "ru" ? a : b),
    [done, setDone] = useState(0),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    try {
      const r = await call("measure", {
        ...data,
        model,
        comment:
          (custom ? t("Нестандартный размер. ", "Aýratyn ölçeg. ") : "") +
          data["comment"],
      });
      setDone(r.id);
    } catch (e) {
      setError(problem(e, l));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="band narrow">
      <Ruler />
      <h1>
        {custom
          ? t("Расчёт нестандартной двери", "Aýratyn ölçegli gapynyň bahasy")
          : t("Заказать замер", "Ölçeg sargamak")}
      </h1>
      {done ? (
        <p role="status">
          {t(
            "Заявка принята. Менеджер согласует время.",
            "Arza kabul edildi. Işgärimiz wagty ylalaşar.",
          )}{" "}
          № {done}
        </p>
      ) : (
        <form className="stack" onSubmit={send}>
          {model && <strong>{model}</strong>}
          {[
            ["name", t("Имя", "Adyňyz"), "text"],
            ["phone", t("Телефон", "Telefon"), "tel"],
            ["address", t("Адрес", "Salgy"), "text"],
            ["date", t("Удобная дата", "Amatly sene"), "date"],
            [
              "comment",
              t("Комментарий и размеры", "Bellik we ölçegler"),
              "text",
            ],
          ].map(([k, title, type]) => (
            <label key={k}>
              {title}
              <input
                name={k}
                type={type}
                required={["phone", "address", "date"].includes(k!)}
                min={
                  type === "date"
                    ? new Date().toISOString().slice(0, 10)
                    : undefined
                }
              />
            </label>
          ))}
          {error && <p role="alert">{error}</p>}
          {!online && <p>{problem(new Error("unconfigured"), l)}</p>}
          <button className="btn" disabled={busy || !online}>
            {t("Отправить заявку", "Arza iber")}
          </button>
        </form>
      )}
    </section>
  );
}
