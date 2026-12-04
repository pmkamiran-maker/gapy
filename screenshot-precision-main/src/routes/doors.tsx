import { createFileRoute } from "@tanstack/react-router";

import { Storefront } from "@/components/shop/storefront";
import {
  DoorCatalog,
  DOOR_CATALOG_TITLE,
} from "@/components/shop/door-catalog";
import { loadInitialCatalog } from "@/lib/catalog-loader";
import { ShopProvider } from "@/lib/shop-store";
import { STORE } from "@/lib/store-config";

export const Route = createFileRoute("/doors")({
  validateSearch: (search: Record<string, unknown>) =>
    ({
      category:
        search["category"] === "wood" ||
        search["category"] === "steel" ||
        search["category"] === "hardware"
          ? search["category"]
          : undefined,
    }) as { category: "wood" | "steel" | "hardware" | undefined },
  head: () => ({ meta: [{ title: `${DOOR_CATALOG_TITLE} — ${STORE.name}` }] }),
  loader: () => loadInitialCatalog(),
  component: Doors,
});

function Doors() {
  const { category } = Route.useSearch();
  const initialCatalogChanges = Route.useLoaderData();
  return (
    <ShopProvider liveCatalog initialCatalogChanges={initialCatalogChanges}>
      <Storefront
        catalog={(openProduct) => (
          <DoorCatalog
            key={category}
            initialCategory={category ?? "all"}
            onProduct={openProduct}
          />
        )}
      />
    </ShopProvider>
  );
}
