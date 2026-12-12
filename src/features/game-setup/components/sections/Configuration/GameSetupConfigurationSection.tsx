import type { GameConfig } from "../../../types/gameConfig";
import type { GameDifficulty, GameSetupMode } from "../../../types/gameProfile";

import GameSetupModeSelector from "./components/GameSetupModeSelector";
import GameProfileSelector from "./components/GameProfileSelector";
import QuestionCountSelector from "./components/QuestionCountSelector";
import QuestionTypeSelector from "./components/QuestionTypeSelector";

import { GAME_SETUP_OPTIONS } from "../../../utils/defaultGameConfig";

interface Props {
  config: GameConfig;

  onSetupModeChange: (value: GameSetupMode) => void;
  onProfileChange: (profile: GameDifficulty) => void;
  onQuestionCountChange: (value: number) => void;
  onQuestionTypeToggle: (type: GameConfig["questionTypes"][number]) => void;
  onTimePerQuestionChange: (value: number) => void;
}

export default function GameSetupConfigurationSection({
  config,
  onSetupModeChange,
  onProfileChange,
  onQuestionCountChange,
  onQuestionTypeToggle,
  onTimePerQuestionChange,
}: Props) {
  return (
    <div className="space-y-8">
      <GameSetupModeSelector
        value={config.setupMode}
        onChange={onSetupModeChange}
      />

      {config.setupMode === "manual" ? (
        <>
          <QuestionCountSelector
            value={config.questionCount}
            onChange={onQuestionCountChange}
          />

          <QuestionTypeSelector
            selectedTypes={config.questionTypes}
            onToggle={onQuestionTypeToggle}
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
                  onClick={() => onTimePerQuestionChange(time)}
                  className={`
                    rounded-xl py-3 border transition
                    ${
                      config.timePerQuestion === time
                        ? "bg-purple-600 border-purple-500 text-white"
                        : "bg-[#0D0D14] border-white/10 text-gray-400 hover:border-purple-500/40"
                    }
                  `}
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
          onProfileChange={onProfileChange}
          onQuestionCountChange={onQuestionCountChange}
          onTimePerQuestionChange={onTimePerQuestionChange}
        />
      )}
    </div>
  );
}
