import type { QuestionType } from "./question";
import type { QuizDimension } from "../config/quizDimensions";

/**
 * Besoins associés à une dimension utilisée
 * pour constituer les réponses.
 */
export interface DimensionRequirement {
  questionCount: number;
  diversityRate: number;
  minimumUniqueValues: number;
}

export interface GameRequirements {
  /** Nombre total de questions à construire */
  questionCount: number;

  /** Répartition des questions par type */
  questionsByType: Partial<Record<QuestionType, number>>;

  /** Dimensions nécessaires à la génération */
  requiredDimensions: QuizDimension[];

  /** Besoins de diversité par dimension de réponse */
  answerDimensions: Partial<Record<QuizDimension, DimensionRequirement>>;

  /** Nombre de morceaux supports nécessaires */
  requiredSourceTracks: number;
}
