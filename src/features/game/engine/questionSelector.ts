import type { Track } from "../../music/types/LocalMusic";
import type { GameConfig } from "../../game-setup/types/gameConfig";
import type { QuestionType, QuizQuestion } from "../types/question";

import { generateQuestion } from "./questionGenerator";
import { getCorrectAnswer } from "./questionGenerator";
import { validateGameConfig } from "../../game-setup/utils/validateGameConfig";

function shuffle<T>(items: T[]): T[] {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

function normalizeAnswer(value: string): string {
  return value.trim().normalize("NFC").toLowerCase();
}

/**
 * Vérifie qu'un type de question dispose
 * d'au moins quatre réponses distinctes.
 */
function hasEnoughAnswers(tracks: Track[], type: QuestionType): boolean {
  const answers = new Set(
    tracks.map((track) => normalizeAnswer(getCorrectAnswer(track, type))),
  );

  return answers.size >= 4;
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
  tracks: Track[],
  config: GameConfig,
): QuizQuestion[] {
  // 1. Vérification de la configuration
  const configErrors = validateGameConfig(config, tracks);

  if (configErrors.length > 0) {
    throw new Error(`Configuration invalide : ${configErrors.join(" ")}`);
  }

  // 2. Filtrage des morceaux
  const availableTracks =
    config.genres.length === 0
      ? tracks
      : tracks.filter((track) => config.genres.includes(track.genre ?? ""));

  // 3. Vérification des types sélectionnés
  for (const type of config.questionTypes) {
    if (!hasEnoughAnswers(availableTracks, type)) {
      throw new Error(
        `Impossible de générer suffisamment de réponses distinctes pour le type : ${type}.`,
      );
    }
  }

  // 4. Sélection aléatoire des morceaux
  const selectedTracks = shuffle(availableTracks).slice(
    0,
    config.questionCount,
  );

  // 5. Répartition des types
  const questionTypes = distributeQuestionTypes(
    config.questionTypes,
    config.questionCount,
  );

  // 6. Génération des questions
  const questions = selectedTracks.map((track, index) =>
    generateQuestion(availableTracks, track, questionTypes[index]),
  );

  // 7. Mélange final
  return shuffle(questions);
}
