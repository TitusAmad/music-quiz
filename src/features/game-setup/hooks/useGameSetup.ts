import { useState } from "react";

import type { GameConfig, GameMode } from "../types/gameConfig";

import { getDefaultGameConfig } from "../utils/defaultGameConfig";

import { validateGameConfig } from "../utils/validateGameConfig";

import { musicService } from "../../music/services/musicService";

export function useGameSetup(mode: GameMode) {
  const [config, setConfig] = useState<GameConfig>(() =>
    getDefaultGameConfig(mode),
  );

  const tracks = musicService.getAllTracks();

  const errors = validateGameConfig(config, tracks);

  function updateConfig(updates: Partial<GameConfig>) {
    setConfig((previous) => ({
      ...previous,
      ...updates,
    }));
  }

  function toggleGenre(genre: string) {
    setConfig((previous) => ({
      ...previous,
      genres: previous.genres.includes(genre)
        ? previous.genres.filter((item) => item !== genre)
        : [...previous.genres, genre],
    }));
  }

  function toggleQuestionType(type: GameConfig["questionTypes"][number]) {
    setConfig((previous) => ({
      ...previous,
      questionTypes: previous.questionTypes.includes(type)
        ? previous.questionTypes.filter((item) => item !== type)
        : [...previous.questionTypes, type],
    }));
  }

  return {
    config,
    errors,
    isValid: errors.length === 0,
    updateConfig,
    toggleGenre,
    toggleQuestionType,
  };
}
