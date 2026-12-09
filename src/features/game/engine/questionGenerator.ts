import type { Track } from "../../music/types/LocalMusic";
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

export function getCorrectAnswer(track: Track, type: QuestionType): string {
  switch (type) {
    case "title":
      return track.title;

    case "artist": {
      const mainArtist = track.artists.find((artist) => artist.role === "main");

      if (!mainArtist) {
        throw new Error(`Aucun artiste principal pour ${track.id}`);
      }

      return mainArtist.name;
    }

    case "releaseYear":
      return String(track.releaseYear);

    case "album":
      return track.album;
  }
}

function getDistractors(
  tracks: Track[],
  currentTrack: Track,
  type: QuestionType,
  correctAnswer: string,
): string[] {
  const candidates = tracks
    .filter((track) => track.id !== currentTrack.id)
    .map((track) => getCorrectAnswer(track, type));

  const uniqueCandidates = [
    ...new Map(
      candidates.map((answer) => [normalizeAnswer(answer), answer]),
    ).values(),
  ];

  const filteredCandidates = uniqueCandidates.filter(
    (answer) => normalizeAnswer(answer) !== normalizeAnswer(correctAnswer),
  );

  return shuffle(filteredCandidates).slice(0, 3);
}

export function generateQuestion(
  tracks: Track[],
  track: Track,
  type?: QuestionType,
): QuizQuestion {
  if (!tracks.some((item) => item.id === track.id)) {
    throw new Error("Le morceau ne fait pas partie du catalogue.");
  }

  const selectedType =
    type ?? QUESTION_TYPES[Math.floor(Math.random() * QUESTION_TYPES.length)];

  const correctAnswer = getCorrectAnswer(track, selectedType);

  const distractors = getDistractors(
    tracks,
    track,
    selectedType,
    correctAnswer,
  );

  if (distractors.length < 3) {
    throw new Error(
      `Catalogue insuffisant pour générer une question de type ${selectedType}. ` +
        `Seulement ${distractors.length} mauvaise(s) réponse(s) disponible(s).`,
    );
  }

  return {
    id: `${track.id}-${selectedType}`,
    trackId: track.id,
    type: selectedType,
    prompt: questionConfig[selectedType].prompt,
    options: shuffle([correctAnswer, ...distractors]),
    correctAnswer,
  };
}
