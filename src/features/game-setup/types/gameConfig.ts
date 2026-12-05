import type { QuestionType } from "../../game/types/question";

export type GameMode = "solo" | "multiplayer";

export interface GameConfig {
  mode: GameMode;

  questionCount: number;

  genres: string[];

  questionTypes: QuestionType[];

  timePerQuestion: number;

  keepMusicUntilEnd: boolean;
}
