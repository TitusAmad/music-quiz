import { supabase } from "../../../lib/supabase";

import type {
  GetPreviewsParams,
  GetPreviewsResult,
} from "../types/audio.types";

export const audioProvider = {
  async getPreviews(params: GetPreviewsParams): Promise<GetPreviewsResult> {
    const { data, error } = await supabase.functions.invoke("audio", {
      body: {
        action: "getPreviews",
        tracks: params.tracks,
        startIndex: params.startIndex,
        endIndex: params.endIndex,
      },
    });

    if (error) {
      console.error("[AUDIO] Get previews failed:", error);

      throw new Error("Impossible de récupérer les previews audio.");
    }

    return data as GetPreviewsResult;
  },
};
