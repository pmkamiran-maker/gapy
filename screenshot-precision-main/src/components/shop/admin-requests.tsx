import { useEffect, useState } from "react";

import { AdminPage, type ReadyAuth } from "@/components/shop/admin-catalog";
import {
  DOOR_REQUESTS_TABLE,
  inboxRowsSchema,
  type InboxRow,
} from "@/lib/door-request";
import { useShopLocale } from "@/lib/shop-locale";

export const REQUESTS_TITLE = "Заявки покупателей";
const PAGE_SIZE = 20;

function RequestsInbox({ auth }: { auth: ReadyAuth }) {
  const { t, locale, price: formatTmt } = useShopLocale();
  const [items, setItems] = useState<InboxRow[]>();
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<"all" | InboxRow["status"]>("all");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState<string>();
  const formatDate = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const price = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  useEffect(() => {
    const controller = new AbortController();
    setItems(undefined);
    setLoadError(false);
    const offset = (page - 1) * PAGE_SIZE;
    async function load() {
      try {
        let query = auth.client
          .from(DOOR_REQUESTS_TABLE)
          .select("id,position_id,phone,item,status,created_at", {
            count: "exact",
          });
        if (status !== "all") query = query.eq("status", status);
        const { data, count, error } = await query
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(offset, offset + PAGE_SIZE - 1)
          .abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (error) throw error;
        const lastPage = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setItems(inboxRowsSchema.parse(data));
        setTotal(count ?? 0);
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [auth.client, status, page, refresh]);

  async function mark(row: InboxRow) {
    if (saving) return;
    setSaving(row.id);
    setSaveError(false);
    try {
      const { data, error } = await auth.client
        .from(DOOR_REQUESTS_TABLE)
        .update({ status: row.status === "new" ? "contacted" : "new" })
        .eq("id", row.id)
        .eq("status", row.status)
        .select("id")
        .single();
      if (error || data?.id !== row.id) throw Error();
      setRefresh((value) => value + 1);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(undefined);
    }
  }

  return (
    <>
      <div className="catalog-admin-controls">
        <label className="shop-sort">
          <span className="sr-only">{t("Статус заявки")}</span>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.currentTarget.value as typeof status);
              setPage(1);
            }}
          >
            <option value="all">{t("Все заявки")}</option>
            <option value="new">{t("Новые")}</option>
            <option value="contacted">{t("Обработанные")}</option>
          </select>
        </label>
        <button
          className="shop-text-link"
          type="button"
          onClick={() => setRefresh((value) => value + 1)}
        >
          {t("Обновить")}
        </button>
      </div>
      {saveError && (
        <p role="alert">
          {t(
            "Не удалось сохранить изменения. Обновите страницу и попробуйте снова.",
          )}
        </p>
      )}
      {loadError ? (
        <p role="alert">{t("Не удалось загрузить заявки.")}</p>
      ) : !items ? (
        <p role="status">{t("Загружаем заявки…")}</p>
      ) : items.length === 0 ? (
        <p role="status">{t("Заявок пока нет.")}</p>
      ) : (
        <div
          className="shop-comparison"
          role="region"
          tabIndex={0}
          aria-label={t(REQUESTS_TITLE)}
        >
          <table className="request-inbox-table">
            <thead>
              <tr>
                <th scope="col">{t("Дата")}</th>
                <th scope="col">{t("Название")}</th>
                <th scope="col">{t("Телефон")}</th>
                <th scope="col">{t("Статус заявки")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => {
                const { item } = row;
                const size =
                  item.namedSize?.replaceAll("×", " × ") ??
                  (item.width && item.height
                    ? `${item.width} × ${item.height}`
                    : "");
                const variant = [
                  size && `${size} ${t("мм")}`,
                  item.opening && t(item.opening),
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <tr key={row.id}>
                    <td>
                      <time dateTime={row.created_at}>
                        {formatDate.format(new Date(row.created_at))}
                      </time>
                    </td>
                    <th scope="row">
                      {t(item.name)}
                      {item.detail && <small>{t(item.detail)}</small>}
                      {variant && <small>{variant}</small>}
                      <small>
                        {item.unitPriceTmt === undefined
                          ? `${price.format(item.price)} ${item.currency}`
                          : `${item.qty ?? 1} × ${formatTmt(item.unitPriceTmt)} = ${formatTmt((item.qty ?? 1) * item.unitPriceTmt)}`}
                      </small>
                      {item.requestId && (
                        <small>
                          {t("Номер заявки: {id}", { id: item.requestId })}
                        </small>
                      )}
                    </th>
                    <td>
                      <a className="shop-text-link" href={`tel:${row.phone}`}>
                        {row.phone}
                      </a>
                    </td>
                    <td>
                      <span>
                        {t(row.status === "new" ? "Новая" : "Обработана")}
                      </span>
                      <button
                        type="button"
                        className="shop-text-link"
                        disabled={!!saving}
                        onClick={() => void mark(row)}
                      >
                        {t(
                          row.status === "new"
                            ? "Отметить обработанной"
                            : "Вернуть в новые",
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {total > PAGE_SIZE && (
        <nav className="shop-pagination" aria-label={t("Страницы заявок")}>
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage((value) => value - 1)}
          >
            {t("Назад")}
          </button>
          <span>
            {page} / {Math.ceil(total / PAGE_SIZE)}
          </span>
          <button
            type="button"
            disabled={page * PAGE_SIZE >= total}
            onClick={() => setPage((value) => value + 1)}
          >
            {t("Далее")}
          </button>
        </nav>
      )}
    </>
  );
}

export function AdminRequests() {
  return (
    <AdminPage title={REQUESTS_TITLE}>
      {(auth) => <RequestsInbox auth={auth} />}
    </AdminPage>
  );
}
