import { supabase } from "../../../lib/supabase";

import type {
  CatalogMetadata,
  CatalogDisco,
  GetGameTracksParams,
  GameTracksResult,
} from "../types/music.types";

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

  async getCatalogDisco(): Promise<CatalogDisco> {
    const { data, error } = await supabase.functions.invoke("catalog", {
      body: { action: "disco" },
    });

    if (error) {
      console.error("[CATALOG] Get Disco failed:", error);
      throw new Error("Impossible de récupérer la disco du catalogue.");
    }

    return data.disco as CatalogDisco;
  },

  async getGameTracks(params: GetGameTracksParams): Promise<GameTracksResult> {
    const { data, error } = await supabase.functions.invoke("catalog", {
      body: {
        action: "game_tracks",
        genreIds: params.genreIds,
        yearRange: params.yearRange,
        questionCount: params.questionCount,
      },
    });

    if (error) {
      console.error("[CATALOG] Get game tracks failed:", error);

      throw new Error("Impossible de récupérer les morceaux de la partie.");
    }

    if (!data?.result) {
      console.error("[CATALOG] Invalid game tracks response:", data);

      throw new Error("Réponse invalide lors de la récupération des morceaux.");
    }

    return data.result as GameTracksResult;
  },
};
