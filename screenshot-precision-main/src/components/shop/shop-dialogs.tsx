import { useShopLocale } from "@/lib/shop-locale";
import { Heart, Minus, Plus, Scale, Trash2 } from "lucide-react";
import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { MATERIALS, brandName, labelOf, type Product } from "@/data/catalog";
import { buyAction, deliveryCost, stockLabel } from "@/lib/pricing";
import { positionSize } from "@/lib/live-catalog";
import { PositionRequestForm } from "./position-request-form";
import { useShop, type CartLine } from "@/lib/shop-store";
import { STORE } from "@/lib/store-config";
import { OrderForm } from "./order-form";

export type Panel = "cart" | "favorites" | "compare";

interface DialogActions {
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}

export function ProductDetails({
  product,
  onClose,
  onCloseAutoFocus,
}: DialogActions & { product: Product | null }) {
  const { addToCart, isFavorite, isCompared, toggleFavorite, toggleCompare } =
    useShop();
  const { t, price, productText } = useShopLocale();
  const [color, setColor] = useState(product?.colors[0]?.name);
  const [size, setSize] = useState(product?.sizes?.[0]);
  if (!product) return null;

  const { name, description } = productText(product);
  const action = buyAction(product.stock);
  const favorite = isFavorite(product.id);
  const compared = isCompared(product.id);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="shop-dialog shop-detail-dialog"
        closeLabel={t("Закрыть")}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <div className="shop-detail">
          <img src={product.image} alt={name} />
          <div className="shop-detail-body">
            <p className="shop-kicker">
              {t(brandName(product.brand))} · {t(product.collection)}
            </p>
            <DialogTitle className="shop-dialog-title">{name}</DialogTitle>
            <DialogDescription className="shop-dialog-description">
              {description}
            </DialogDescription>
            <div className="shop-price">
              <strong>{price(product.price)}</strong>
              {product.oldPrice && product.oldPrice > product.price && (
                <del>{price(product.oldPrice)}</del>
              )}
            </div>
            <span className="shop-stock" data-stock={product.stock}>
              {t(stockLabel(product.stock))}
            </span>
            <div className="shop-variants">
              {product.colors.length > 0 && (
                <fieldset>
                  <legend>{t("Цвет")}</legend>
                  <div className="shop-color-options">
                    {product.colors.map(({ name, swatch }) => (
                      <label key={name} className="shop-color-option">
                        <input
                          type="radio"
                          name="product-color"
                          value={name}
                          checked={color === name}
                          onChange={() => setColor(name)}
                        />
                        <span
                          className="shop-swatch"
                          style={{ backgroundColor: swatch }}
                        />
                        {t(name)}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              {!!product.sizes?.length && (
                <label className="shop-variant-size">
                  {t("Размер, мм")}
                  <select
                    value={size}
                    onChange={(event) => setSize(event.target.value)}
                  >
                    {product.sizes.map((option) => (
                      <option key={option} value={option}>
                        {option.replace("x", " × ")}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <div className="shop-detail-actions">
              <button
                type="button"
                className="shop-button"
                disabled={action.disabled}
                onClick={() => {
                  addToCart(product.id, {
                    ...(color ? { color } : {}),
                    ...(size ? { size } : {}),
                  });
                  onClose();
                }}
              >
                {t(action.label)}
              </button>
              <button
                type="button"
                className="shop-icon"
                aria-label={t("В избранное")}
                aria-pressed={favorite}
                onClick={() => toggleFavorite(product.id)}
              >
                <Heart
                  size={20}
                  fill={favorite ? "currentColor" : "none"}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                className="shop-icon"
                aria-label={t("Добавить к сравнению")}
                aria-pressed={compared}
                onClick={() => toggleCompare(product.id)}
              >
                <Scale size={21} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CartContents() {
  const { cart, positionById, removeLine, lineTotal } = useShop();
  const { t } = useShopLocale();
  const [checkout, setCheckout] = useState<"catalog" | "demo" | null>(null);
  const [receipt, setReceipt] = useState("");
  const catalog = cart.filter((line) => positionById(line.id));
  const demo = cart.filter((line) => !positionById(line.id));
  if (receipt)
    return (
      <div className="shop-order" role="status">
        <strong>{t("Заявка отправлена")}</strong>
        <p>{t("Номер заявки: {id}", { id: receipt })}</p>
        <p>
          {t(
            "Магазин свяжется с вами по указанному телефону, чтобы подтвердить заказ.",
          )}
        </p>
        <button
          type="button"
          className="shop-button"
          onClick={() => setReceipt("")}
        >
          {t("К корзине")}
        </button>
      </div>
    );
  if (!cart.length)
    return <p className="shop-panel-empty">{t("Корзина пока пуста.")}</p>;
  const cartTotal = demo.reduce((sum, line) => sum + lineTotal(line), 0);
  if (checkout === "demo" && demo.length)
    return (
      <OrderForm
        cart={demo}
        cartTotal={cartTotal}
        onBack={() => setCheckout(null)}
      />
    );
  if (checkout === "catalog" && catalog.length)
    return (
      <PositionRequestForm
        items={catalog.map((line) => ({ positionId: line.id, qty: line.qty }))}
        onBack={() => setCheckout(null)}
        onSent={(id) => {
          catalog.forEach((line) => removeLine(line.key));
          setCheckout(null);
          setReceipt(id);
        }}
      />
    );
  return (
    <>
      {catalog.length > 0 && (
        <CartSection
          cart={catalog}
          real
          onOrder={() => setCheckout("catalog")}
        />
      )}
      {demo.length > 0 && (
        <CartSection
          cart={demo}
          real={false}
          onOrder={() => setCheckout("demo")}
        />
      )}
    </>
  );
}

function CartSection({
  cart,
  real,
  onOrder,
}: {
  cart: CartLine[];
  real: boolean;
  onOrder: () => void;
}) {
  const { removeLine, setQty, productById, positionById, lineTotal } =
    useShop();
  const { t, price, productText, locale } = useShopLocale();
  const cartTotal = cart.reduce((sum, line) => sum + lineTotal(line), 0);
  const delivery = real ? 0 : deliveryCost(cartTotal);
  const deliveryLabel = real
    ? t("Уточнит менеджер")
    : delivery
      ? price(delivery)
      : t("Бесплатно");
  const rows = cart.flatMap((line) => {
    const position = positionById(line.id);
    const product = productById(line.id);
    if (!position && !product) return [];
    const variant = position
      ? [
          position.detail && t(position.detail),
          positionSize(position) && `${positionSize(position)} ${t("мм")}`,
          position.opening && t(position.opening),
        ]
      : [line.color && t(line.color), line.size?.replace("x", " × ")];
    return [
      {
        line,
        name: position ? t(position.name) : productText(product!).name,
        variant: variant.filter(Boolean).join(" · "),
        image: (position ?? product!).image,
      },
    ];
  });
  function downloadEstimate() {
    const lines = rows.map(
      ({ line, name, variant }) =>
        `${name}${variant ? ` (${variant})` : ""} — ${line.qty} ${t("шт.")} — ${price(lineTotal(line))}`,
    );
    const quote = [
      `${t(STORE.name)} — ${t("расчёт корзины")}`,
      "",
      ...lines,
      "",
      ...(!real ? [`${t("Товары")}: ${price(cartTotal)}`] : []),
      `${t("Доставка")}: ${deliveryLabel}`,
      `${t(real ? "Товары" : "Итого")}: ${price(cartTotal + delivery)}`,
    ].join("\n");
    const url = URL.createObjectURL(
      new Blob([quote], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `berk-gapy-${locale}.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      <h3>{t(real ? "Основной каталог" : "Демотовары")}</h3>
      <ul className="shop-panel-list">
        {rows.map(({ line, name, image, variant }) => {
          return (
            <li key={line.key} className="shop-panel-item">
              <img src={image} alt="" />
              <div>
                <strong>{name}</strong>
                <p>{variant}</p>
                <div
                  className="shop-quantity"
                  aria-label={t("Количество: {name}", {
                    name,
                  })}
                  role="group"
                >
                  <button
                    type="button"
                    className="shop-icon"
                    aria-label={t("Уменьшить количество")}
                    disabled={line.qty <= 1}
                    onClick={() => setQty(line.key, line.qty - 1)}
                  >
                    <Minus size={16} aria-hidden="true" />
                  </button>
                  <output>{line.qty}</output>
                  <button
                    type="button"
                    className="shop-icon"
                    aria-label={t("Увеличить количество")}
                    disabled={line.qty >= 99}
                    onClick={() => setQty(line.key, line.qty + 1)}
                  >
                    <Plus size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="shop-line-total">
                <strong>{price(lineTotal(line))}</strong>
                <button
                  type="button"
                  className="shop-icon"
                  aria-label={t("Удалить: {name}", {
                    name,
                  })}
                  onClick={() => removeLine(line.key)}
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <dl className="shop-totals">
        <div>
          <dt>{t("Товары")}</dt>
          <dd>{price(cartTotal)}</dd>
        </div>
        <div>
          <dt>{t("Доставка")}</dt>
          <dd>{deliveryLabel}</dd>
        </div>
        {!real && (
          <div>
            <dt>{t("Итого")}</dt>
            <dd>{price(cartTotal + delivery)}</dd>
          </div>
        )}
      </dl>
      <div className="shop-order-actions">
        <button type="button" className="shop-button" onClick={onOrder}>
          {t("Оформить заявку")}
        </button>
        <button
          type="button"
          className="shop-text-link"
          onClick={downloadEstimate}
        >
          {t("Скачать расчёт")}
        </button>
      </div>
    </>
  );
}

function FavoriteContents({
  onProduct,
}: {
  onProduct: (item: Product) => void;
}) {
  const { favorites, toggleFavorite, productsByIds } = useShop();
  const { t, price, productText } = useShopLocale();
  if (favorites.length === 0)
    return (
      <p className="shop-panel-empty">
        {t("Нажмите на сердечко, чтобы сохранить товар.")}
      </p>
    );

  return (
    <ul className="shop-panel-list">
      {productsByIds(favorites).map((item) => (
        <li key={item.id} className="shop-panel-item">
          <img src={item.image} alt="" />
          <div>
            <button
              type="button"
              className="shop-text-link"
              onClick={() => onProduct(item)}
            >
              {productText(item).name}
            </button>
            <p>{price(item.price)}</p>
          </div>
          <button
            type="button"
            className="shop-icon"
            aria-label={t("Убрать из избранного: {name}", {
              name: productText(item).name,
            })}
            onClick={() => toggleFavorite(item.id)}
          >
            <Trash2 size={17} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function CompareContents({
  onProduct,
}: {
  onProduct: (item: Product) => void;
}) {
  const { compare, toggleCompare, productsByIds } = useShop();
  const { t, price, productText } = useShopLocale();
  const items = productsByIds(compare);
  if (items.length === 0)
    return (
      <p className="shop-panel-empty">
        {t("Откройте карточку товара и нажмите на значок весов.")}
      </p>
    );

  const rows = [
    { title: "Цена", value: (item: Product) => price(item.price) },
    { title: "Наличие", value: (item: Product) => t(stockLabel(item.stock)) },
    { title: "Бренд", value: (item: Product) => t(brandName(item.brand)) },
    {
      title: "Материал",
      value: (item: Product) => t(labelOf(MATERIALS, item.material) ?? "—"),
    },
    {
      title: "Цвета",
      value: (item: Product) =>
        item.colors.map(({ name }) => t(name)).join(", ") || "—",
    },
    {
      title: "Размеры, мм",
      value: (item: Product) =>
        item.sizes?.map((size) => size.replace("x", " × ")).join(", ") ?? "—",
    },
  ];

  return (
    <div
      className="shop-comparison"
      role="region"
      aria-label={t("Таблица характеристик")}
      tabIndex={0}
    >
      <table>
        <thead>
          <tr>
            <th scope="col">{t("Характеристики")}</th>
            {items.map((item) => (
              <th scope="col" key={item.id}>
                <img src={item.image} alt="" />
                <button
                  type="button"
                  className="shop-text-link"
                  onClick={() => onProduct(item)}
                >
                  {productText(item).name}
                </button>
                <button
                  type="button"
                  className="shop-icon"
                  aria-label={t("Убрать из сравнения: {name}", {
                    name: productText(item).name,
                  })}
                  onClick={() => toggleCompare(item.id)}
                >
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ title, value }) => (
            <tr key={title}>
              <th scope="row">{t(title)}</th>
              {items.map((item) => (
                <td key={item.id}>{value(item)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const PANEL_TITLES: Record<Panel, string> = {
  cart: "Корзина",
  favorites: "Избранное",
  compare: "Сравнение товаров",
};

export function ShopPanel({
  panel,
  onClose,
  onCloseAutoFocus,
  onProduct,
}: DialogActions & {
  panel: Panel | null;
  onProduct: (item: Product) => void;
}) {
  const { t } = useShopLocale();
  if (!panel) return null;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={`shop-dialog shop-panel ${panel === "compare" ? "shop-panel-wide" : ""}`}
        aria-describedby={undefined}
        closeLabel={t("Закрыть")}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="shop-dialog-title">
          {t(PANEL_TITLES[panel])}
        </DialogTitle>
        {panel === "cart" && <CartContents />}
        {panel === "favorites" && <FavoriteContents onProduct={onProduct} />}
        {panel === "compare" && <CompareContents onProduct={onProduct} />}
      </DialogContent>
    </Dialog>
  );
}
