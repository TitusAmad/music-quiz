import { useState, useCallback, useMemo } from "react";

import type {
  GameConfig,
  GameMode,
  AnswerType,
  EndType,
  MusicPlaying,
  EliminationType,
} from "../types/gameConfig";
import type {
  GameDifficulty,
  GameSetupMode,
  ResolvedGameSettings,
} from "../types/gameProfile";
import type { CatalogMetadata } from "../../music/types/music.types";

import { gameProfiles } from "../utils/gameProfiles";
import { getDefaultGameConfig } from "../utils/defaultGameConfig";
import { validateGameConfig } from "../utils/validateGameConfig";

export function useGameSetup(mode: GameMode, metadata: CatalogMetadata | null) {
  const [config, setConfig] = useState<GameConfig>(() =>
    getDefaultGameConfig(mode),
  );

  // Bornes sélectionnables selon les genres choisis
  const selectableYearRange = useMemo(() => {
    const catalogRange = metadata?.yearRange;

    if (!catalogRange) {
      return null;
    }

    if (config.genreIds.length === 0) {
      return catalogRange;
    }

    const selectedGenres = metadata.genres.filter((genre) =>
      config.genreIds.includes(genre.id),
    );

    const availableYears = selectedGenres.flatMap(
      (genre) => genre.availableYears,
    );

    if (availableYears.length === 0) {
      return catalogRange;
    }

    return {
      min: Math.min(...availableYears),
      max: Math.max(...availableYears),
    };
  }, [metadata, config.genreIds]);

  // Genres indisponibles selon la période sélectionnée
  const unavailableGenreIds = useMemo(() => {
    if (!metadata) {
      return [];
    }

    const { min, max } = config.yearRange;

    return metadata.genres
      .filter((genre) => {
        return !genre.availableYears.some((year) => year >= min && year <= max);
      })
      .map((genre) => genre.id);
  }, [metadata, config.yearRange]);

  // Validation
  const errors = validateGameConfig(config);

  // Mise à jour générique de la configuration
  const updateConfig = useCallback((updates: Partial<GameConfig>) => {
    setConfig((previous) => ({
      ...previous,
      ...updates,
    }));
  }, []);

  // Changement du type de réponse
  const setAnswerType = useCallback((answerType: AnswerType) => {
    setConfig((previous) => ({
      ...previous,
      answerType,
    }));
  }, []);

  //Changement de la condition de fin de question
  const setEndType = useCallback((endType: EndType) => {
    setConfig((previous) => ({
      ...previous,
      endType,
    }));
  }, []);

  //Changement de la condition d'élimination
  const setEliminationType = useCallback((eliminationType: EliminationType) => {
    setConfig((previous) => ({
      ...previous,
      eliminationType,
    }));
  }, []);

  //Changement du mode d'écoute de la musique
  const setMusicPlaying = useCallback((musicPlaying: MusicPlaying) => {
    setConfig((previous) => ({
      ...previous,
      musicPlaying,
    }));
  }, []);

  // Mise à jour de la période musicale
  const updateYearRange = useCallback(
    (range: [number, number]) => {
      setConfig((previous) => {
        if (!selectableYearRange) {
          return previous;
        }

        const clamp = (year: number) =>
          Math.min(
            selectableYearRange.max,
            Math.max(selectableYearRange.min, year),
          );

        return {
          ...previous,
          yearRange: {
            min: clamp(range[0]),
            max: clamp(range[1]),
          },
        };
      });
    },
    [selectableYearRange],
  );

  // Changement du mode de configuration
  const setSetupMode = useCallback((setupMode: GameSetupMode) => {
    setConfig((previous) => {
      if (setupMode === "manual") {
        const manualProfile = gameProfiles.manual;

        return {
          ...previous,
          setupMode: "manual",
          profile: "manual",
          questionCount: manualProfile.questionCount,
          questionTypes: [...manualProfile.questionTypes],
          timePerQuestion: manualProfile.timePerQuestion,
          nbrRetries: manualProfile.nbrRetries,
          maxFails: manualProfile.maxFails,
        };
      }

      const profile: GameDifficulty =
        previous.profile === "manual" ? "normal" : previous.profile;

      const profileConfig = gameProfiles[profile];

      return {
        ...previous,
        setupMode: "preset",
        profile,
        questionCount: profileConfig.questionCount,
        questionTypes: [...profileConfig.questionTypes],
        timePerQuestion: profileConfig.timePerQuestion,
        nbrRetries: profileConfig.nbrRetries,
        maxFails: profileConfig.maxFails,
      };
    });
  }, []);

  // Changement du profil prédéfini
  const setProfile = useCallback((profile: GameDifficulty) => {
    const profileConfig = gameProfiles[profile];

    setConfig((previous) => ({
      ...previous,
      profile,
      questionCount: profileConfig.questionCount,
      questionTypes: [...profileConfig.questionTypes],
      timePerQuestion: profileConfig.timePerQuestion,
      nbrRetries: profileConfig.nbrRetries,
      maxFails: profileConfig.maxFails,
    }));
  }, []);

  // Résolution des paramètres métier
  const resolvedSettings = useMemo<ResolvedGameSettings>(() => {
    const profileConfig = gameProfiles[config.profile];

    return {
      ...profileConfig,
      questionTypes:
        config.setupMode === "manual"
          ? config.questionTypes
          : profileConfig.questionTypes,

      questionCount:
        config.setupMode === "manual"
          ? config.questionCount
          : profileConfig.questionCount,

      timePerQuestion:
        config.setupMode === "manual"
          ? config.timePerQuestion
          : profileConfig.timePerQuestion,

      nbrRetries:
        config.setupMode === "manual"
          ? config.nbrRetries
          : profileConfig.nbrRetries,

      maxFails:
        config.setupMode === "manual"
          ? config.maxFails
          : profileConfig.maxFails,

      diversityRates: profileConfig.diversityRates,
      distractorStrategy: profileConfig.distractorStrategy,
      allowFallback: profileConfig.allowFallback,
    };
  }, [config]);

  // Gestion des genres et synchronisation avec la période

  const toggleGenre = useCallback(
    (genreId: number) => {
      setConfig((previous) => {
        const isSelected = previous.genreIds.includes(genreId);

        const nextGenreIds = isSelected
          ? previous.genreIds.filter((id) => id !== genreId)
          : [...previous.genreIds, genreId];

        const catalogRange = metadata?.yearRange;

        if (!metadata || !catalogRange) {
          return {
            ...previous,
            genreIds: nextGenreIds,
          };
        }

        const selectedYears = metadata.genres
          .filter((genre) => nextGenreIds.includes(genre.id))
          .flatMap((genre) => genre.availableYears);

        if (selectedYears.length === 0) {
          return {
            ...previous,
            genreIds: nextGenreIds,
            yearRange: {
              ...catalogRange,
            },
          };
        }

        const minYear = Math.min(...selectedYears);
        const maxYear = Math.max(...selectedYears);

        const clamp = (year: number) =>
          Math.min(maxYear, Math.max(minYear, year));

        const nextYearRange = isSelected
          ? {
              min: clamp(previous.yearRange.min),
              max: clamp(previous.yearRange.max),
            }
          : {
              min: Math.min(previous.yearRange.min, minYear),
              max: Math.max(previous.yearRange.max, maxYear),
            };

        return {
          ...previous,
          genreIds: nextGenreIds,
          yearRange: nextYearRange,
        };
      });
    },
    [metadata],
  );

  // Gestion des types de questions
  const toggleQuestionType = useCallback(
    (type: GameConfig["questionTypes"][number]) => {
      setConfig((previous) => ({
        ...previous,
        questionTypes: previous.questionTypes.includes(type)
          ? previous.questionTypes.filter((item) => item !== type)
          : [...previous.questionTypes, type],
      }));
    },
    [],
  );

  return {
    config,
    resolvedSettings,
    selectableYearRange,
    unavailableGenreIds,
    errors,
    isValid: errors.length === 0,
    updateConfig,
    setAnswerType,
    setEndType,
    setEliminationType,
    setMusicPlaying,
    setSetupMode,
    setProfile,
    updateYearRange,
    toggleGenre,
    toggleQuestionType,
  };
}
