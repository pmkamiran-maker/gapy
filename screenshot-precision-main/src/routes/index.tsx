import { shopMetadata } from "@/lib/shop-locale";
import { createFileRoute } from "@tanstack/react-router";

import { Storefront } from "@/components/shop/storefront";
import { ShopProvider } from "@/lib/shop-store";
import { loadInitialCatalog } from "@/lib/catalog-loader";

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
  loader: () => loadInitialCatalog(),
  component: Index,
});

function Index() {
  const initialCatalogChanges = Route.useLoaderData();
  return (
    <ShopProvider liveCatalog initialCatalogChanges={initialCatalogChanges}>
      <Storefront />
    </ShopProvider>
  );
}
