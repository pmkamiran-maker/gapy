import { createServerFn } from "@tanstack/react-start";

import { readCatalogChanges } from "@/lib/live-catalog";
import type { PublicSupabaseConfig } from "@/lib/supabase-config";

export const loadInitialCatalog = createServerFn({ method: "GET" }).handler(
  async ({ context }) => {
    const { gapyCatalogSupabase } = (context ?? {}) as {
      gapyCatalogSupabase?: PublicSupabaseConfig | null;
    };
    if (gapyCatalogSupabase === null) return [];
    if (!gapyCatalogSupabase) return null;
    try {
      return await readCatalogChanges(gapyCatalogSupabase);
    } catch {
      return null;
    }
  },
);
