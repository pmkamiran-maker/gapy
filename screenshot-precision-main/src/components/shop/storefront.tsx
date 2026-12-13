import { useEffect, useRef, useState, type ReactNode } from "react";
import { Heart, Menu, Search, Scale, ShoppingBag, UserRound, X, ArrowUpRight } from "lucide-react";
import { Toaster } from "sonner";

import { useShopLocale } from "@/lib/shop-locale";
import { useShop } from "@/lib/shop-store";
import { STORE } from "@/lib/store-config";
import type { Product } from "@/data/catalog";
import { LanguagePicker } from "./language-picker";
import { CinematicHero } from "./cinematic-hero";
import { FeaturedDoors } from "./featured-doors";
import { DoorFinder } from "./door-finder";
import { BerkServices } from "./berk-services";
import { BrandStory } from "./brand-story";
import { ProductDetails, ShopPanel, type Panel } from "./shop-dialogs";

const words = {
  ru: {
    catalog: "Каталог", collections: "Коллекции", finder: "Подобрать дверь",
    services: "Услуги", about: "Философия", contact: "Связаться",
    menu: "Меню", close: "Закрыть меню",
    note: "Двери и фурнитура для вашего пространства.",
  },
  tk: {
    catalog: "Katalog", collections: "Toplumlar", finder: "Gapy saýlamak",
    services: "Hyzmatlar", about: "Biziň pikirimiz", contact: "Habarlaşmak",
    menu: "Menýu", close: "Menýuny ýap",
    note: "Giňişligiňiz üçin gapylar we esbaplar.",
  },
  en: {
    catalog: "Catalog", collections: "Collections", finder: "Find a door",
    services: "Services", about: "Our approach", contact: "Contact",
    menu: "Menu", close: "Close menu",
    note: "Doors and hardware for your space.",
  },
} as const;

function Brand() {
  const { t } = useShopLocale();
  return (
    <a href="/" className="shop-brand" aria-label={t("На главную") + " — Berk Gapy"}>
      <span className="berk-wordmark">
        BERK GAPY
        <small>ARCHITECTURAL DOORS</small>
      </span>
    </a>
  );
}

export function Storefront({
  catalog,
}: {
  catalog?: (openProduct: (product: Product) => void) => ReactNode;
}) {
  const { cartCount, favorites, compare } = useShop();
  const { locale, t } = useShopLocale();
  const c = words[locale];
  const [panel, setPanel] = useState<Panel | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const switchingDialog = useRef(false);

  const navLinks = [
    { href: "/doors", label: c.catalog },
    { href: catalog ? "/#berk-collections" : "#berk-collections", label: c.collections },
    { href: catalog ? "/#berk-finder" : "#berk-finder", label: c.finder },
    { href: catalog ? "/#services" : "#services", label: c.services },
    { href: catalog ? "/#berk-story" : "#berk-story", label: c.about },
  ];

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  function openProduct(value: Product) {
    switchingDialog.current = panel !== null;
    if (!panel) previousFocus.current = document.activeElement as HTMLElement;
    setPanel(null);
    setProduct(value);
  }

  function openPanel(value: Panel) {
    switchingDialog.current = false;
    previousFocus.current = document.activeElement as HTMLElement;
    setMenuOpen(false);
    setPanel(value);
  }

  function restoreFocus(event: Event) {
    event.preventDefault();
    if (previousFocus.current?.isConnected) previousFocus.current.focus();
    else mainRef.current?.focus();
  }

  return (
    <div className={catalog ? "shop shop--architectural" : "shop shop--architectural shop--home"} id="top">
      <a className="shop-skip" href="#storefront-main">{t("Перейти к содержимому")}</a>
      <header className="shop-header" ref={headerRef}>
        <div className="shop-wrap shop-header-row">
          <Brand />
          <nav
            className={menuOpen ? "shop-nav shop-nav--open" : "shop-nav"}
            id="berk-primary-navigation"
            aria-label={t("Основное меню")}
          >
            {navLinks.map((link) => (
              <a key={link.href} href={link.href} onClick={() => setMenuOpen(false)}>
                {link.label}
              </a>
            ))}
            {menuOpen && (
              <div className="berk-mobile-tools">
                <button type="button" onClick={() => openPanel("favorites")}>
                  <Heart size={19} aria-hidden="true" /> {t("Избранное")} {favorites.length || ""}
                </button>
                <button type="button" onClick={() => openPanel("compare")}>
                  <Scale size={19} aria-hidden="true" /> {t("Сравнение")} {compare.length || ""}
                </button>
                <a href="/login" onClick={() => setMenuOpen(false)}>
                  <UserRound size={19} aria-hidden="true" /> {t("Аккаунт")}
                </a>
                <a href="/doors#door-search" onClick={() => setMenuOpen(false)}>
                  <Search size={19} aria-hidden="true" /> {t("Поиск по каталогу")}
                </a>
              </div>
            )}
          </nav>
          <div className="shop-header-actions">
            <LanguagePicker />
            <a className="shop-icon berk-search-icon" href="/doors#door-search" aria-label={t("Поиск по каталогу")}>
              <Search size={20} strokeWidth={1.65} aria-hidden="true" />
            </a>
            <button type="button" className="shop-icon berk-utility-icon" aria-label={t("Избранное")} onClick={() => openPanel("favorites")}>
              <Heart size={20} strokeWidth={1.65} aria-hidden="true" />
              {favorites.length > 0 && <span className="shop-count">{favorites.length}</span>}
            </button>
            <button type="button" className="shop-icon berk-utility-icon" aria-label={t("Сравнение")} onClick={() => openPanel("compare")}>
              <Scale size={20} strokeWidth={1.65} aria-hidden="true" />
              {compare.length > 0 && <span className="shop-count">{compare.length}</span>}
            </button>
            <button type="button" className="shop-icon shop-header-cart" aria-label={t("Корзина")} onClick={() => openPanel("cart")}>
              <ShoppingBag size={20} strokeWidth={1.65} aria-hidden="true" />
              {cartCount > 0 && <span className="shop-count">{cartCount}</span>}
            </button>
            <button
              type="button"
              className="shop-icon berk-nav-toggle"
              aria-label={menuOpen ? c.close : c.menu}
              aria-expanded={menuOpen}
              aria-controls="berk-primary-navigation"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={23} strokeWidth={1.6} aria-hidden="true" /> : <Menu size={23} strokeWidth={1.6} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>
      <main id="storefront-main" ref={mainRef} tabIndex={-1}>
        {catalog ? catalog(openProduct) : (
          <>
            <CinematicHero />
            <FeaturedDoors />
            <DoorFinder />
            <BerkServices />
            <BrandStory />
          </>
        )}
      </main>
      <footer className="shop-footer" id="berk-footer">
        <div className="shop-wrap berk-footer-grid">
          <div className="berk-footer-lead">
            <Brand />
            <p>{c.note}</p>
            <span>ASHGABAT / BERK GAPY</span>
          </div>
          <div className="berk-footer-links">
            <strong>{c.catalog}</strong>
            <a href="/doors">{c.catalog} <ArrowUpRight size={14} aria-hidden="true" /></a>
            <a href="/#berk-collections">{c.collections}</a>
            <a href="/#berk-finder">{c.finder}</a>
          </div>
          <div className="berk-footer-links">
            <strong>{c.services}</strong>
            <a href="/#services">{c.services}</a>
            <a href="/#berk-story">{c.about}</a>
          </div>
          <address className="shop-contact berk-footer-contact">
            <strong>{c.contact}</strong>
            <span>{t("Ашхабад")}</span>
            {STORE.hours && <span>{t(STORE.hours)}</span>}
            {STORE.phone && <a href={"tel:" + STORE.phone.replace(/[^+\d]/g, "")}>{STORE.phone}</a>}
          </address>
        </div>
        <div className="shop-wrap berk-footer-bottom">
          <span>© {new Date().getFullYear()} BERK GAPY</span>
          <span>ARCHITECTURAL MINIMALISM</span>
        </div>
      </footer>
      <ShopPanel
        panel={panel}
        onClose={() => setPanel(null)}
        onProduct={openProduct}
        onCloseAutoFocus={(event) => {
          if (switchingDialog.current) event.preventDefault();
          else restoreFocus(event);
        }}
      />
      <ProductDetails key={product?.id} product={product} onClose={() => setProduct(null)} onCloseAutoFocus={restoreFocus} />
      <Toaster position="bottom-center" closeButton containerAriaLabel={t("Уведомления")} toastOptions={{ closeButtonAriaLabel: t("Закрыть") }} />
    </div>
  );
}
