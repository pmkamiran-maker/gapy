import { useState, useEffect, type FormEvent } from "react";
import { call, problem, RequestError } from "./http";
import { type Kind, kinds, money, type Catalog } from "./schema";
import { Editor, Field, sendImage, type Choices } from "./Editor";
import { Lines } from "./Store";
import "./office.css";
type Actor = { email: string; role: string };
const sections: Record<string, [string, string[]]> = {
  dashboard: ["Обзор", []],
  product: ["Модели", ["content"]],
  variant: ["Варианты и цены", ["content"]],
  prices: ["Массовые цены", []],
  category: ["Категории", ["content"]],
  collection: ["Коллекции", ["content"]],
  salon: ["Салоны", ["content", "warehouse"]],
  stock: ["Остатки", ["warehouse", "sales"]],
  orders: ["Заказы", ["sales"]],
  legacy: ["Прежние заявки", ["sales"]],
  measures: ["Замеры", ["sales"]],
  settings: ["Главная и настройки", ["content"]],
  project: ["Проекты", ["content"]],
  page: ["Страницы", ["content"]],
  media: ["Медиа", ["content"]],
  import: ["Импорт CSV", []],
  staff: ["Сотрудники", []],
  audit: ["Журнал", []],
};
const roles: Record<string, string> = {
  owner: "Владелец",
  content: "Контент-менеджер",
  sales: "Менеджер продаж",
  warehouse: "Кладовщик",
  disabled: "Отключён",
};
const states: Record<string, string> = {
  contacted: "Обработано",
  new: "Новый",
  confirmed: "Подтверждён",
  ready: "Готов к выдаче",
  delivered: "Доставлен",
  cancelled: "Отменён",
  scheduled: "Назначен",
  done: "Завершён",
  published: "Опубликован",
  draft: "Черновик",
  archived: "В архиве",
};
const date = (v: string) =>
  v ? new Date(v).toLocaleString("ru-RU", { timeZone: "Asia/Ashgabat" }) : "—";
const form = (e: FormEvent<HTMLFormElement>) =>
  Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
type Run = (fn: () => Promise<unknown>, message?: string) => Promise<void>;
function csvDownload(rows: any[], name: string) {
  const fields =
    name === "orders"
      ? [
          "id",
          "created",
          "status",
          "salon",
          "assigned",
          "name",
          "phone",
          "address",
          "total_TMT",
          "lines",
        ]
      : ["sku", "salon", "physical", "reserved", "available"];
  const esc = (v: unknown) => {
    let s = String(v ?? "");
    if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const text = [
    fields.join(","),
    ...rows.map((r) =>
      fields
        .map((f) =>
          esc(
            f === "total_TMT"
              ? Number(r.total) / 100
              : f === "lines"
                ? JSON.stringify(r.lines)
                : (r[f] ?? r.client?.[f]),
          ),
        )
        .join(","),
    ),
  ].join("\r\n");
  const u = URL.createObjectURL(
    new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = u;
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 5000);
}
export function Office() {
  const [a, setA] = useState<Actor | null | undefined>(),
    [error, setError] = useState("");
  async function session() {
    try {
      setA(await call("me"));
      setError("");
    } catch (e) {
      setA(null);
      if (!(e instanceof RequestError && e.status === 401))
        setError(problem(e));
    }
  }
  useEffect(() => {
    void session();
  }, []);
  if (a === undefined) return <main className="office sign">Загрузка…</main>;
  if (!a)
    return (
      <main className="office sign">
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const info = form(e);
            try {
              await call("login", info);
              await session();
            } catch (e) {
              setError(problem(e));
            }
          }}
        >
          <a className="wordmark" href="/tk">
            <i />
            BERK GAPY
          </a>
          <h1>Вход для сотрудников</h1>
          <label>
            Электронная почта
            <input type="email" name="email" required autoComplete="username" />
          </label>
          <label>
            Пароль
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary">Войти</button>
        </form>
      </main>
    );
  return (
    <Workspace
      a={a}
      logout={async () => {
        await call("logout", {});
        setA(null);
      }}
    />
  );
}
function Workspace({ a, logout }: { a: Actor; logout: () => Promise<void> }) {
  const query = new URLSearchParams(
      typeof window === "undefined" ? "" : location.search,
    ),
    section = query.get("section") ?? "dashboard";
  const [rows, setRows] = useState<any[]>([]),
    [choices, setChoices] = useState<Choices>({}),
    [detail, setDetail] = useState<any>(null),
    [editing, setEditing] = useState(false),
    [info, setInfo] = useState(""),
    [err, setErr] = useState(""),
    [version, reload] = useState(0),
    [days, setDays] = useState(30),
    [stats, setStats] = useState<Record<string, number>>({}),
    [preview, setPreview] = useState<any>(null),
    [busy, setBusy] = useState(false);
  const [search, setSearch] = useState(""),
    [status, setStatus] = useState(query.get("status") ?? ""),
    [salon, setSalon] = useState(""),
    [responsible, setResponsible] = useState(""),
    [from, setFrom] = useState(query.get("from") ?? ""),
    [to, setTo] = useState(""),
    [page, setPage] = useState(1),
    [calendar, setCalendar] = useState(false);
  const link = (s: string, extra = "") => "/admin?section=" + s + extra;
  const allowed = (k: string) =>
    a.role === "owner" ||
    k === "dashboard" ||
    sections[k]?.[1].includes(a.role);
  useEffect(() => {
    let active = true;
    setErr("");
    const show = (e: unknown) => active && setErr(problem(e));
    if (section === "dashboard")
      call("dashboard?days=" + days)
        .then((x) => active && setStats(x))
        .catch(show);
    else if (!["import", "prices"].includes(section))
      call<any[]>("list/" + section)
        .then((x) => {
          if (active) setRows(x);
        })
        .catch(show);
    if (
      ["product", "variant", "project", "prices", "stock"].includes(section)
    ) {
      const refs =
        section === "stock" && a.role !== "owner"
          ? call<Catalog>("catalog").then((d) => ({
              salon: d.salons,
              variant: d.variants,
            }))
          : Promise.all(
              ["category", "collection", "product", "variant", "salon"].map(
                async (k) => [k, await call("list/" + k)] as const,
              ),
            ).then(Object.fromEntries);
      refs.then((v) => active && setChoices(v)).catch(show);
    }
    return () => {
      active = false;
    };
  }, [section, version, days, a.role]);
  const run: Run = async (fn, msg = "Сохранено") => {
    if (busy) return;
    setBusy(true);
    setErr("");
    setInfo("");
    try {
      await fn();
      setInfo(msg);
      reload((v) => v + 1);
    } catch (e) {
      setErr(problem(e));
    } finally {
      setBusy(false);
    }
  };
  const sorted = rows.filter((r) => {
    const txt = JSON.stringify(r).toLowerCase(),
      day = r.created
        ? new Date(new Date(r.created).getTime() + 18000000)
            .toISOString()
            .slice(0, 10)
        : "";
    return (
      (!search || txt.includes(search.toLowerCase())) &&
      (!status || status === (r.status ?? r.state)) &&
      (!salon || salon === r.salon) &&
      (!responsible || r.assigned === responsible) &&
      (!from || day >= from) &&
      (!to || day <= to) &&
      (!query.has("low") || r.available <= 2)
    );
  });
  const currentPage = Math.min(
      page,
      Math.max(1, Math.ceil(sorted.length / 15)),
    ),
    slice = sorted.slice((currentPage - 1) * 15, currentPage * 15);
  const editable = kinds.includes(section as Kind),
    close = () => {
      setEditing(false);
      setDetail(null);
      setPreview(null);
    };
  const title = (r: any) =>
    r.item?.name ??
    r.name?.ru ??
    r.sku ??
    r.email ??
    (r.client ? r.client.name || r.client.phone : (r.subject ?? r.id));
  const saved = () => {
    close();
    setInfo("Изменения сохранены");
    reload((v) => v + 1);
  };
  const choicesStatus = Array.from(
    new Set(rows.map((r) => r.status ?? r.state).filter(Boolean)),
  ) as string[];
  return (
    <div className="office">
      <header>
        <a href="/tk" className="wordmark">
          <i />
          BERK GAPY
        </a>
        <span>
          {roles[a.role]} · {a.email}
        </span>
        <button onClick={() => run(logout, "")}>Выйти</button>
      </header>
      <div className="workspace">
        <aside>
          {Object.entries(sections)
            .filter(([k]) => allowed(k))
            .map(([k, [name]]) => (
              <a
                key={k}
                className={section === k ? "active" : ""}
                href={link(k)}
              >
                {name}
              </a>
            ))}
        </aside>
        <main>
          <h1>{sections[section]?.[0] ?? "Страница не найдена"}</h1>
          {err && <p role="alert">{err}</p>}
          {info && <p role="status">{info}</p>}
          {section === "dashboard" ? (
            <>
              <label>
                Период продаж
                <select value={days} onChange={(e) => setDays(+e.target.value)}>
                  {[7, 30, 90, 365].map((x) => (
                    <option key={x} value={x}>
                      {x} дней
                    </option>
                  ))}
                </select>
              </label>
              <div className="stats">
                {Object.entries(stats).map(([k, n]) => (
                  <a
                    key={k}
                    href={
                      k === "orders"
                        ? link("orders", "&status=new")
                        : k === "measures"
                          ? link("measures", "&status=new")
                          : k === "low"
                            ? link("stock", "&low=1")
                            : link(
                                "orders",
                                "&status=delivered&from=" +
                                  new Date(Date.now() - days * 86400000)
                                    .toISOString()
                                    .slice(0, 10),
                              )
                    }
                  >
                    <strong>{k === "revenue" ? money(Number(n)) : n}</strong>
                    {
                      {
                        orders: "Новые заказы",
                        measures: "Новые замеры",
                        low: "Мало на складе",
                        revenue: "Продажи за период",
                      }[k]
                    }
                  </a>
                ))}
              </div>
              {a.role === "content" && (
                <a href={link("product")}>Открыть каталог →</a>
              )}
            </>
          ) : section === "import" || section === "prices" ? (
            <Batch
              section={section}
              variants={choices["variant"] ?? []}
              run={run}
            />
          ) : (
            <>
              {editable && editing ? (
                <Editor
                  key={section + (detail?.id ?? "new")}
                  kind={section as Kind}
                  row={detail}
                  owner={a.role === "owner"}
                  choices={choices}
                  saved={saved}
                  cancel={close}
                />
              ) : detail && (section === "orders" || section === "measures") ? (
                <Case
                  key={detail.id}
                  kind={section}
                  data={rows.find((r) => r.id === detail.id) ?? detail}
                  run={run}
                  close={close}
                />
              ) : (
                <>
                  <div className="commands">
                    {editable && (
                      <button
                        onClick={() => {
                          setDetail(section === "settings" ? rows[0] : null);
                          setEditing(true);
                        }}
                      >
                        {section === "settings"
                          ? "Изменить настройки"
                          : "Создать запись"}
                      </button>
                    )}
                    {["orders", "stock"].includes(section) && (
                      <button onClick={() => csvDownload(sorted, section)}>
                        Экспорт CSV
                      </button>
                    )}
                    {section === "measures" && (
                      <button onClick={() => setCalendar(!calendar)}>
                        {calendar ? "Список" : "Календарь"}
                      </button>
                    )}
                  </div>
                  {section === "stock" &&
                    ["owner", "warehouse"].includes(a.role) && (
                      <details>
                        <summary>Скорректировать остаток</summary>
                        <form
                          className="fields"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const b = form(e);
                            void run(() =>
                              call("stock", {
                                ...b,
                                physical: Number(b["physical"]),
                              }),
                            );
                          }}
                        >
                          {["sku", "salon"].map((k) => (
                            <label key={k}>
                              {k === "sku" ? "Артикул" : "Салон"}
                              <input
                                aria-label={k === "sku" ? "Артикул" : "Салон"}
                                required
                                name={k}
                                list={"opt-" + k}
                              />
                              <datalist id={"opt-" + k}>
                                {choices[
                                  k === "sku" ? "variant" : "salon"
                                ]?.map((x) => (
                                  <option key={x.id}>{x.id}</option>
                                ))}
                              </datalist>
                            </label>
                          ))}
                          <label>
                            Физический остаток
                            <input
                              name="physical"
                              type="number"
                              min="0"
                              required
                            />
                          </label>
                          <label>
                            Причина
                            <input name="reason" required minLength={2} />
                          </label>
                          <button>Записать корректировку</button>
                        </form>
                      </details>
                    )}
                  {section === "staff" && (
                    <details>
                      <summary>Создать сотрудника</summary>
                      <form
                        className="fields"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const b = form(e);
                          const f = e.currentTarget;
                          void run(async () => {
                            await call("new-staff", b);
                            f.reset();
                          });
                        }}
                      >
                        {[
                          ["name", "Имя", "text"],
                          ["email", "Почта", "email"],
                          [
                            "password",
                            "Первый пароль (12+ символов)",
                            "password",
                          ],
                        ].map(([k, n, t]) => (
                          <label key={k}>
                            {n}
                            <input
                              required
                              type={t}
                              name={k}
                              minLength={k === "password" ? 12 : 1}
                            />
                          </label>
                        ))}
                        <label>
                          Роль
                          <select name="role">
                            {Object.keys(roles)
                              .filter((r) => r !== "disabled")
                              .map((r) => (
                                <option key={r} value={r}>
                                  {roles[r]}
                                </option>
                              ))}
                          </select>
                        </label>
                        <button>Создать сотрудника</button>
                      </form>
                    </details>
                  )}
                  {section === "media" && (
                    <label>
                      Загрузить фотографию
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void run(() => sendImage(f));
                        }}
                      />
                    </label>
                  )}
                  <div className="filtersbar">
                    <label>
                      Поиск
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => {
                          setSearch(e.target.value);
                          setPage(1);
                        }}
                        placeholder="Номер, артикул, имя…"
                      />
                    </label>
                    {choicesStatus.length > 0 && (
                      <label>
                        Статус
                        <select
                          value={status}
                          onChange={(e) => {
                            setStatus(e.target.value);
                            setPage(1);
                          }}
                        >
                          <option value="">Все</option>
                          {choicesStatus.map((s) => (
                            <option value={s} key={s}>
                              {states[s] ?? s}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {section === "orders" && (
                      <>
                        {(
                          [
                            ["Салон", salon, setSalon, "salon"],
                            [
                              "Ответственный",
                              responsible,
                              setResponsible,
                              "assigned",
                            ],
                          ] as const
                        ).map(([n, v, set, k]) => (
                          <label key={k}>
                            {n}
                            <select
                              value={v}
                              onChange={(e) => set(e.target.value)}
                            >
                              <option value="">Все</option>
                              {[
                                ...new Set(
                                  rows
                                    .map((r) => String(r[k] ?? ""))
                                    .filter(Boolean),
                                ),
                              ].map((s) => (
                                <option key={s}>{s}</option>
                              ))}
                            </select>
                          </label>
                        ))}
                        <label>
                          С даты
                          <input
                            type="date"
                            value={from}
                            onChange={(e) => setFrom(e.target.value)}
                          />
                        </label>
                        <label>
                          По дату
                          <input
                            type="date"
                            value={to}
                            onChange={(e) => setTo(e.target.value)}
                          />
                        </label>
                      </>
                    )}
                  </div>
                  {calendar && section === "measures" ? (
                    <Calendar rows={sorted} choose={setDetail} />
                  ) : (
                    <div className="overflow">
                      <table>
                        <thead>
                          <tr>
                            {(section === "stock"
                              ? [
                                  "Артикул",
                                  "Салон",
                                  "Физический",
                                  "Резерв",
                                  "Доступный",
                                  "",
                                ]
                              : section === "audit"
                                ? [
                                    "Дата",
                                    "Сотрудник",
                                    "Изменение",
                                    "Подробности",
                                  ]
                                : ["Запись", "Сведения", "Действия"]
                            ).map((x, i) => (
                              <th key={i}>{x}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {slice.map((r, i) => (
                            <tr key={String(r.id ?? r.sku ?? r.email) + i}>
                              {section === "stock" ? (
                                <>
                                  <td>{r.sku}</td>
                                  <td>{r.salon}</td>
                                  <td>{r.physical}</td>
                                  <td>{r.reserved}</td>
                                  <td>{r.available}</td>
                                  <td>
                                    {a.role !== "sales" && (
                                      <button
                                        onClick={() =>
                                          run(
                                            async () =>
                                              setPreview(
                                                await call(
                                                  "history?kind=stock&id=" +
                                                    r.sku,
                                                ),
                                              ),
                                            "История корректировок",
                                          )
                                        }
                                      >
                                        История
                                      </button>
                                    )}
                                  </td>
                                </>
                              ) : section === "audit" ? (
                                <>
                                  <td>{date(r.at)}</td>
                                  <td>{r.actor}</td>
                                  <td>
                                    {r.kind} · {r.subject}
                                  </td>
                                  <td>{JSON.stringify(r.detail)}</td>
                                </>
                              ) : (
                                <>
                                  <td>
                                    <b>{title(r)}</b>
                                    <small>{r.id}</small>
                                  </td>
                                  <td>
                                    {r.status
                                      ? states[r.status] +
                                        " · " +
                                        date(r.created)
                                      : r.state
                                        ? states[r.state]
                                        : r.role
                                          ? roles[r.role]
                                          : section === "variant"
                                            ? r.price === null
                                              ? "Цена не задана"
                                              : money(r.price)
                                            : ""}
                                    {r.name && (!r.name.tk || !r.name.ru) && (
                                      <small>Нет перевода</small>
                                    )}
                                    {r.client && (
                                      <small>{r.client.phone}</small>
                                    )}
                                    {section === "legacy" && (
                                      <small>
                                        {r.phone} · {r.position_id}
                                      </small>
                                    )}
                                    {section === "orders" && (
                                      <b>{money(Number(r.total))}</b>
                                    )}
                                  </td>
                                  <td>
                                    <div className="commands">
                                      {editable && (
                                        <button
                                          onClick={() => {
                                            setDetail(r);
                                            setEditing(true);
                                          }}
                                        >
                                          Изменить
                                        </button>
                                      )}
                                      {section === "product" && (
                                        <>
                                          <button
                                            onClick={() =>
                                              run(
                                                () =>
                                                  call("duplicate", {
                                                    id: r.id,
                                                  }),
                                                "Создана копия в черновиках",
                                              )
                                            }
                                          >
                                            Копия
                                          </button>
                                          <button
                                            onClick={() =>
                                              run(async () => {
                                                const d: Catalog = await call(
                                                  "preview?id=" + r.id,
                                                );
                                                setPreview({
                                                  product: d.products.find(
                                                    (p) => p.id === r.id,
                                                  ),
                                                  variants: d.variants.filter(
                                                    (v) => v.product === r.id,
                                                  ),
                                                });
                                              }, "Предпросмотр")
                                            }
                                          >
                                            Просмотр
                                          </button>
                                        </>
                                      )}
                                      {["orders", "measures"].includes(
                                        section,
                                      ) && (
                                        <button onClick={() => setDetail(r)}>
                                          Открыть
                                        </button>
                                      )}
                                      {section === "legacy" && (
                                        <>
                                          <details>
                                            <summary>Состав запроса</summary>
                                            <pre>
                                              {JSON.stringify(r.item, null, 2)}
                                            </pre>
                                          </details>
                                          {r.status === "new" && (
                                            <button
                                              onClick={() =>
                                                run(() =>
                                                  call("legacy-status", {
                                                    id: r.id,
                                                  }),
                                                )
                                              }
                                            >
                                              Обработано
                                            </button>
                                          )}
                                        </>
                                      )}
                                      {section === "staff" && (
                                        <select
                                          aria-label="Изменить роль"
                                          value={r.role}
                                          onChange={(e) =>
                                            run(() =>
                                              call("role", {
                                                email: r.email,
                                                role: e.target.value,
                                              }),
                                            )
                                          }
                                        >
                                          {Object.entries(roles).map(
                                            ([v, n]) => (
                                              <option key={v} value={v}>
                                                {n}
                                              </option>
                                            ),
                                          )}
                                        </select>
                                      )}
                                      {section === "media" && (
                                        <MediaRow row={r} run={run} />
                                      )}
                                    </div>
                                  </td>
                                </>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {!sorted.length && <p>Записей нет.</p>}
                  <div className="commands">
                    <button
                      disabled={currentPage === 1}
                      onClick={() => setPage(currentPage - 1)}
                    >
                      Назад
                    </button>
                    <span>
                      {currentPage} /{" "}
                      {Math.max(1, Math.ceil(sorted.length / 15))} · записей{" "}
                      {sorted.length}
                    </span>
                    <button
                      disabled={currentPage * 15 >= sorted.length}
                      onClick={() => setPage(currentPage + 1)}
                    >
                      Далее
                    </button>
                  </div>
                  {preview && (
                    <section>
                      <button onClick={() => setPreview(null)}>
                        Закрыть просмотр
                      </button>
                      {preview.product ? (
                        <>
                          <h2>{preview.product.name.ru}</h2>
                          <p>{preview.product.description.ru}</p>
                          {preview.product.gallery.map((g: any) => (
                            <img
                              className="mini"
                              key={g.src}
                              src={g.src}
                              alt={g.alt.ru}
                            />
                          ))}
                          {preview.variants.map((v: any) => (
                            <p key={v.id}>
                              {v.id} ·{" "}
                              {v.current === null
                                ? "По запросу"
                                : money(v.current)}
                            </p>
                          ))}
                        </>
                      ) : (
                        <History items={preview} />
                      )}
                    </section>
                  )}
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
function MediaRow({ row, run }: { row: any; run: Run }) {
  const [refs, setRefs] = useState<any[] | null>(null),
    [alt, setAlt] = useState(row.alt);
  return (
    <div>
      <img className="mini" src={"/media/" + row.id} alt={row.alt.ru} />
      <Field k="alt" v={alt} set={setAlt} />
      <button
        onClick={() =>
          run(() => call("media", { id: row.id, action: "alt", alt }))
        }
      >
        Сохранить описание
      </button>
      <label>
        Заменить фото
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void run(() => sendImage(f, row.id));
          }}
        />
      </label>
      <button
        onClick={() =>
          run(
            async () =>
              setRefs(
                (await call("media", { action: "where", id: row.id }))
                  .references,
              ),
            "Использование проверено",
          )
        }
      >
        Где используется
      </button>
      {refs && (
        <p>
          {refs.length ? (
            refs.map((r) => r.kind + " / " + r.id).join(", ")
          ) : (
            <button
              onClick={() =>
                run(
                  () => call("media", { action: "delete", id: row.id }),
                  "Удалено",
                )
              }
            >
              Удалить неиспользуемое фото
            </button>
          )}
        </p>
      )}
    </div>
  );
}
function History({ items }: { items: any[] }) {
  return (
    <ul>
      {items.map((h, i) => (
        <li key={i}>
          {date(h.at)} · {h.actor} ·{" "}
          {Object.entries(h.detail)
            .map(([k, v]) => states[String(v)] ?? String(v))
            .join(" · ")}
        </li>
      ))}
    </ul>
  );
}
function Calendar({ rows, choose }: { rows: any[]; choose: (r: any) => void }) {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7)),
    [year, m] = month.split("-").map(Number);
  const first = new Date(year!, m! - 1, 1),
    days = new Date(year!, m!, 0).getDate();
  return (
    <>
      <label>
        Месяц
        <input
          type="month"
          value={month}
          onChange={(e) => e.target.value && setMonth(e.target.value)}
        />
      </label>
      <div className="calendar">
        {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((n) => (
          <b key={n}>{n}</b>
        ))}
        {Array.from({ length: (first.getDay() + 6) % 7 }, (_, i) => (
          <i key={"e" + i} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const day = month + "-" + String(i + 1).padStart(2, "0");
          return (
            <div key={day}>
              <b>{i + 1}</b>
              {rows
                .filter(
                  (r) =>
                    (r.appointment
                      ? new Date(Date.parse(r.appointment) + 5 * 3600000)
                          .toISOString()
                          .slice(0, 10)
                      : r.client.date) === day,
                )
                .map((r) => (
                  <button key={r.id} onClick={() => choose(r)}>
                    №{r.id} {r.assigned}
                  </button>
                ))}
            </div>
          );
        })}
      </div>
    </>
  );
}
function Case({
  kind,
  data: r,
  run,
  close,
}: {
  kind: string;
  data: any;
  run: Run;
  close: () => void;
}) {
  const order = kind === "orders",
    [history, setHistory] = useState<any[]>([]),
    [assignees, setAssignees] = useState<string[]>([]),
    [openings, setOpenings] = useState(r.openings ?? []),
    [linked, setLinked] = useState(false);
  useEffect(() => {
    void call<string[]>("assignees")
      .then(setAssignees)
      .catch(() => {});
    void call("history?kind=" + (order ? "order" : "measure") + "&id=" + r.id)
      .then(setHistory)
      .catch(() => {});
  }, [r, order]);
  const options = order
    ? (
        {
          new: ["new", "confirmed", "cancelled"],
          confirmed: ["confirmed", "ready", "cancelled"],
          ready: ["ready", "delivered", "cancelled"],
          delivered: ["delivered"],
          cancelled: ["cancelled"],
        } as Record<string, string[]>
      )[r.status]!
    : ["new", "scheduled", "done", "cancelled"];
  return (
    <section className="case">
      <div className="commands noprint">
        <button onClick={close}>← К списку</button>
        {order && <button onClick={() => window.print()}>Печать заказа</button>}
      </div>
      <h2>
        {order ? "Заказ" : "Замер"} № {r.id}
      </h2>
      <p>
        {date(r.created)} · {states[r.status]} · {r.client.name} ·{" "}
        {r.client.phone}
      </p>
      <p>
        {r.client.method === "pickup"
          ? "Самовывоз · "
          : r.client.method === "delivery"
            ? "Доставка · "
            : ""}
        {r.salon} {r.client.address}
      </p>
      <p>
        {r.client.comment} {r.client.model}
      </p>
      {order ? (
        <>
          <Lines lines={r.lines} l="ru" />
          {r.client.deliveryFee > 0 && (
            <p>Доставка · {money(r.client.deliveryFee)}</p>
          )}
          <h3>Итого {money(Number(r.total))}</h3>
          {r.measure && <p>Связанный замер № {r.measure}</p>}
        </>
      ) : (
        <p>
          Желаемая дата · {r.client.date}
          {r.order_id ? " · Заказ № " + r.order_id : ""}
        </p>
      )}
      <form
        className="stack noprint"
        key={r.status + String(r.appointment ?? "")}
        onSubmit={(e) => {
          e.preventDefault();
          const b = form(e);
          void run(() =>
            call(order ? "order-status" : "schedule", {
              id: r.id,
              status: b["status"],
              assigned: b["assigned"],
              note: b["note"],
              ...(!order
                ? {
                    appointment: b["appointment"]
                      ? new Date(b["appointment"]).toISOString()
                      : null,
                    openings,
                  }
                : {}),
            }),
          );
        }}
      >
        <label>
          Статус
          <select name="status" defaultValue={r.status}>
            {options.map((s) => (
              <option key={s} value={s}>
                {states[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ответственный
          <select
            aria-label="Ответственный"
            name="assigned"
            defaultValue={r.assigned}
            key={assignees.join(",")}
          >
            <option value="">Не назначен</option>
            {[...new Set([r.assigned, ...assignees].filter(Boolean))].map(
              (email) => (
                <option key={email}>{email}</option>
              ),
            )}
          </select>
        </label>
        {!order && (
          <>
            <label>
              Согласованное время (местное время устройства)
              <input
                type="datetime-local"
                name="appointment"
                defaultValue={
                  r.appointment
                    ? new Date(
                        Date.parse(r.appointment) -
                          new Date(r.appointment).getTimezoneOffset() * 60000,
                      )
                        .toISOString()
                        .slice(0, 16)
                    : ""
                }
              />
            </label>
            <Field k="openings" v={openings} set={setOpenings} />
          </>
        )}
        <label>
          {order
            ? "Внутренний комментарий / причина отмены"
            : "Комментарий замерщика"}
          <textarea name="note" defaultValue={order ? "" : r.note} />
        </label>
        <button className="primary">Сохранить изменения</button>
      </form>
      {!order && r.status === "done" && !r.order_id && (
        <button onClick={() => setLinked(!linked)}>
          Создать связанный заказ
        </button>
      )}
      {linked && !r.order_id && <LinkedOrder measure={r} run={run} />}
      <div className="noprint">
        <h3>История</h3>
        <History items={history} />
      </div>
    </section>
  );
}
function LinkedOrder({ measure, run }: { measure: any; run: Run }) {
  const [d, setD] = useState<Catalog | null>(null),
    [sku, setSku] = useState(""),
    [salon, setSalon] = useState(""),
    [qty, setQty] = useState(1),
    [adds, setAdds] = useState<string[]>([]),
    [q, setQ] = useState<any>(null),
    [name, setName] = useState(measure.client.name),
    [method, setMethod] = useState("pickup");
  useEffect(() => {
    void call<Catalog>("catalog").then((v) => {
      setD(v);
      setSalon(v.salons[0]?.id ?? "");
      setMethod(v.settings.pickup ? "pickup" : "delivery");
    });
  }, []);
  useEffect(() => setQ(null), [sku, qty, adds, salon, method]);
  const product = d?.products.find(
      (p) => p.id === d.variants.find((v) => v.id === sku)?.product,
    ),
    payload = { salon, method, items: [{ sku, qty, addons: adds }] };
  return (
    <fieldset className="stack">
      <legend>Заказ по замеру № {measure.id}</legend>
      <label>
        Имя
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <p>
        {measure.client.phone} · {measure.client.address}
      </p>
      <label>
        Салон
        <select value={salon} onChange={(e) => setSalon(e.target.value)}>
          {d?.salons.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name.ru}
            </option>
          ))}
        </select>
      </label>
      <label>
        Получение
        <select value={method} onChange={(e) => setMethod(e.target.value)}>
          {d?.settings.pickup && <option value="pickup">Самовывоз</option>}
          {d?.settings.delivery && <option value="delivery">Доставка</option>}
        </select>
      </label>
      <label>
        Артикул
        <select
          value={sku}
          onChange={(e) => {
            setSku(e.target.value);
            setAdds([]);
          }}
        >
          <option value="">Выберите вариант</option>
          {d?.variants
            .filter((v) => v.current !== null)
            .map((v) => (
              <option key={v.id}>{v.id}</option>
            ))}
        </select>
      </label>
      <label>
        Количество
        <input
          type="number"
          min="1"
          max="99"
          value={qty}
          onChange={(e) => setQty(+e.target.value)}
        />
      </label>
      {product?.components
        .filter(
          (c) =>
            (!c.variants?.length || c.variants.includes(sku)) &&
            !c.included &&
            d?.variants.find((v) => v.id === c.sku),
        )
        .map((c) => (
          <label className="check" key={c.sku}>
            <input
              type="checkbox"
              checked={adds.includes(c.sku)}
              onChange={(e) =>
                setAdds(
                  e.target.checked
                    ? [...adds, c.sku]
                    : adds.filter((k) => k !== c.sku),
                )
              }
            />
            {c.sku}
          </label>
        ))}
      <button
        onClick={() =>
          run(async () => setQ(await call("quote", payload)), "Расчёт готов")
        }
      >
        Рассчитать
      </button>
      {q && (
        <>
          <Lines lines={q.lines} l="ru" />
          <p>Итого {money(q.total)}</p>
          <button
            onClick={() =>
              run(
                () =>
                  call("linked-order", {
                    ...payload,
                    measure: measure.id,
                    token: crypto.randomUUID(),
                    accepted: q.signature,
                    client: {
                      name,
                      phone: measure.client.phone,
                      address: measure.client.address,
                      comment: measure.client.comment,
                      method,
                    },
                  }),
                "Связанный заказ создан",
              )
            }
          >
            Подтвердить заказ
          </button>
        </>
      )}
    </fieldset>
  );
}
function Batch({
  section,
  variants,
  run,
}: {
  section: string;
  variants: any[];
  run: Run;
}) {
  const imp = section === "import",
    [csv, setCsv] = useState(""),
    [percent, setPercent] = useState(5),
    [skus, setSkus] = useState<string[]>([]),
    [result, setResult] = useState<any>(null);
  const body = imp ? { csv } : { percent, skus };
  return (
    <div className="stack">
      {imp ? (
        <>
          <a href="/import-template.csv" download>
            Скачать шаблон CSV
          </a>
          <p>
            Код салона и категории должны существовать. Новые модели создаются в
            черновиках.
          </p>
          <label>
            Файл CSV (UTF-8)
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={async (e) => {
                setResult(null);
                setCsv((await e.target.files?.[0]?.text()) ?? "");
              }}
            />
          </label>
        </>
      ) : (
        <>
          <label>
            Изменение цены, %
            <input
              type="number"
              step=".1"
              value={percent}
              onChange={(e) => {
                setPercent(+e.target.value);
                setResult(null);
              }}
            />
          </label>
          <label>
            Выберите артикулы
            <select
              multiple
              size={10}
              value={skus}
              onChange={(e) => {
                setResult(null);
                setSkus(Array.from(e.target.selectedOptions, (o) => o.value));
              }}
            >
              {variants.map((v) => (
                <option value={v.id} key={v.id}>
                  {v.id} · {v.price === null ? "—" : money(v.price)}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <button
        onClick={() =>
          run(
            async () => setResult(await call(section, body)),
            "Предварительный просмотр готов",
          )
        }
      >
        Предварительный просмотр
      </button>
      {result && (
        <>
          <div className="overflow">
            <table>
              <thead>
                <tr>
                  <th>Строка / артикул</th>
                  <th>Изменение</th>
                  <th>Результат</th>
                </tr>
              </thead>
              <tbody>
                {result.changes.map((c: any, i: number) => (
                  <tr key={i}>
                    <td>
                      {c.row} {c.sku}
                    </td>
                    <td>
                      {c.before === null ? "—" : money(c.before)} →{" "}
                      {c.after === null ? "—" : money(c.after ?? c.minor)}{" "}
                      {imp && " · " + c.salon + " · " + c.physical + " шт."}
                    </td>
                    <td>
                      {c.error ||
                        (
                          {
                            create: "Создание",
                            update: "Изменение",
                            same: "Без изменений",
                          } as Record<string, string>
                        )[c.action] ||
                        "Изменение"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            className="primary"
            disabled={
              !result.changes.length || result.changes.some((r: any) => r.error)
            }
            onClick={() =>
              run(async () => {
                await call(section, { ...body, accept: result.signature });
                setResult(null);
              }, "Изменения записаны")
            }
          >
            Применить проверенные изменения
          </button>
        </>
      )}
    </div>
  );
}
