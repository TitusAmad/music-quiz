import { useEffect, useState } from "react";

import type { GameMode } from "../types/gameConfig";
import type { GameDifficulty } from "../types/gameProfile";
import type { CatalogMetadata } from "../../music/types/music.types";

import { useGameSetup } from "../hooks/useGameSetup";
import { musicService } from "../../music/services/musicService";

import GameSetupModeSelector from "./GameSetupModeSelector";
import GameProfileSelector from "./GameProfileSelector";
import { GAME_SETUP_OPTIONS } from "../utils/defaultGameConfig";

import QuestionCountSelector from "./QuestionCountSelector";
import GenreSelector from "./GenreSelector";
import QuestionTypeSelector from "./QuestionTypeSelector";
import MusicPlaySelector from "./MusicPlaySelector";
import YearRangeSelector from "./YearRangeSelector";

interface Props {
  mode: GameMode;
  onSubmit: (config: ReturnType<typeof useGameSetup>["config"]) => void;
}

export default function GameSetupForm({ mode, onSubmit }: Props) {
  // Etats
  const [metadata, setMetadata] = useState<CatalogMetadata | null>(null);
  const [metadataLoading, setMetadataLoading] = useState(true);
  const [metadataError, setMetadataError] = useState<string | null>(null);

  const {
    config,
    errors,
    isValid,
    updateConfig,
    updateYearRange,
    setSetupMode,
    setProfile,
    toggleGenre,
    toggleQuestionType,
    unavailableGenreIds,
    selectableYearRange,
  } = useGameSetup(mode, metadata);

  useEffect(() => {
    let isMounted = true;

    async function loadMetadata() {
      try {
        setMetadataLoading(true);
        setMetadataError(null);

        const catalogMetadata = await musicService.getCatalogMetadata();

        if (isMounted) {
          setMetadata(catalogMetadata);

          if (catalogMetadata.yearRange) {
            updateConfig({
              yearRange: catalogMetadata.yearRange,
            });
          }
        }
      } catch (error) {
        console.error("[GAME SETUP] Loading metadata failed:", error);

        if (isMounted) {
          setMetadataError(
            "Impossible de charger les métadonnées du catalogue.",
          );
        }
      } finally {
        if (isMounted) {
          setMetadataLoading(false);
        }
      }
    }

    loadMetadata();

    return () => {
      isMounted = false;
    };
  }, [updateConfig]);

  const canSubmit =
    isValid &&
    !metadataLoading &&
    !metadataError &&
    Boolean(metadata?.yearRange);

  const genres = metadata?.genres ?? [];

  return (
    <div className="max-w-2xl mx-auto bg-[#171721] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-white">
          Configuration de la partie
        </h2>

        <p className="text-gray-400 mt-2">Personnalise ta prochaine partie.</p>
      </div>

      {/* Paramètres indépendants du mode */}
      {metadataLoading ? (
        <p className="text-gray-400 text-sm">Chargement du catalogue...</p>
      ) : metadataError ? (
        <p className="text-red-400 text-sm">{metadataError}</p>
      ) : (
        <>
          <GenreSelector
            genres={genres}
            selectedGenreIds={config.genreIds}
            unavailableGenreIds={unavailableGenreIds}
            onToggle={toggleGenre}
          />

          {metadata?.yearRange && selectableYearRange ? (
            <YearRangeSelector
              key={`${selectableYearRange.min}-${selectableYearRange.max}`}
              minYear={metadata.yearRange.min}
              maxYear={metadata.yearRange.max}
              selectableMinYear={selectableYearRange.min}
              selectableMaxYear={selectableYearRange.max}
              value={[config.yearRange.min, config.yearRange.max]}
              onChange={updateYearRange}
            />
          ) : (
            <p className="text-gray-400 text-sm">
              Aucune année disponible dans le catalogue.
            </p>
          )}
        </>
      )}

      {/* Mode de configuration */}
      <GameSetupModeSelector value={config.setupMode} onChange={setSetupMode} />

      {/* Paramètres dépendants du mode */}
      {config.setupMode === "manual" ? (
        <>
          <QuestionCountSelector
            value={config.questionCount}
            onChange={(value) => updateConfig({ questionCount: value })}
          />

          <QuestionTypeSelector
            selectedTypes={config.questionTypes}
            onToggle={toggleQuestionType}
          />

          <section>
            <h3 className="text-white font-semibold mb-3">
              Temps par question
            </h3>

            <div className="grid grid-cols-4 gap-3">
              {GAME_SETUP_OPTIONS.questionTimes.map((time) => (
                <button
                  key={time}
                  type="button"
                  onClick={() => updateConfig({ timePerQuestion: time })}
                  className={`rounded-xl py-3 border transition ${
                    config.timePerQuestion === time
                      ? "bg-purple-600 border-purple-500 text-white"
                      : "bg-[#171721] border-white/10 text-gray-400"
                  }`}
                >
                  {time}s
                </button>
              ))}
            </div>
          </section>
        </>
      ) : (
        <GameProfileSelector
          profile={config.profile as GameDifficulty}
          questionCount={config.questionCount}
          timePerQuestion={config.timePerQuestion}
          onProfileChange={setProfile}
          onQuestionCountChange={(value) =>
            updateConfig({ questionCount: value })
          }
          onTimePerQuestionChange={(value) =>
            updateConfig({ timePerQuestion: value })
          }
        />
      )}

      {/* Paramètre indépendant du mode */}
      <MusicPlaySelector
        value={config.keepMusicUntilEnd}
        onChange={(value) => updateConfig({ keepMusicUntilEnd: value })}
      />

      {/* Erreurs */}
      {errors.length > 0 && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
          <p className="text-red-400 font-semibold mb-2">
            Configuration invalide
          </p>

          <ul className="text-sm text-red-300 space-y-1">
            {errors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Soumission */}
      <button
        type="button"
        disabled={!canSubmit}
        onClick={() => onSubmit(config)}
        className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold rounded-xl py-4 transition"
      >
        Lancer la partie
      </button>
    </div>
  );
}
