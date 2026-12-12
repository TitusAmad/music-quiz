import type { GameSetupMode } from "./gameProfile";
import type { GameProfile } from "./gameProfile";
import type { QuestionType } from "../../game/types/question";

export type GameMode = "solo" | "multiplayer";

export type AnswerType = "qcm" | "free";

export type EndType = "classic" | "first" | "death";

export type MusicPlaying = "auto" | "manual";

export interface GameConfig {
  mode: GameMode;

  answerType: AnswerType;
  endType: EndType;

  setupMode: GameSetupMode;
  profile: GameProfile;

  genreIds: number[];

  yearRange: {
    min: number;
    max: number;
  };

  questionCount: number;
  questionBonus: number;

  questionTypes: QuestionType[];

  timePerQuestion: number;
  musicPlaying: MusicPlaying;
}
