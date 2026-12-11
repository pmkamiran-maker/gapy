import { useEffect, useRef, useState, type FormEvent } from "react";

import {
  DOOR_REQUEST_PATH,
  doorRequestSchema,
  type PositionLine,
} from "@/lib/door-request";
import { useShopLocale } from "@/lib/shop-locale";

import { positionSize, positionPriceTmt } from "@/lib/live-catalog";
import { useShop } from "@/lib/shop-store";
import { STORE } from "@/lib/store-config";

type Selection =
  | { positionId: string; items?: never }
  | { items: PositionLine[]; positionId?: never };
export function PositionRequestForm({
  positionId,
  items,
  onSent,
  onBack,
}: Selection & {
  onSent?: (id: string) => void;
  onBack?: () => void;
}) {
  const { locale, t, price } = useShopLocale();
  const { positionById } = useShop();
  const [status, setStatus] = useState<
    "idle" | "sending" | "invalid" | "missing" | "error" | "sent"
  >("idle");
  const [available, setAvailable] = useState<boolean>();
  useEffect(() => {
    const controller = new AbortController();
    async function check() {
      try {
        const res = await fetch(DOOR_REQUEST_PATH, {
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(8000),
          ]),
          cache: "no-store",
        });
        const ready = res.ok && (await res.json()).available === true;
        if (!controller.signal.aborted) setAvailable(ready);
      } catch {
        if (!controller.signal.aborted) setAvailable(false);
      }
    }
    void check();
    return () => controller.abort();
  }, []);
  const submitting = useRef(false);
  const draft = useRef<{ id: string; signature: string }>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !available) return;
    const phone = String(
      new FormData(event.currentTarget).get("phone") ?? "",
    ).trim();
    const payload = { phone, locale, ...(items ? { items } : { positionId }) };
    const signature = JSON.stringify(payload);
    if (draft.current?.signature !== signature)
      draft.current = { id: crypto.randomUUID(), signature };
    const validated = doorRequestSchema.safeParse({
      ...payload,
      id: draft.current.id,
    });
    if (!validated.success) {
      setStatus("invalid");
      return;
    }

    submitting.current = true;
    setStatus("sending");
    try {
      const response = await fetch(DOOR_REQUEST_PATH, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated.data),
        signal: AbortSignal.timeout(12000),
      });
      if (response.status === 404) setStatus("missing");
      else if (
        response.ok &&
        (await response.json())?.id === validated.data.id
      ) {
        setStatus("sent");
        onSent?.(validated.data.id);
      } else setStatus("error");
    } catch {
      setStatus("error");
    } finally {
      submitting.current = false;
    }
  }

  if (status === "sent") {
    return (
      <div className="position-request-success" role="status">
        <strong>{t("Заявка отправлена")}</strong>
        <p>{t("Номер заявки: {id}", { id: draft.current?.id ?? "" })}</p>
        <p>
          {t(
            "Магазин свяжется с вами по указанному телефону, чтобы подтвердить заказ.",
          )}
        </p>
      </div>
    );
  }

  return (
    <form
      className="shop-order position-request-form"
      onSubmit={submit}
      aria-label={t("Заявка на заказ")}
    >
      {items && (
        <div className="shop-request-summary">
          <strong>{t("Заявка на заказ")}</strong>
          <ul>
            {items.map(({ positionId, qty }) => {
              const position = positionById(positionId);
              if (!position) return null;
              return (
                <li key={positionId}>
                  {[
                    t(position.name),
                    t(position.detail),
                    positionSize(position),
                    position.opening && t(position.opening),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  {" — "}
                  {qty} {t("шт.")} ·{" "}
                  {price(qty * positionPriceTmt(position.price))}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {available === false && (
        <div role="status">
          {t("Приём онлайн-заявок временно недоступен. Позвоните в магазин.")}{" "}
          <a
            className="shop-text-link"
            href={`tel:${STORE.phone?.replace(/[^+\d]/g, "")}`}
          >
            {STORE.phone}
          </a>
        </div>
      )}
      {available !== false && (
        <fieldset
          disabled={status === "sending" || !available}
          className="position-request-fields"
        >
          <label>
            {t("Телефон")}
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="+993…"
              required
              maxLength={30}
            />
          </label>
          <button className="shop-button" type="submit">
            {t(status === "sending" ? "Отправляем…" : "Отправить заявку")}
          </button>
        </fieldset>
      )}
      {available !== false && (
        <p className="shop-order-note">
          {t("Контактные данные будут переданы магазину для обработки заявки.")}
        </p>
      )}
      {onBack && (
        <button
          type="button"
          className="shop-text-link"
          disabled={status === "sending"}
          onClick={onBack}
        >
          {t("К корзине")}
        </button>
      )}
      {status === "invalid" && (
        <p role="alert">{t("Проверьте номер телефона.")}</p>
      )}
      {status === "missing" && (
        <p role="alert">{t("Позиция больше недоступна. Обновите каталог.")}</p>
      )}
      {status === "error" && (
        <p role="alert">
          {t("Не удалось подтвердить отправку. Попробуйте ещё раз.")}
        </p>
      )}
    </form>
  );
}
