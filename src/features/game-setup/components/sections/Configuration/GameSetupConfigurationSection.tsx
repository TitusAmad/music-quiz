import type { GameConfig } from "../../../types/gameConfig";
import type { GameDifficulty, GameSetupMode } from "../../../types/gameProfile";

import GameSetupModeSelector from "./components/GameSetupModeSelector";
import GameProfileSelector from "./components/GameProfileSelector";
import QuestionCountSelector from "./components/QuestionCountSelector";
import QuestionTimeSelector from "./components/QuestionTimeSelector";
import QuestionTypeSelector from "./components/QuestionTypeSelector";
import QuestionRetriesSelector from "./components/QuestionRetriesSelector";
import QuestionFailsSelector from "./components/QuestionFailsSelector";

interface Props {
  config: GameConfig;

  onSetupModeChange: (value: GameSetupMode) => void;
  onProfileChange: (profile: GameDifficulty) => void;
  onQuestionCountChange: (value: number) => void;
  onQuestionTypeToggle: (type: GameConfig["questionTypes"][number]) => void;
  onTimePerQuestionChange: (value: number) => void;
  onRetriesPerQuestionChange: (value: number) => void;
  onFailsPerQuestionChange: (value: number) => void;
}

export default function GameSetupConfigurationSection({
  config,
  onSetupModeChange,
  onProfileChange,
  onQuestionCountChange,
  onQuestionTypeToggle,
  onTimePerQuestionChange,
  onRetriesPerQuestionChange,
  onFailsPerQuestionChange,
}: Props) {
  return (
    <div className="space-y-8">
      <GameSetupModeSelector
        value={config.setupMode}
        onChange={onSetupModeChange}
      />

      {config.setupMode === "manual" ? (
        <>
          <QuestionTypeSelector
            selectedTypes={config.questionTypes}
            onToggle={onQuestionTypeToggle}
          />

          <QuestionCountSelector
            value={config.questionCount}
            onChange={onQuestionCountChange}
          />

          <QuestionTimeSelector
            value={config.timePerQuestion}
            onChange={onTimePerQuestionChange}
          />

          <QuestionRetriesSelector
            value={config.nbrRetries}
            onChange={onRetriesPerQuestionChange}
          />

          <QuestionFailsSelector
            value={config.maxFails}
            onChange={onFailsPerQuestionChange}
          />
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
