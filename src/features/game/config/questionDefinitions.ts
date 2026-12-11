import type { QuestionType } from "../types/question";
import type { QuizDimension } from "./quizDimensions";

export interface QuestionDefinition {
  prompt: string;

  /**
   * Dimensions nécessaires pour construire la question.
   */
  requiredDimensions: QuizDimension[];

  /**
   * Dimension utilisée pour constituer les propositions
   * de réponse (bonne réponse et distracteurs).
   */
  answerDimension: QuizDimension;
}

export const questionDefinitions: Record<QuestionType, QuestionDefinition> = {
  title: {
    prompt: "Quel est le titre de ce morceau ?",
    requiredDimensions: ["track"],
    answerDimension: "track",
  },

  artist: {
    prompt: "Qui interprète ce morceau ?",
    requiredDimensions: ["track", "artist"],
    answerDimension: "artist",
  },

  album: {
    prompt: "De quel album est extrait ce morceau ?",
    requiredDimensions: ["track", "album"],
    answerDimension: "album",
  },

  releaseYear: {
    prompt: "En quelle année ce morceau est-il sorti ?",
    requiredDimensions: ["track", "releaseYear"],
    answerDimension: "releaseYear",
  },
};
