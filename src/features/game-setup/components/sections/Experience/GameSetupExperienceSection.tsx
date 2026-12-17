import type { GameConfig } from "../../../types/gameConfig";

import GameAnswerTypeSelector from "./components/GameAnswerTypeSelector";
import GameEndTypeSelector from "./components/GameEndTypeSelector";
import GameEliminationTypeSelector from "./components/GameEliminationTypeSelector";
import MusicPlaySelector from "./components/MusicPlaySelector";

interface Props {
  config: GameConfig;
  onAnswerTypeChange: (value: GameConfig["answerType"]) => void;
  onEndTypeChange: (value: GameConfig["endType"]) => void;
  onEliminationTypeChange: (value: GameConfig["eliminationType"]) => void;
  onMusicPlayChange: (value: GameConfig["musicPlaying"]) => void;
}

export default function GameSetupExperienceSection({
  config,
  onAnswerTypeChange,
  onEndTypeChange,
  onEliminationTypeChange,
  onMusicPlayChange,
}: Props) {
  return (
    <div className="space-y-8">
      <GameAnswerTypeSelector
        value={config.answerType}
        onChange={onAnswerTypeChange}
      />

      <GameEndTypeSelector value={config.endType} onChange={onEndTypeChange} />

      <GameEliminationTypeSelector
        value={config.eliminationType}
        onChange={onEliminationTypeChange}
      />

      <MusicPlaySelector
        value={config.musicPlaying}
        onChange={onMusicPlayChange}
      />
    </div>
  );
}
