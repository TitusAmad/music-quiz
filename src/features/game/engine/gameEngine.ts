import type { GameConfig } from "../../game-setup/types/gameConfig";
import type { GameState, PlayerAnswer, AnswerResult } from "../types/game";
import type { QuizQuestion } from "../types/question";

import { selectQuestions } from "./questionSelector";
import { calculateQuestionScore } from "./scoreCalculator";
import { musicService } from "../../music/services/musicService";

function generateGameId(): string {
  return crypto.randomUUID();
}

export async function createGame(config: GameConfig): Promise<GameState> {
  console.log(config);

  const result = await musicService.getGameTracks({
    genreIds: config.genreIds,
    yearRange: config.yearRange,
    questionCount: config.questionCount,
  });

  console.log(result);

  const audioTracks = result.tracks.map(({ track }) => ({
    trackId: track.id,
    deezerId: track.deezer_id,
  }));

  const questions = selectQuestions(result.tracks, config);

  if (questions.length === 0) {
    throw new Error("Impossible de créer une partie sans question.");
  }

  return {
    id: generateGameId(),
    config,
    status: "ready",
    questions,
    audioTracks,
    currentQuestionIndex: 0,
    answers: [],
    score: 0,
    startedAt: null,
    finishedAt: null,
  };
}

export function startGame(game: GameState): GameState {
  if (game.status !== "ready") {
    throw new Error("La partie ne peut pas être démarrée.");
  }

  return {
    ...game,
    status: "in_progress",
    startedAt: new Date().toISOString(),
  };
}

export function getCurrentQuestion(game: GameState): QuizQuestion | null {
  if (game.status !== "in_progress") {
    return null;
  }

  return game.questions[game.currentQuestionIndex] ?? null;
}

export function submitAnswer(
  game: GameState,
  selectedAnswer: string | null,
): GameState {
  if (game.status !== "in_progress") {
    throw new Error("La partie n'est pas en cours.");
  }

  const question = getCurrentQuestion(game);

  if (!question) {
    throw new Error("Aucune question disponible.");
  }

  const alreadyAnswered = game.answers.some(
    (answer) => answer.questionId === question.id,
  );

  if (alreadyAnswered) {
    throw new Error("Cette question a déjà reçu une réponse.");
  }

  const isCorrect =
    selectedAnswer !== null && selectedAnswer === question.correctAnswer;

  const pointsEarned = calculateQuestionScore(isCorrect);

  const answer: PlayerAnswer = {
    questionId: question.id,
    selectedAnswer,
    isCorrect,
    pointsEarned,
    answeredAt: new Date().toISOString(),
    result:
      selectedAnswer === null
        ? "unanswered"
        : isCorrect
          ? "correct"
          : "incorrect",
  };

  const updatedGame: GameState = {
    ...game,
    answers: [...game.answers, answer],
    score: game.score + pointsEarned,
  };

  return updatedGame;
}

export function getCurrentAnswer(game: GameState): PlayerAnswer | null {
  const question = getCurrentQuestion(game);

  if (!question) return null;

  return (
    game.answers.find((answer) => answer.questionId === question.id) ?? null
  );
}

export function getAnswerResult(game: GameState): AnswerResult | null {
  const question = getCurrentQuestion(game);

  if (!question) return null;

  const answer = game.answers.find((item) => item.questionId === question.id);

  if (!answer) return null;

  return answer?.result ?? null;
}

export function skipQuestion(game: GameState): GameState {
  if (game.status !== "in_progress") {
    throw new Error("La partie n'est pas en cours.");
  }

  const question = getCurrentQuestion(game);

  if (!question) {
    throw new Error("Aucune question disponible.");
  }

  const alreadyAnswered = game.answers.some(
    (answer) => answer.questionId === question.id,
  );

  if (alreadyAnswered) {
    throw new Error("Cette question a déjà été traitée.");
  }

  const answer: PlayerAnswer = {
    questionId: question.id,
    selectedAnswer: null,
    isCorrect: false,
    pointsEarned: 0,
    answeredAt: new Date().toISOString(),
    result: "skipped",
  };

  return {
    ...game,
    answers: [...game.answers, answer],
  };
}

export function nextQuestion(game: GameState): GameState {
  if (game.status !== "in_progress") {
    throw new Error("La partie n'est pas en cours.");
  }

  const currentQuestion = getCurrentQuestion(game);

  if (!currentQuestion) {
    throw new Error("Aucune question disponible.");
  }

  const hasAnswered = game.answers.some(
    (answer) => answer.questionId === currentQuestion.id,
  );

  if (!hasAnswered) {
    throw new Error("La question actuelle n'a pas été traitée.");
  }

  const nextIndex = game.currentQuestionIndex + 1;

  if (nextIndex >= game.questions.length) {
    return finishGame(game);
  }

  return {
    ...game,
    currentQuestionIndex: nextIndex,
  };
}

export function finishGame(game: GameState): GameState {
  if (game.status !== "in_progress") {
    throw new Error("La partie ne peut pas être terminée.");
  }

  if (game.answers.length !== game.questions.length) {
    throw new Error("Toutes les questions doivent être traitées.");
  }

  return {
    ...game,
    status: "finished",
    finishedAt: new Date().toISOString(),
  };
}
