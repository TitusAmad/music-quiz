import { supabase } from "../../../lib/supabase";
import type { TrackGenre } from "../types/music.types";

export const catalogProvider = {
  async getAvailableGenres(): Promise<TrackGenre[]> {
    const { data, error } = await supabase.functions.invoke("catalog", {
      body: {},
    });

    if (error) {
      console.error("[CATALOG] Get genres failed:", error);
      throw new Error("Impossible de récupérer les genres.");
    }

    return data.genres as TrackGenre[];
  },
};
