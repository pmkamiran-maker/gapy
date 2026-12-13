import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Check, Minus, Plus, Phone, ShoppingBag } from "lucide-react";

import { PositionRequestForm } from "@/components/shop/position-request-form";
import { useShopLocale } from "@/lib/shop-locale";
import { useShop } from "@/lib/shop-store";
import {
  availabilityLabel,
  positionPriceTmt,
  positionSize,
} from "@/lib/live-catalog";
import { groupCatalogVariants } from "@/lib/door-variants";
import { STORE } from "@/lib/store-config";

const copy = {
  ru: {
    back: "К каталогу",
    example: "Иллюстрация товара",
    photo: "Фотография реальной модели пока не предоставлена. Внешний вид и комплектацию необходимо подтвердить.",
    price: "Ориентировочная цена",
    final: "Окончательная стоимость, комплектация, сроки и наличие подтверждаются менеджером.",
    size: "Размер по прайс-листу",
    named: "Размер в наименовании",
    side: "Открывание",
    material: "Категория",
    wood: "Деревянная дверь",
    steel: "Стальная дверь",
    hardware: "Фурнитура",
    trim: "Погонаж",
    unknown: "Не указано",
    variants: "Варианты этой модели",
    variant: "Вариант",
    qty: "Количество",
    total: "Стоимость выбранного количества",
    cart: "В корзину",
    request: "Оставить заявку",
    ask: "Уточнить наличие и комплектацию",
    askPhoto: "В заявке можно уточнить фотографии, размеры и комплект поставки.",
    empty: "Товар не найден или снят с публикации.",
    load: "Загружаем товар…",
    error: "Каталог временно недоступен.",
    similar: "Другие модели",
    details: "Характеристики из прайс-листа",
    code: "Код позиции",
    width: "Ширина",
    height: "Высота",
    millimeter: "мм",
    measurement: "Перед заказом проверьте фактические размеры проёма.",
    source: "Данные исходного прайс-листа",
    call: "Позвонить менеджеру",
  },
  tk: {
    back: "Kataloga dolan",
    example: "Harydyň görkezme şekili",
    photo: "Hakyky önümiň suraty entek berilmedi. Daşky görnüşini we toplumyny tassyklamaly.",
    price: "Takmynan baha",
    final: "Soňky baha, toplum, eltip beriş möhleti we elýeterlilik menejer tarapyndan tassyklanýar.",
    size: "Bahalar sanawyndaky ölçeg",
    named: "Adyndaky ölçeg",
    side: "Açylyş tarapy",
    material: "Görnüşi",
    wood: "Agaç gapy",
    steel: "Polat gapy",
    hardware: "Gapy esbaplary",
    trim: "Gapy bezegleri",
    unknown: "Görkezilmedik",
    variants: "Bu modeliň görnüşleri",
    variant: "Görnüş",
    qty: "Mukdar",
    total: "Saýlanan mukdaryň bahasy",
    cart: "Sebede goş",
    request: "Sargyt haýyşyny iber",
    ask: "Elýeterliligini we toplumyny anykla",
    askPhoto: "Haýyşda suratlary, ölçegleri we toplumyny sorap bilersiňiz.",
    empty: "Haryt tapylmady ýa-da katalogdan aýryldy.",
    load: "Haryt ýüklenýär…",
    error: "Katalog wagtlaýyn elýeterli däl.",
    similar: "Başga modeller",
    details: "Bahalar sanawyndaky maglumatlar",
    code: "Haryt kody",
    width: "Ini",
    height: "Boýy",
    millimeter: "mm",
    measurement: "Sargyt etmezden öň gapy ýeriniň hakyky ölçeglerini barlaň.",
    source: "Başlangyç bahalar sanawynyň maglumatlary",
    call: "Menejere jaň et",
  },
  en: {
    back: "Back to catalog",
    example: "Illustrative product image",
    photo: "A photograph of the actual model is not yet available. Please confirm appearance and configuration.",
    price: "Indicative price",
    final: "Final price, configuration, lead time and availability must be confirmed by the store.",
    size: "Price-list dimensions",
    named: "Dimensions in item name",
    side: "Opening direction",
    material: "Category",
    wood: "Wooden door",
    steel: "Steel door",
    hardware: "Door hardware",
    trim: "Trim",
    unknown: "Not specified",
    variants: "Variants of this model",
    variant: "Variant",
    qty: "Quantity",
    total: "Selected quantity estimate",
    cart: "Add to cart",
    request: "Request a quote",
    ask: "Confirm availability and configuration",
    askPhoto: "You can ask for photos, dimensions and included components.",
    empty: "This item was not found or is no longer published.",
    load: "Loading item…",
    error: "Catalog temporarily unavailable.",
    similar: "Other models",
    details: "Price-list specifications",
    code: "Item code",
    width: "Width",
    height: "Height",
    millimeter: "mm",
    measurement: "Check the actual doorway dimensions before ordering.",
    source: "Source price-list information",
    call: "Call the store",
  },
} as const;

export function DoorProductPage({ positionId }: { positionId: string }) {
  const { t, locale, price } = useShopLocale();
  const c = copy[locale];
  const { positions, catalogStatus, addToCart } = useShop();
  const item = positions.find((position) => position.id === positionId);
  const variants = groupCatalogVariants(positions, positionId);
  const [quantity, setQuantity] = useState(1);
  const [requesting, setRequesting] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (requesting) formRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [requesting]);

  if (catalogStatus !== "ready") {
    return (
      <section className="shop-wrap berk-product-status" role="status">
        <p>{catalogStatus === "error" ? c.error : c.load}</p>
        <a className="shop-text-link" href="/doors">{c.back}</a>
      </section>
    );
  }
  if (!item) {
    return (
      <section className="shop-wrap berk-product-status" role="status">
        <h1>{c.empty}</h1>
        <a className="shop-button" href="/doors">{c.back}</a>
      </section>
    );
  }

  const sameKind = positions.filter((entry) => entry.kind === item.kind && entry.name !== item.name);
  const related = sameKind.filter((entry, index) =>
    sameKind.findIndex((candidate) => candidate.name === entry.name) === index,
  ).slice(0, 3);
  const estimatedUnit = positionPriceTmt(item.price);
  const canAdd = item.availability !== "out";
  const category = c[item.kind];
  const labels: Array<[string, string | undefined]> = [
    [c.material, category],
    [c.size, item.width && item.height ? `${item.width} × ${item.height} ${c.millimeter}` : undefined],
    [c.named, item.namedSize],
    [c.side, item.opening ? t(item.opening) : undefined],
  ];

  return (
    <div className="shop-wrap berk-product-page">
      <nav className="berk-breadcrumb" aria-label="Breadcrumb">
        <a href="/doors"><ArrowLeft size={16} aria-hidden="true" /> {c.back}</a>
        <span aria-hidden="true">/</span>
        <span>{t(item.name)}</span>
      </nav>
      <div className="berk-product-layout">
        <div className="berk-product-visual">
          <div className="berk-product-photo">
            <img
              src={item.image}
              alt={`${t(item.name)} — ${c.example}`}
              width={720}
              height={900}
              fetchPriority="high"
            />
            <span className="berk-illustration-label">{c.example}</span>
          </div>
          <p className="berk-photo-disclaimer">{c.photo}</p>
        </div>

        <div className="berk-product-information">
          <span className="berk-section-kicker">BERK GAPY / {category}</span>
          <h1>{t(item.name)}</h1>
          <p className="berk-product-detail">{t(item.detail)}</p>
          <span className="shop-stock" data-stock={item.availability}>
            {t(availabilityLabel(item.availability))}
          </span>
          <div className="berk-product-price">
            <span>{STORE.verifiedCatalog ? t("Цена") : c.price}</span>
            <strong>{price(estimatedUnit)}</strong>
            <p>{c.final}</p>
          </div>

          {variants.length > 1 && (
            <fieldset className="berk-variant-selector">
              <legend>{c.variants}</legend>
              <div className="berk-variant-options">
                {variants.map((variant) => (
                  <a
                    key={variant.id}
                    href={`/doors/${encodeURIComponent(variant.id)}`}
                    className={variant.id === item.id ? "berk-variant berk-variant--active" : "berk-variant"}
                    aria-current={variant.id === item.id ? "page" : undefined}
                  >
                    {variant.id === item.id && <Check size={15} aria-hidden="true" />}
                    <span>{positionSize(variant) || c.variant}</span>
                    {variant.opening && <small>{t(variant.opening)}</small>}
                  </a>
                ))}
              </div>
            </fieldset>
          )}

          <div className="berk-product-buy">
            <div className="berk-product-quantity">
              <span>{c.qty}</span>
              <div role="group" aria-label={c.qty}>
                <button type="button" onClick={() => setQuantity((n) => Math.max(1, n - 1))} disabled={quantity <= 1} aria-label="−"><Minus size={18}/></button>
                <output aria-live="polite">{quantity}</output>
                <button type="button" onClick={() => setQuantity((n) => Math.min(99, n + 1))} disabled={quantity >= 99} aria-label="+"><Plus size={18}/></button>
              </div>
            </div>
            <div className="berk-product-subtotal">
              <span>{c.total}</span>
              <strong>{price(estimatedUnit * quantity)}</strong>
            </div>
          </div>

          <div className="berk-product-actions">
            {canAdd && (
              <button className="shop-button" type="button" onClick={() => addToCart(item.id, { qty: quantity })}>
                <ShoppingBag size={18} aria-hidden="true" /> {c.cart}
              </button>
            )}
            <button className="berk-product-request" type="button" onClick={() => setRequesting((open) => !open)}>
              {c.request} <ArrowUpRight size={17} aria-hidden="true" />
            </button>
          </div>

          <p className="berk-product-helper">{c.askPhoto}</p>
          {requesting && (
            <div ref={formRef} className="berk-request-inline">
              <h2>{c.ask}</h2>
              <PositionRequestForm
                key={item.id}
                items={[{ positionId: item.id, qty: quantity }]}
                onBack={() => setRequesting(false)}
              />
            </div>
          )}

          <details className="berk-product-specs" open>
            <summary>{c.details}</summary>
            <dl>
              {labels.filter(([, value]) => !!value).map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
              ))}
              <div><dt>{c.code}</dt><dd>{item.id}</dd></div>
            </dl>
            <p>{c.measurement}</p>
          </details>
          <a className="berk-product-phone" href={`tel:${STORE.phone?.replace(/[^+\d]/g, "")}`}>
            <Phone size={18} aria-hidden="true" /> {c.call}: {STORE.phone}
          </a>
        </div>
      </div>

      {related.length > 0 && (
        <section className="berk-product-related" aria-labelledby="berk-related-title">
          <h2 id="berk-related-title">{c.similar}</h2>
          <div className="berk-related-grid">
            {related.map((entry) => (
              <a className="berk-related-card" key={entry.id} href={`/doors/${encodeURIComponent(entry.id)}`}>
                <img loading="lazy" decoding="async" src={entry.image} alt="" width={320} height={390}/>
                <span>{t(entry.name)}</span>
                <small>{t(entry.detail)}</small>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
