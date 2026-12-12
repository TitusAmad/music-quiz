import type { GameTrack } from "../../music/types/music.types";
import type { QuizQuestion, QuestionType } from "../types/question";

import { questionConfig } from "./questionConfig";

const QUESTION_TYPES: QuestionType[] = [
  "title",
  "artist",
  "releaseYear",
  "album",
];

function normalizeAnswer(value: string): string {
  return value.trim().normalize("NFC").toLowerCase();
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

export function getCorrectAnswer(
  gameTrack: GameTrack,
  type: QuestionType,
): string {
  switch (type) {
    case "title":
      return gameTrack.track.title_short ?? gameTrack.track.title;

    case "artist":
      return gameTrack.artist?.name ?? "";

    case "releaseYear":
      return String(gameTrack.album?.release_year ?? "");

    case "album":
      return gameTrack.album?.title ?? "";
  }
}

function getDistractors(
  tracks: GameTrack[],
  gameTrack: GameTrack,
  type: QuestionType,
  correctAnswer: string,
  testMode: boolean = false,
): string[] {
  const candidates = tracks
    .filter((track) => track.track.id !== gameTrack.track.id)
    .map((track) => getCorrectAnswer(track, type));

  const uniqueCandidates = [
    ...new Map(
      candidates.map((answer) => [normalizeAnswer(answer), answer]),
    ).values(),
  ];

  const filteredCandidates = shuffle(
    uniqueCandidates.filter(
      (answer) => normalizeAnswer(answer) !== normalizeAnswer(correctAnswer),
    ),
  ).slice(0, 3);

  if (testMode && filteredCandidates.length < 3) {
    console.log(
      `Catalogue insuffisant - Test Mode - Création Distractors - ${gameTrack.track.title}`,
    );

    const missingCount = 3 - filteredCandidates.length;

    filteredCandidates.push(...Array(missingCount).fill(correctAnswer));
  }

  return filteredCandidates;
}

export function generateQuestion(
  tracks: GameTrack[],
  gameTrack: GameTrack,
  type?: QuestionType,
): QuizQuestion {
  if (!tracks.some((item) => item.track.id === gameTrack.track.id)) {
    throw new Error("Le morceau ne fait pas partie du catalogue.");
  }

  const selectedType =
    type ?? QUESTION_TYPES[Math.floor(Math.random() * QUESTION_TYPES.length)];

  const correctAnswer = getCorrectAnswer(gameTrack, selectedType);

  // testMode = true permet de créer des faux distractors = Bonne réponse
  const testMode = true;
  const distractors = getDistractors(
    tracks,
    gameTrack,
    selectedType,
    correctAnswer,
    testMode,
  );

  if (distractors.length < 3 && !testMode) {
    throw new Error(
      `Catalogue insuffisant pour générer une question de type ${selectedType}. ` +
        `Seulement ${distractors.length} mauvaise(s) réponse(s) disponible(s).`,
    );
  }

  return {
    id: `${gameTrack.track.id}-${selectedType}`,
    trackId: gameTrack.track.id,
    type: selectedType,
    prompt: questionConfig[selectedType].prompt,
    options: shuffle([correctAnswer, ...distractors]),
    correctAnswer,
  };
}
