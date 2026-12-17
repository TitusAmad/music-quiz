import type { GameProfile, GameProfileConfig } from "../types/gameProfile";

export const gameProfiles: Record<GameProfile, GameProfileConfig> = {
  manual: {
    questionCount: 20,
    timePerQuestion: 20,
    nbrRetries: 3,
    maxFails: 3,

    questionTypes: ["title", "artist", "releaseYear", "album"],

    diversityRates: {
      track: 0.6,
      artist: 0.6,
      album: 0.6,
      releaseYear: 0.6,
    },

    distractorStrategy: "selectedGenres",
    allowFallback: true,
  },

  easy: {
    questionCount: 10,
    timePerQuestion: 30,
    nbrRetries: 3,
    maxFails: 3,
    questionTypes: ["title", "artist", "album"],

    diversityRates: {
      track: 0.5,
      artist: 0.5,
      album: 0.5,
      releaseYear: 0.5,
    },

    distractorStrategy: "global",
    allowFallback: true,
  },

  normal: {
    questionCount: 20,
    timePerQuestion: 20,
    nbrRetries: 2,
    maxFails: 3,
    questionTypes: ["title", "artist", "releaseYear", "album"],

    diversityRates: {
      track: 0.6,
      artist: 0.6,
      album: 0.6,
      releaseYear: 0.6,
    },

    distractorStrategy: "selectedGenres",
    allowFallback: true,
  },

  expert: {
    questionCount: 30,
    timePerQuestion: 10,
    nbrRetries: 2,
    maxFails: 2,
    questionTypes: ["title", "releaseYear", "album"],

    diversityRates: {
      track: 0.75,
      artist: 0.75,
      album: 0.75,
      releaseYear: 0.75,
    },

    distractorStrategy: "sameGenre",
    allowFallback: false,
  },
};
