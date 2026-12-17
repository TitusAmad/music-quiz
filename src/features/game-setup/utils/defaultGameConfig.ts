import type { GameConfig, GameMode } from "../types/gameConfig";

// Valeurs disponibles dans les sélecteurs
export const GAME_SETUP_OPTIONS = {
  questionCounts: [10, 20, 30, 40, 50, 75, 100],
  questionTimes: [5, 10, 15, 20, 30],
  questionRetries: [1, 2, 3, 4, 5],
  questionFails: [1, 2, 3, 4, 5],
} as const;

// Valeurs initiales du mode manuel
export const GAME_SETUP_DEFAULTS = {
  questionCount: 20,
  timePerQuestion: 20,
  nbrRetries: 3,
  maxFails: 3,
} as const;

export function getDefaultGameConfig(mode: GameMode): GameConfig {
  return {
    mode,
    answerType: "qcm",
    endType: "classic",
    eliminationType: "none",
    setupMode: "preset",
    profile: "normal",
    questionCount: GAME_SETUP_DEFAULTS.questionCount,
    questionBonus: 0,
    genreIds: [],
    yearRange: {
      min: 0,
      max: 0,
    },
    questionTypes: ["title", "artist", "releaseYear", "album"],
    timePerQuestion: GAME_SETUP_DEFAULTS.timePerQuestion,
    nbrRetries: GAME_SETUP_DEFAULTS.nbrRetries,
    maxFails: GAME_SETUP_DEFAULTS.maxFails,
    musicPlaying: "auto",
  };
}
