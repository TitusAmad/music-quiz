import type { GameSetupMode } from "./gameProfile";
import type { GameProfile } from "./gameProfile";
import type { QuestionType } from "../../game/types/question";

export type GameMode = "solo" | "multiplayer";

export interface GameConfig {
  mode: GameMode;

  setupMode: GameSetupMode;
  profile: GameProfile;

  genreIds: number[];

  yearRange: {
    min: number;
    max: number;
  };

  questionCount: number;
  questionTypes: QuestionType[];

  timePerQuestion: number;
  keepMusicUntilEnd: boolean;
}
