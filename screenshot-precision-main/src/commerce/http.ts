export class RequestError extends Error {
  detail: any;
  fields: string[];
  status: number;
  constructor(
    message: string,
    detail: any,
    status: number,
    fields: string[] = [],
  ) {
    super(message);
    this.detail = detail;
    this.status = status;
    this.fields = fields;
  }
}
export async function call<T = any>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(
    "/api/store/" + path,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const data = await r.json();
  if (!r.ok)
    throw new RequestError(
      data.error ?? "service",
      data.detail,
      r.status,
      data.fields,
    );
  return data;
}
const messages: Record<string, [string, string]> = {
  invalid: ["Проверьте отмеченные поля", "Meýdanlary barlaň"],
  credentials: ["Проверьте почту и пароль", "Poçtaňyzy we parolyňyzy barlaň"],
  login: ["Войдите в систему", "Ulgama giriň"],
  forbidden: ["Недостаточно прав", "Rugsat ýok"],
  stock: [
    "Недостаточно товара в выбранном салоне",
    "Saýlanan salonda haryt ýeterlik däl",
  ],
  unavailable: [
    "Цена или вариант недоступны",
    "Baha ýa-da görnüş elýeterli däl",
  ],
  compatibility: [
    "Комплектация изменилась. Выберите её заново",
    "Toplum üýtgedi. Gaýtadan saýlaň",
  ],
  method: [
    "Выберите доступный салон и способ получения",
    "Elýeterli salony we almagyň usulyny saýlaň",
  ],
  changed: [
    "Расчёт изменился. Проверьте новые суммы и подтвердите",
    "Hasap üýtgedi. Täze bahany barlap tassyklaň",
  ],
  rate: [
    "Слишком много попыток. Повторите через 10 минут",
    "Synanyşyk köp. 10 minutdan gaýtalaň",
  ],
  date: [
    "Выберите сегодняшнюю или будущую дату",
    "Şu güni ýa-da geljek senäni saýlaň",
  ],
  service: [
    "Сервис временно недоступен. Повторите позже",
    "Hyzmat wagtlaýyn elýeterli däl. Soňra gaýtalaň",
  ],
  unconfigured: [
    "Приём заявок ещё не настроен",
    "Sargyt kabul etmek entek sazlanmady",
  ],
  size: ["Файл слишком большой (до 4 МБ)", "Faýl örän uly"],
  image: [
    "Выберите изображение JPEG, PNG или WebP до 4 МБ",
    "JPEG, PNG ýa-da WebP suraty saýlaň",
  ],
  reserved: ["Физический остаток меньше резерва", "Galyndy ätiýaçdan az"],
  reference: [
    "Проверьте связанные коды и артикулы",
    "Baglanyşykly kodlary barlaň",
  ],
  duplicate: ["Повторяющийся артикул", "Artikul gaýtalanýar"],
  publish: [
    "Добавьте вариант и оба названия перед публикацией",
    "Görnüşi we iki ady giriziň",
  ],
  transition: [
    "Проверьте переход статуса и причину отмены",
    "Ýagdaýy we sebäbini barlaň",
  ],
  measure: [
    "Укажите время, исполнителя или фактические размеры",
    "Wagty, işgäri ýa-da ölçegleri görkeziň",
  ],
  csv: ["Неверный заголовок или формат CSV", "CSV nädogry"],
  preview: [
    "Данные изменились или есть ошибки. Повторите просмотр",
    "Maglumatlary täzeden barlaň",
  ],
  self: ["Владелец не может отключить себя", "Özüňizi öçürip bolmaýar"],
  unknown_user: ["Учётная запись не найдена", "Ulanyjy tapylmady"],
  used: ["Изображение используется", "Surat ulanylýar"],
  storage: [
    "Проверьте конфигурацию хранилища",
    "Saklaýjy sazlamalaryny barlaň",
  ],
  token: ["Обновите расчёт заказа", "Sargydy täzeden hasaplaň"],
};
export function problem(e: unknown, l: "ru" | "tk" = "ru") {
  const code = e instanceof Error ? e.message : "service",
    msg = (messages[code] ?? messages["service"]!)[l === "ru" ? 0 : 1];
  return (
    msg +
    (e instanceof RequestError && e.detail?.sku ? " · " + e.detail.sku : "") +
    (e instanceof RequestError && e.fields?.length
      ? " · " + e.fields.join(", ")
      : "")
  );
}
