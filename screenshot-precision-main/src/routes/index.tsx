import { shopMetadata } from "@/lib/shop-locale";
import { createFileRoute } from "@tanstack/react-router";

import { Storefront } from "@/components/shop/storefront";
import { ShopProvider } from "@/lib/shop-store";

const title = "Berk Gapy — двери и фурнитура в Ашхабаде";
const description =
  "Межкомнатные и входные двери, ручки и комплектующие. Подберите модель, сравните варианты и рассчитайте стоимость комплекта.";

export const Route = createFileRoute("/")({
  head: () => ({
    links: [{ rel: "preload", href: "/media/berk-gapy-poster.webp", as: "image" }],
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <ShopProvider liveCatalog>
      <Storefront />
    </ShopProvider>
  );
}
