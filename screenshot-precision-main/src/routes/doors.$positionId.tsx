import { createFileRoute } from "@tanstack/react-router";

import { DoorProductPage } from "@/components/shop/door-product-page";
import { Storefront } from "@/components/shop/storefront";
import { loadInitialCatalog } from "@/lib/catalog-loader";
import { applyCatalogChanges } from "@/lib/live-catalog";
import { ShopProvider } from "@/lib/shop-store";
import { STORE } from "@/lib/store-config";

// Static fallback keeps share previews meaningful even when live updates are unavailable.
const referencePositions = applyCatalogChanges([]).positions;

export const Route = createFileRoute("/doors/$positionId")({
  loader: () => loadInitialCatalog(),
  head: ({ params }) => {
    const item = referencePositions.find((candidate) => candidate.id === params.positionId);
    const title = item ? `${item.name} — ${STORE.name}` : `Каталог — ${STORE.name}`;
    const description = item
      ? `${item.name}. ${item.detail}. Изображение иллюстративное; цена и наличие уточняются в магазине.`
      : "Выберите модель и уточните наличие и комплект поставки у менеджера Berk Gapy.";
    return { meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ] };
  },
  component: DoorPositionRoute,
});

function DoorPositionRoute() {
  const { positionId } = Route.useParams();
  const initialCatalogChanges = Route.useLoaderData();
  return (
    <ShopProvider liveCatalog initialCatalogChanges={initialCatalogChanges}>
      <Storefront catalog={() => <DoorProductPage key={positionId} positionId={positionId} />} />
    </ShopProvider>
  );
}
