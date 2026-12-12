import type { GameTrack } from "../../music/types/music.types";
import type { GameConfig } from "../../game-setup/types/gameConfig";
import type { QuestionType, QuizQuestion } from "../types/question";

import { generateQuestion } from "./questionGenerator";

function shuffle<T>(items: T[]): T[] {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

/**
 * Répartit les types de questions de manière équilibrée.
 */
function distributeQuestionTypes(
  types: QuestionType[],
  questionCount: number,
): QuestionType[] {
  const shuffledTypes = shuffle(types);

  // Si moins de questions que de types sélectionnés,
  // certains types ne seront pas utilisés.
  const activeTypes = shuffledTypes.slice(
    0,
    Math.min(questionCount, shuffledTypes.length),
  );

  const distribution: QuestionType[] = [];

  while (distribution.length < questionCount) {
    distribution.push(...shuffle(activeTypes));
  }

  return distribution.slice(0, questionCount);
}

export function selectQuestions(
  tracks: GameTrack[],
  config: GameConfig,
): QuizQuestion[] {
  // 1. Répartition des types
  const questionTypes = distributeQuestionTypes(
    config.questionTypes,
    config.questionCount,
  );

  // 2. Génération des questions
  const questions = tracks.map((track, index) =>
    generateQuestion(tracks, track, questionTypes[index]),
  );

  // 3. Mélange final
  return shuffle(questions);
}
