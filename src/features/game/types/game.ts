import type { GameConfig } from "../../game-setup/types/gameConfig";
import type { QuizQuestion } from "./question";

export type GameStatus = "ready" | "in_progress" | "finished";

export type AnswerResult = "correct" | "incorrect" | "unanswered" | "skipped";

export interface PlayerAnswer {
  questionId: string;
  selectedAnswer: string | null;
  isCorrect: boolean;
  pointsEarned: number;
  answeredAt: string;
  result: AnswerResult;
}

export interface GameState {
  id: string;
  config: GameConfig;
  status: GameStatus;

  audioTracks: AudioTrack[];

  questions: QuizQuestion[];
  currentQuestionIndex: number;

  answers: PlayerAnswer[];

  score: number;

  startedAt: string | null;
  finishedAt: string | null;
}

export interface GameCreationResult {
  game: GameState;
  audioTracks: AudioTrack[];
}

export interface AudioTrack {
  trackId: number;
  deezerId: number;
}
