import type { QuizDimension } from "../../config/quizDimensions";
import type { GameFeasibilityIssue } from "./GameFeasibilityIssue";

export type DistractorSearchScope = "sameGenre" | "selectedGenres" | "global";

export interface RequirementCheck {
  required: number;

  /** Disponibilité dans le périmètre initial */
  initiallyAvailable: number;

  /** Disponibilité dans le périmètre finalement retenu */
  available: number;

  satisfied: boolean;

  selectedScope?: DistractorSearchScope;
}

export interface GameFeasibilityResult {
  status: "feasible" | "adjustable" | "infeasible";

  sourceTracks: {
    required: number;
    available: number;
    satisfied: boolean;
  };

  answerDimensions: Partial<Record<QuizDimension, RequirementCheck>>;

  issues: GameFeasibilityIssue[];
}
