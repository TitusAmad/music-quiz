import { useEffect, useState } from "react";

import type { GameMode } from "../types/gameConfig";
import type { CatalogMetadata } from "../../music/types/music.types";

import { useGameSetup } from "../hooks/useGameSetup";
import { musicService } from "../../music/services/musicService";

import GameSetupNavigation, {
  type SetupSection,
} from "./navigation/GameSetupNavigation";

import GameSetupMusicSection from "./sections/Music/GameSetupMusicSection";
import GameSetupConfigurationSection from "./sections/Configuration/GameSetupConfigurationSection";
import GameSetupExperienceSection from "./sections/Experience/GameSetupExperienceSection";

import GameSetupFooter from "./GameSetupFooter";

interface Props {
  mode: GameMode;
  onSubmit: (config: ReturnType<typeof useGameSetup>["config"]) => void;
}

export default function GameSetupForm({ mode, onSubmit }: Props) {
  // Navigation
  const [activeSection, setActiveSection] = useState<SetupSection>("music");

  // Catalogue
  const [metadata, setMetadata] = useState<CatalogMetadata | null>(null);
  const [metadataLoading, setMetadataLoading] = useState(true);
  const [metadataError, setMetadataError] = useState<string | null>(null);

  // Game setup
  const {
    config,
    errors,
    isValid,
    updateConfig,
    setMusicPlaying,
    setAnswerType,
    setEndType,
    setEliminationType,
    setSetupMode,
    setProfile,
    updateYearRange,
    toggleGenre,
    toggleQuestionType,
    unavailableGenreIds,
    selectableYearRange,
  } = useGameSetup(mode, metadata);

  // Load music catalog metadata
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

  // Global validation
  const canSubmit =
    isValid &&
    !metadataLoading &&
    !metadataError &&
    Boolean(metadata?.yearRange);

  return (
    <div className="max-w-2xl mx-auto bg-[#171721] border border-white/10 rounded-2xl p-6 sm:p-8">
      {/* Header */}
      <header className="mb-8">
        <h2 className="text-2xl font-bold text-white">
          Configuration de la partie
        </h2>

        <p className="text-gray-400 mt-2">Personnalise ta prochaine partie.</p>
      </header>

      {/* Navigation */}
      <div className="mb-8">
        <GameSetupNavigation
          activeSection={activeSection}
          onChange={setActiveSection}
        />
      </div>

      {/* Active section */}
      <div className="min-h-[62.5]">
        {activeSection === "music" && (
          <GameSetupMusicSection
            metadata={metadata}
            metadataLoading={metadataLoading}
            metadataError={metadataError}
            selectedGenreIds={config.genreIds}
            unavailableGenreIds={unavailableGenreIds}
            selectableYearRange={selectableYearRange}
            yearRange={[config.yearRange.min, config.yearRange.max]}
            onToggleGenre={toggleGenre}
            onUpdateYearRange={updateYearRange}
          />
        )}

        {activeSection === "configuration" && (
          <GameSetupConfigurationSection
            config={config}
            onSetupModeChange={setSetupMode}
            onProfileChange={setProfile}
            onQuestionCountChange={(value) =>
              updateConfig({ questionCount: value })
            }
            onQuestionTypeToggle={toggleQuestionType}
            onTimePerQuestionChange={(value) =>
              updateConfig({ timePerQuestion: value })
            }
            onRetriesPerQuestionChange={(value) =>
              updateConfig({ nbrRetries: value })
            }
            onFailsPerQuestionChange={(value) =>
              updateConfig({ maxFails: value })
            }
          />
        )}

        {activeSection === "experience" && (
          <GameSetupExperienceSection
            config={config}
            onAnswerTypeChange={setAnswerType}
            onEndTypeChange={setEndType}
            onEliminationTypeChange={setEliminationType}
            onMusicPlayChange={setMusicPlaying}
          />
        )}
      </div>

      {/* Global footer */}
      <div className="mt-8">
        <GameSetupFooter
          canSubmit={canSubmit}
          errors={errors}
          onSubmit={() => onSubmit(config)}
        />
      </div>
    </div>
  );
}
