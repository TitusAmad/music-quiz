import type { GameMode } from "../types/gameConfig";

import { useGameSetup } from "../hooks/useGameSetup";

import { musicService } from "../../music/services/musicService";

import QuestionCountSelector from "./QuestionCountSelector";
import GenreSelector from "./GenreSelector";
import QuestionTypeSelector from "./QuestionTypeSelector";
import MusicPlaySelector from "./MusicPlaySelector";

interface Props {
  mode: GameMode;
  onSubmit: (config: ReturnType<typeof useGameSetup>["config"]) => void;
}

export default function GameSetupForm({ mode, onSubmit }: Props) {
  const {
    config,
    errors,
    isValid,
    updateConfig,
    toggleGenre,
    toggleQuestionType,
  } = useGameSetup(mode);

  // EN MODE SUPABASE -- ASYNC -- AJOUTER await
  const tracks = musicService.getAllTracks();

  const genres = [
    ...new Set(
      tracks
        .map((track) => track.genre)
        .filter((genre): genre is string => Boolean(genre)),
    ),
  ].sort();

  return (
    <div className="max-w-2xl mx-auto bg-[#171721] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-white">
          Configuration de la partie
        </h2>

        <p className="text-gray-400 mt-2">Personnalise ta prochaine partie.</p>
      </div>

      <MusicPlaySelector
        value={config.keepMusicUntilEnd}
        onChange={(value) => updateConfig({ keepMusicUntilEnd: value })}
      />

      <QuestionCountSelector
        value={config.questionCount}
        onChange={(value) => updateConfig({ questionCount: value })}
      />

      <GenreSelector
        genres={genres}
        selectedGenres={config.genres}
        onToggle={toggleGenre}
      />

      <QuestionTypeSelector
        selectedTypes={config.questionTypes}
        onToggle={toggleQuestionType}
      />

      <section>
        <h3 className="text-white font-semibold mb-3">Temps par question</h3>

        <div className="grid grid-cols-4 gap-3">
          {[10, 15, 20, 30].map((time) => (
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

      <button
        type="button"
        disabled={!isValid}
        onClick={() => onSubmit(config)}
        className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold rounded-xl py-4 transition"
      >
        Lancer la partie
      </button>
    </div>
  );
}
