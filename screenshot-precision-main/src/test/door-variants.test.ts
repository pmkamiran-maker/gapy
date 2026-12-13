import { describe, expect, it } from "vitest";
import { applyCatalogChanges, type CatalogChange } from "@/lib/live-catalog";
import { groupCatalogVariants } from "@/lib/door-variants";

describe("Door catalog variant grouping", () => {
  it("groups only variants belonging to the source workbook model", () => {
    const positions = applyCatalogChanges([]).positions;
    const ids = groupCatalogVariants(positions, "excel-11").map((entry) => entry.id);
    expect(ids).toEqual(["excel-11", "excel-13"]);
    expect(groupCatalogVariants(positions, "excel-15").map((entry) => entry.id))
      .toEqual(["excel-15", "excel-17"]);
  });

  it("respects hidden variants and never reintroduces them into a product page", () => {
    const hidden: CatalogChange[] = [{id:"excel-13",hidden:true,patch:{}}];
    const positions = applyCatalogChanges(hidden).positions;
    expect(groupCatalogVariants(positions, "excel-11").map((entry) => entry.id))
      .toEqual(["excel-11"]);
    expect(groupCatalogVariants(positions, "excel-13")).toEqual([]);
  });

  it("keeps manually added products separate instead of grouping by name", () => {
    const positions = applyCatalogChanges([]).positions;
    const invented = { ...positions[0]!, id: "item-12345678-1234-1234-1234-123456789abc" };
    expect(groupCatalogVariants([...positions, invented], invented.id))
      .toEqual([invented]);
  });
}
