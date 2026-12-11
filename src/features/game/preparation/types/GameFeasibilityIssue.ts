import type { QuizDimension } from "../../config/quizDimensions";

export type GameFeasibilityIssueType =
  | "insufficientSourceTracks"
  | "insufficientDimensionDiversity";

export interface GameFeasibilityIssue {
  type: GameFeasibilityIssueType;

  dimension?: QuizDimension;

  required: number;
  available: number;
  deficit: number;
}
