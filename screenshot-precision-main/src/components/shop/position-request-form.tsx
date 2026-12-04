import { useRef, useState, type FormEvent } from "react";

import { DOOR_REQUEST_PATH, doorRequestSchema } from "@/lib/door-request";
import { useShopLocale } from "@/lib/shop-locale";

export function PositionRequestForm({ positionId }: { positionId: string }) {
  const { locale, t } = useShopLocale();
  const [status, setStatus] = useState<
    "idle" | "sending" | "invalid" | "missing" | "error" | "sent"
  >("idle");
  const submitting = useRef(false);
  const draft = useRef<{ id: string; phone: string }>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const phone = String(
      new FormData(event.currentTarget).get("phone") ?? "",
    ).trim();
    if (draft.current?.phone !== phone)
      draft.current = { id: crypto.randomUUID(), phone };
    const validated = doorRequestSchema.safeParse({
      ...draft.current,
      positionId,
      locale,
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
      else if (response.ok && (await response.json())?.id === validated.data.id)
        setStatus("sent");
      else setStatus("error");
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
      <fieldset
        disabled={status === "sending"}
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
      <p className="shop-order-note">
        {t("Контактные данные будут переданы магазину для обработки заявки.")}
      </p>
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
