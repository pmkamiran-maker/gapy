import { useState } from "react";
import { defaults, type Kind } from "./schema";
import { call, problem } from "./http";
const bi = { ru: "", tk: "" };
const gallery = { src: "", alt: bi, view: "front" },
  component = {
    sku: "",
    qty: 1,
    unit: { ru: "шт.", tk: "sany" },
    included: false,
    variants: [],
  },
  menuItem = { name: bi, path: "catalog" },
  opening = { label: "", width: 800, height: 2000, depth: 100 };
export const template: Record<Kind, Record<string, any>> = {
  product: {
    name: bi,
    category: "interior",
    collection: "",
    description: bi,
    material: bi,
    glazing: bi,
    terms: bi,
    unit: "leaf",
    state: "draft",
    featured: false,
    demo: false,
    gallery: [],
    components: [],
    note: "",
    external: "",
  },
  variant: {
    product: "",
    color: bi,
    finish: bi,
    width: 800,
    height: 2000,
    opening: bi,
    configuration: bi,
    image: "",
    price: null,
    cost: null,
    promo: null,
    start: null,
    end: null,
    availability: "stock",
    included: [],
    external: "",
  },
  category: {
    name: bi,
    filters: [
      "color",
      "material",
      "width",
      "height",
      "glazing",
      "opening",
      "finish",
    ],
    external: "",
  },
  collection: { name: bi, external: "" },
  salon: {
    name: bi,
    address: bi,
    hours: bi,
    phone: "",
    active: true,
    external: "",
  },
  settings: defaults,
  page: { name: bi, body: bi },
  project: { name: bi, description: bi, image: "", product: "" },
};
export const titles: Record<string, string> = {
  variants: "Совместимые варианты двери (пусто — все)",
  showHero: "Показывать главный баннер",
  categoryTitle: "Заголовок категорий",
  featuredTitle: "Заголовок избранных моделей",
  projectTitle: "Заголовок проектов",
  salonTitle: "Заголовок салонов",
  measureTitle: "Заголовок блока замеров",
  measureText: "Текст блока замеров",
  id: "Код",
  name: "Название",
  category: "Категория",
  collection: "Коллекция",
  description: "Описание",
  material: "Материал",
  glazing: "Остекление",
  terms: "Условия заказа",
  unit: "Единица продажи",
  state: "Публикация",
  featured: "Показывать в выборе салона",
  demo: "Демонстрационный товар",
  gallery: "Галерея",
  components: "Совместимые комплектующие",
  note: "Внутренняя заметка",
  external: "Внешний идентификатор 1С",
  product: "Модель",
  color: "Цвет",
  finish: "Покрытие",
  width: "Ширина, мм",
  height: "Высота, мм",
  depth: "Глубина, мм",
  opening: "Открывание",
  configuration: "Исполнение",
  image: "Изображение",
  price: "Розничная цена, TMT",
  cost: "Закупочная цена, TMT",
  promo: "Акционная цена, TMT",
  start: "Начало акции",
  end: "Конец акции",
  availability: "Доступность",
  included: "Входит в заводской комплект",
  filters: "Фильтры",
  address: "Адрес",
  hours: "График",
  phone: "Телефон",
  active: "Открыт для заказов",
  headline: "Заголовок",
  intro: "Текст баннера",
  hero: "Фото баннера",
  whatsapp: "WhatsApp с кодом страны",
  pickup: "Самовывоз",
  delivery: "Доставка",
  installation: "Монтаж",
  cash: "Оплата при получении",
  deliveryFee: "Доставка, TMT",
  blocks: "Разделы главной",
  menu: "Пункты меню",
  body: "Текст страницы",
  alt: "Описание изображения",
  src: "Файл изображения",
  view: "Вид",
  sku: "Артикул",
  qty: "Количество",
  path: "Страница",
  label: "Проём",
  openings: "Фактические размеры",
};
const values: Record<string, string> = {
  draft: "Черновик",
  published: "Опубликован",
  archived: "Архив",
  leaf: "Полотно",
  set: "Комплект",
  piece: "Штука",
  service: "Услуга",
  stock: "Со склада",
  order: "Под заказ",
  measure: "После замера",
  interior: "Интерьер",
  front: "Спереди",
  detail: "Деталь",
  outside: "Снаружи",
  inside: "Изнутри",
  categories: "Категории",
  featured: "Выбор салона",
  projects: "Проекты",
  salons: "Салоны",
};
const enums: Record<string, string[]> = {
  state: ["draft", "published", "archived"],
  unit: ["leaf", "set", "piece", "service"],
  view: ["interior", "front", "detail", "outside", "inside"],
  availability: ["stock", "order", "measure"],
};
const arrays: Record<string, any> = {
  gallery,
  components: component,
  menu: menuItem,
  openings: opening,
};
export type Choices = Record<string, { id: string; name?: { ru: string } }[]>;
export async function sendImage(file: File, id?: string) {
  const r = await fetch("/api/store/upload" + (id ? "?id=" + id : ""), {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: file,
  });
  const b = await r.json();
  if (!r.ok) throw Error(b.error);
  return b.src as string;
}
type FieldProps = {
  k: string;
  v: any;
  set: (v: any) => void;
  choices?: Choices;
};
export function Field({ k, v, set, choices = {} }: FieldProps) {
  const [err, setErr] = useState(""),
    title = titles[k] ?? k;
  if (v && typeof v === "object" && !Array.isArray(v) && "tk" in v)
    return (
      <fieldset className="translations">
        <legend>
          {title}
          {(!v.ru || !v.tk) && <small> · перевод не заполнен</small>}
        </legend>
        {(["tk", "ru"] as const).map((l) => (
          <label key={l}>
            {l === "tk" ? "Türkmençe" : "Русский"}
            {["description", "terms", "body", "intro"].includes(k) ? (
              <textarea
                value={v[l]}
                onChange={(e) => set({ ...v, [l]: e.target.value })}
              />
            ) : (
              <input
                value={v[l]}
                onChange={(e) => set({ ...v, [l]: e.target.value })}
              />
            )}
          </label>
        ))}
      </fieldset>
    );
  if (typeof v === "boolean")
    return (
      <label className="check">
        <input
          type="checkbox"
          checked={v}
          onChange={(e) => set(e.target.checked)}
        />
        {title}
      </label>
    );
  if (Array.isArray(v)) {
    const mult =
      k === "blocks"
        ? ["categories", "featured", "projects", "measure", "salons"]
        : k === "filters"
          ? [
              "color",
              "material",
              "width",
              "height",
              "glazing",
              "opening",
              "finish",
            ]
          : null;
    if (mult)
      return (
        <fieldset>
          <legend>{title}</legend>
          {mult.map((n) => (
            <label className="check" key={n}>
              <input
                type="checkbox"
                checked={v.includes(n)}
                onChange={(e) =>
                  set(e.target.checked ? [...v, n] : v.filter((x) => x !== n))
                }
              />
              {values[n] ?? titles[n] ?? n}
            </label>
          ))}
        </fieldset>
      );
    if (k === "included" || k === "variants")
      return (
        <label>
          {title} · артикулы через запятую
          <input
            defaultValue={v.join(", ")}
            onBlur={(e) =>
              set(
                e.target.value
                  .split(",")
                  .map((x) => x.trim())
                  .filter(Boolean),
              )
            }
          />
        </label>
      );
    return (
      <fieldset>
        <legend>{title}</legend>
        {v.map((row, i) => (
          <div className="subrow" key={i}>
            {Object.entries(row).map(([f, x]) => (
              <Field
                choices={choices}
                key={f}
                k={f}
                v={x}
                set={(n) =>
                  set(v.map((r, j) => (j === i ? { ...r, [f]: n } : r)))
                }
              />
            ))}
            <div className="commands">
              <button
                type="button"
                disabled={i === 0}
                onClick={() => {
                  const a = [...v];
                  [a[i - 1], a[i]] = [a[i], a[i - 1]];
                  set(a);
                }}
              >
                Выше
              </button>
              <button
                type="button"
                onClick={() => set(v.filter((_, j) => j !== i))}
              >
                Убрать строку
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => set([...v, structuredClone(arrays[k])])}
        >
          Добавить строку
        </button>
      </fieldset>
    );
  }
  if (["src", "image", "hero"].includes(k))
    return (
      <fieldset>
        <legend>{title}</legend>
        {v && <img className="mini" src={v} alt="Текущее изображение" />}
        <input
          aria-label="Путь изображения"
          value={v ?? ""}
          onChange={(e) => set(e.target.value)}
          placeholder="/media/…"
        />
        <label>
          Загрузить изображение
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                set(await sendImage(f));
                setErr("");
              } catch (e) {
                setErr(problem(e));
              }
            }}
          />
        </label>
        {err && <p role="alert">{err}</p>}
      </fieldset>
    );
  if (["start", "end"].includes(k)) {
    const local = v
      ? new Date(Date.parse(v) - new Date(v).getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16)
      : "";
    return (
      <label>
        {title}
        <input
          type="datetime-local"
          value={local}
          onChange={(e) =>
            set(e.target.value ? new Date(e.target.value).toISOString() : null)
          }
        />
      </label>
    );
  }
  const price = ["price", "cost", "promo", "deliveryFee"].includes(k);
  if (price || typeof v === "number")
    return (
      <label>
        {title}
        <input
          type="number"
          min="0"
          step={price ? ".01" : "1"}
          value={v === null ? "" : price ? v / 100 : v}
          onChange={(e) =>
            set(
              e.target.value === "" && price && k !== "deliveryFee"
                ? null
                : Math.round(Number(e.target.value) * (price ? 100 : 1)),
            )
          }
        />
      </label>
    );
  const choiceKey = k === "sku" ? "variant" : k;
  if (enums[k] || choices[choiceKey])
    return (
      <label>
        {title}
        <select
          aria-label={title}
          value={v}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">—</option>
          {enums[k]
            ? enums[k].map((n) => (
                <option value={n} key={n}>
                  {values[n] ?? n}
                </option>
              ))
            : choices[choiceKey]!.map((x) => (
                <option value={x.id} key={x.id}>
                  {x.name?.ru || x.id} · {x.id}
                </option>
              ))}
        </select>
      </label>
    );
  return (
    <label>
      {title}
      <input value={v ?? ""} onChange={(e) => set(e.target.value)} />
    </label>
  );
}
export function Editor({
  kind,
  row,
  owner,
  choices,
  saved,
  cancel,
}: {
  kind: Kind;
  row: any;
  owner: boolean;
  choices: Choices;
  saved: () => void;
  cancel: () => void;
}) {
  const [id, setId] = useState(row?.id ?? (kind === "settings" ? "store" : "")),
    [doc, setDoc] = useState<Record<string, any>>(() => ({
      ...structuredClone(template[kind]),
      ...row,
    })),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await call("save", { kind, id, doc });
          saved();
        } catch (e) {
          setError(problem(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>{row ? "Редактировать" : "Новая запись"}</h2>
      <label>
        {kind === "variant" ? "Артикул варианта" : "Код / адрес страницы"}
        <input
          required
          pattern="[A-Za-z0-9][A-Za-z0-9._\-]{0,95}"
          disabled={!!row || kind === "settings"}
          value={id}
          onChange={(e) => setId(e.target.value)}
        />
      </label>
      {Object.entries(doc)
        .filter(([k]) => k !== "id" && (owner || !["note", "cost"].includes(k)))
        .map(([k, v]) => (
          <Field
            choices={choices}
            k={k}
            key={k}
            v={v}
            set={(n) => setDoc({ ...doc, [k]: n })}
          />
        ))}
      {error && <p role="alert">{error}</p>}
      <div className="commands">
        <button className="primary" disabled={busy}>
          Сохранить
        </button>
        <button type="button" onClick={cancel}>
          Закрыть
        </button>
      </div>
    </form>
  );
}
