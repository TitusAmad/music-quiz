import type { GameConfig } from "../../game-setup/types/gameConfig";
import type { QuizQuestion } from "./question";

export type GameStatus = "ready" | "in_progress" | "finished";

export type AnswerResult = "correct" | "incorrect" | "unanswered" | "skipped";

export interface PlayerStats {
  score: number;
  consecutiveCorrectAnswers: number;
  consecutiveIncorrectAnswers: number;
}
export interface PlayerAnswer {
  playerId: string;
  questionId: string;
  selectedAnswer: string | null;
  isCorrect: boolean;

  pointsEarned: number;
  basePoints: number;
  speedBonus: number;
  streakBonus: number;

  answeredAt: string;
  result: AnswerResult;
}

export interface PlayerQuestionState {
  playerId: string;

  attemptsUsed: number;

  hasAnsweredCorrectly: boolean;
  hasFinishedAnswering: boolean;
}

export type TurnStatus = "waiting" | "playing" | "finished";

export type TurnEndReason =
  | "all_answered"
  | "first_correct"
  | "timeout"
  | "technical_skip";

export interface QuestionState {
  status: TurnStatus;
  endReason?: TurnEndReason;
  playerStates: PlayerQuestionState[];
}

export interface GamePlayerInput {
  playerId: string;
  username: string;
}

export interface GamePlayer {
  playerId: string;
  username: string;

  stats: PlayerStats;

  isEliminated: boolean;
}

export interface GameState {
  id: string;
  config: GameConfig;
  status: GameStatus;

  players: GamePlayer[];

  audioTracks: AudioTrack[];
  questions: QuizQuestion[];

  currentQuestionIndex: number;
  currentTurn: QuestionState | null;

  answers: PlayerAnswer[];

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
