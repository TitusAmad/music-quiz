import type { QuestionType } from "../../game/types/question";
import type { DiversityRates } from "../../game/config/quizDimensions";

export type GameSetupMode = "manual" | "preset";

export type GameDifficulty = "easy" | "normal" | "expert";

export type GameProfile = "manual" | GameDifficulty;

export type DistractorStrategy = "sameGenre" | "selectedGenres" | "global";

export interface GameProfileConfig {
  questionCount: number;

  timePerQuestion: number;

  nbrRetries: number;

  maxFails: number;

  questionTypes: QuestionType[];

  diversityRates: DiversityRates;

  distractorStrategy: DistractorStrategy;

  allowFallback: boolean;
}

export interface ResolvedGameSettings {
  questionCount: number;

  timePerQuestion: number;

  nbrRetries: number;

  maxFails: number;

  questionTypes: QuestionType[];

  diversityRates: DiversityRates;

  distractorStrategy: DistractorStrategy;

  allowFallback: boolean;
}
