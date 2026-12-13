import { catalogProvider } from "../providers/catalogProvider";
import { audioProvider } from "../providers/audioProvider";

import type { GetGameTracksParams } from "../types/music.types";

export const musicService = {
  getCatalogMetadata: catalogProvider.getCatalogMetadata,

  getCatalogDisco: catalogProvider.getCatalogDisco,

  getGameTracks(params: GetGameTracksParams) {
    return catalogProvider.getGameTracks(params);
  },

  getPreviews: audioProvider.getPreviews,
};
