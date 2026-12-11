import { supabase } from "../../../lib/supabase";
import type { CatalogMetadata } from "../types/music.types";

export const catalogProvider = {
  async getCatalogMetadata(): Promise<CatalogMetadata> {
    const { data, error } = await supabase.functions.invoke("catalog", {
      body: { action: "metadata" },
    });

    if (error) {
      console.error("[CATALOG] Get metadata failed:", error);
      throw new Error("Impossible de récupérer les métadonnées du catalogue.");
    }

    return data.metadata as CatalogMetadata;
  },
};
