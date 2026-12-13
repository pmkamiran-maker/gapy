import { workbookDoors } from "@/data/workbook-doors";
import type { CatalogPosition } from "@/lib/live-catalog";

/**
 * Group only source-confirmed workbook variants. Database additions without
 * a workbook model remain standalone rather than being merged by similar names.
 */
export function groupCatalogVariants(
  positions: CatalogPosition[],
  positionId: string,
): CatalogPosition[] {
  const byId = new Map(positions.map((position) => [position.id, position]));
  const selected = byId.get(positionId);
  if (!selected) return [];

  const family = workbookDoors.find((door) =>
    door.variants.some((variant) => `excel-${variant.row}` === positionId),
  );
  if (!family) return [selected];

  return family.variants
    .map((variant) => byId.get(`excel-${variant.row}`))
    .filter((position): position is CatalogPosition => !!position);
}
