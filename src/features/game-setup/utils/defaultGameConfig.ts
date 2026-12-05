import type { GameConfig, GameMode } from "../types/gameConfig";

export function getDefaultGameConfig(mode: GameMode): GameConfig {
  return {
    mode,
    questionCount: 20,
    genres: [],
    questionTypes: ["title", "artist", "releaseYear", "album"],
    timePerQuestion: 20,
    keepMusicUntilEnd: false,
  };
}
