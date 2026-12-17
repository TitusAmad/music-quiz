import type { GameConfig } from "../../game-setup/types/gameConfig";
import type {
  GameState,
  GamePlayerInput,
  GamePlayer,
  PlayerAnswer,
  AnswerResult,
  QuestionState,
  PlayerQuestionState,
  TurnEndReason,
} from "../types/game";
import type { EliminationType } from "../../../features/game-setup/types/gameConfig";
import type { QuizQuestion } from "../types/question";

import { selectQuestions } from "./questionSelector";
import { calculateQuestionScore } from "./scoreCalculator";
import { musicService } from "../../music/services/musicService";

export interface AnswerContext {
  responseTimeMs: number;
  timeLimitMs: number;
}

/* UTILITAIRES */

function generateGameId(): string {
  return crypto.randomUUID();
}

function getMaxAttempts(config: GameConfig): number {
  return config.answerType === "qcm" ? 1 : config.nbrRetries;
}

export async function createGame(
  config: GameConfig,
  players: GamePlayerInput[],
): Promise<GameState> {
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

  const gamePlayers: GamePlayer[] = players.map((player) => ({
    playerId: player.playerId,
    username: player.username,
    stats: {
      score: 0,
      consecutiveCorrectAnswers: 0,
      consecutiveIncorrectAnswers: 0,
    },
    isEliminated: false,
  }));

  const currentTurn = createQuestionState(gamePlayers);

  return {
    id: generateGameId(),
    config,
    status: "ready",
    players: gamePlayers,
    questions,
    audioTracks,
    currentQuestionIndex: 0,
    currentTurn,
    answers: [],
    startedAt: null,
    finishedAt: null,
  };
}

export function startGame(game: GameState): GameState {
  if (game.status !== "ready") {
    throw new Error("La partie ne peut pas être démarrée.");
  }

  if (!game.currentTurn) {
    throw new Error("Aucun tour disponible pour démarrer la partie.");
  }

  if (game.currentTurn.status !== "waiting") {
    throw new Error("Le tour ne peut pas être démarré.");
  }

  return {
    ...game,
    status: "in_progress",
    currentTurn: {
      ...game.currentTurn,
      status: "playing",
    },
    startedAt: new Date().toISOString(),
  };
}

function createQuestionState(players: GamePlayer[]): QuestionState {
  return {
    status: "waiting",
    playerStates: players.map((player) => ({
      playerId: player.playerId,
      attemptsUsed: 0,
      hasAnsweredCorrectly: false,
      hasFinishedAnswering: player.isEliminated,
    })),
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
  playerId: string,
  selectedAnswer: string,
  context: AnswerContext,
): GameState {
  if (game.status !== "in_progress") {
    throw new Error("La partie n'est pas en cours.");
  }

  if (!game.currentTurn || game.currentTurn.status !== "playing") {
    throw new Error("Le tour n'est pas en cours.");
  }

  const question = getCurrentQuestion(game);

  if (!question) {
    throw new Error("Aucune question disponible.");
  }

  const player = game.players.find((item) => item.playerId === playerId);

  if (!player) {
    throw new Error("Joueur introuvable.");
  }

  if (player.isEliminated) {
    throw new Error("Ce joueur a été éliminé.");
  }

  const playerState = game.currentTurn.playerStates.find(
    (item) => item.playerId === playerId,
  );

  if (!playerState) {
    throw new Error("État du joueur introuvable pour cette question.");
  }

  if (playerState.hasFinishedAnswering) {
    throw new Error("Ce joueur a déjà terminé de répondre.");
  }

  const maxAttempts = getMaxAttempts(game.config);

  if (playerState.attemptsUsed >= maxAttempts) {
    throw new Error("Nombre de tentatives épuisé.");
  }

  const isCorrect = selectedAnswer === question.correctAnswer;

  const attemptsUsed = playerState.attemptsUsed + 1;

  const hasFinishedAnswering = isCorrect || attemptsUsed >= maxAttempts;

  // Mise à jour de la progression individuelle
  const updatedPlayerState: PlayerQuestionState = {
    ...playerState,
    attemptsUsed,
    hasAnsweredCorrectly: isCorrect,
    hasFinishedAnswering,
  };

  const updatedTurn: QuestionState = {
    ...game.currentTurn,
    playerStates: game.currentTurn.playerStates.map((item) =>
      item.playerId === playerId ? updatedPlayerState : item,
    ),
  };

  // Une tentative incorrecte ne génère pas encore de PlayerAnswer
  if (!hasFinishedAnswering) {
    return {
      ...game,
      currentTurn: updatedTurn,
    };
  }

  // Calcul des statistiques uniquement pour une réponse finale correcte
  const consecutiveCorrectAnswers = isCorrect
    ? player.stats.consecutiveCorrectAnswers + 1
    : 0;

  const scoreResult = calculateQuestionScore({
    isCorrect,
    responseTimeMs: context.responseTimeMs,
    timeLimitMs: context.timeLimitMs,
    consecutiveCorrectAnswers,
  });

  const answer: PlayerAnswer = {
    playerId,
    questionId: question.id,
    selectedAnswer,
    isCorrect,

    pointsEarned: scoreResult.totalPoints,
    basePoints: scoreResult.basePoints,
    speedBonus: scoreResult.speedBonus,
    streakBonus: scoreResult.streakBonus,

    answeredAt: new Date().toISOString(),
    result: isCorrect ? "correct" : "incorrect",
  };

  return {
    ...game,

    currentTurn: updatedTurn,

    players: game.players.map((item) =>
      item.playerId === playerId
        ? {
            ...item,
            stats: {
              ...item.stats,
              score: item.stats.score + scoreResult.totalPoints,
            },
          }
        : item,
    ),

    answers: [...game.answers, answer],
  };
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

  if (!game.currentTurn || game.currentTurn.status !== "playing") {
    throw new Error("Le tour n'est pas en cours.");
  }

  const question = getCurrentQuestion(game);

  if (!question) {
    throw new Error("Aucune question disponible.");
  }

  return endTurn(game, "technical_skip");
}

export function nextQuestion(game: GameState): GameState {
  if (game.status !== "in_progress") {
    throw new Error("La partie n'est pas en cours.");
  }

  if (!game.currentTurn || game.currentTurn.status !== "finished") {
    throw new Error("La question actuelle n'est pas terminée.");
  }

  const nextIndex = game.currentQuestionIndex + 1;

  // Toutes les questions ont été jouées
  if (nextIndex >= game.questions.length) {
    return finishGame(game);
  }

  // Vérifier qu'il reste au moins un joueur actif
  const activePlayers = game.players.filter((player) => !player.isEliminated);

  if (activePlayers.length === 0) {
    return finishGame(game);
  }

  return {
    ...game,
    currentQuestionIndex: nextIndex,
    currentTurn: createQuestionState(game.players),
  };
}

export function expireQuestion(game: GameState): GameState {
  if (game.status !== "in_progress") {
    throw new Error("La partie n'est pas en cours.");
  }

  if (!game.currentTurn || game.currentTurn.status !== "playing") {
    throw new Error("Le tour n'est pas en cours.");
  }

  const question = getCurrentQuestion(game);

  if (!question) {
    throw new Error("Aucune question disponible.");
  }

  return endTurn(game, "timeout");
}

export function startTurn(game: GameState): GameState {
  if (game.status !== "in_progress") {
    throw new Error("La partie n'est pas en cours.");
  }

  if (!game.currentTurn || game.currentTurn.status !== "waiting") {
    throw new Error("Le tour ne peut pas être démarré.");
  }

  return {
    ...game,
    currentTurn: {
      ...game.currentTurn,
      status: "playing",
    },
  };
}

export function shouldEndTurn(game: GameState): boolean {
  if (game.status !== "in_progress") {
    return false;
  }

  if (!game.currentTurn || game.currentTurn.status !== "playing") {
    return false;
  }

  const { playerStates } = game.currentTurn;

  // Mode First : une seule bonne réponse suffit
  if (game.config.endType === "first") {
    return playerStates.some((playerState) => playerState.hasAnsweredCorrectly);
  }

  // Mode Classic : tous les joueurs encore actifs doivent avoir terminé
  const activePlayers = game.players.filter((player) => !player.isEliminated);

  return activePlayers.every((player) => {
    const playerState = playerStates.find(
      (state) => state.playerId === player.playerId,
    );

    return playerState?.hasFinishedAnswering === true;
  });
}

function hasPlayerFailed(
  playerState: PlayerQuestionState,
  reason: TurnEndReason,
  eliminationType: EliminationType,
): boolean {
  if (reason === "technical_skip") {
    return false;
  }

  if (playerState.hasAnsweredCorrectly) {
    return false;
  }

  if (playerState.attemptsUsed > 0) {
    return true;
  }

  return reason === "timeout" && eliminationType === "hard-death";
}

export function endTurn(game: GameState, reason: TurnEndReason): GameState {
  if (game.status !== "in_progress") {
    throw new Error("La partie n'est pas en cours.");
  }

  if (!game.currentTurn || game.currentTurn.status !== "playing") {
    throw new Error("Le tour n'est pas en cours.");
  }

  const updatedPlayers = game.players.map((player) => {
    // Un joueur déjà éliminé n'est plus concerné
    if (player.isEliminated) {
      return player;
    }

    const playerState = game.currentTurn!.playerStates.find(
      (state) => state.playerId === player.playerId,
    );

    if (!playerState) {
      return player;
    }

    // Bonne réponse
    if (playerState.hasAnsweredCorrectly) {
      return {
        ...player,
        stats: {
          ...player.stats,
          consecutiveCorrectAnswers: player.stats.consecutiveCorrectAnswers + 1,
          consecutiveIncorrectAnswers: 0,
        },
      };
    }

    // Détermination d'un éventuel échec
    const hasFailed = hasPlayerFailed(
      playerState,
      reason,
      game.config.eliminationType,
    );

    // Absence de réponse non pénalisante
    if (!hasFailed) {
      return player;
    }

    const consecutiveIncorrectAnswers =
      player.stats.consecutiveIncorrectAnswers + 1;

    const isEliminated =
      game.config.eliminationType !== "none" &&
      consecutiveIncorrectAnswers >= game.config.maxFails;

    return {
      ...player,
      isEliminated,
      stats: {
        ...player.stats,
        consecutiveCorrectAnswers: 0,
        consecutiveIncorrectAnswers,
      },
    };
  });

  return {
    ...game,

    players: updatedPlayers,

    currentTurn: {
      ...game.currentTurn,
      status: "finished",
      endReason: reason,
      playerStates: game.currentTurn.playerStates.map((playerState) => ({
        ...playerState,
        hasFinishedAnswering: true,
      })),
    },
  };
}

export function finishGame(game: GameState): GameState {
  if (game.status !== "in_progress") {
    throw new Error("La partie ne peut pas être terminée.");
  }

  if (game.currentTurn && game.currentTurn.status !== "finished") {
    throw new Error("Le tour actuel doit être terminé.");
  }

  return {
    ...game,
    status: "finished",
    finishedAt: new Date().toISOString(),
  };
}
