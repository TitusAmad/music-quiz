import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { GameConfig } from "../../game-setup/types/gameConfig";
import type { GameState, GamePlayerInput, TurnEndReason } from "../types/game";

import {
  createGame,
  startGame,
  getCurrentQuestion,
  submitAnswer,
  skipQuestion,
  nextQuestion,
  shouldEndTurn,
  endTurn,
  startTurn,
  expireQuestion,
} from "../engine/gameEngine";

/** Délai après une réponse en mode AUTO */
const DEFAULT_AFTER_ANSWER_DELAY_MS = 3000;

interface UseGameOptions {
  config: GameConfig;
  players: GamePlayerInput[];
  currentPlayerId: string;
  autoAdvanceDelayMs?: number | null;
}

const getErrorMessage = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

export function useGame({
  config,
  players,
  currentPlayerId,
  autoAdvanceDelayMs = DEFAULT_AFTER_ANSWER_DELAY_MS,
}: UseGameOptions) {
  const { musicPlaying, timePerQuestion } = config;

  const isManualMusic = musicPlaying === "manual";

  const [game, setGame] = useState<GameState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);

  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  const [isQuestionActive, setIsQuestionActive] = useState(false);

  const gameRef = useRef<GameState | null>(null);

  const initializationId = useRef(0);

  // Protection contre les doubles activations
  const questionActiveRef = useRef(false);

  const questionStartedAt = useRef<number | null>(null);

  const commit = useCallback((nextGame: GameState | null) => {
    gameRef.current = nextGame;
    setGame(nextGame);
  }, []);

  const startQuestionTimer = useCallback(() => {
    const t = Date.now();

    questionStartedAt.current = t;

    setNow(t);
    setDeadline(t + timePerQuestion * 1000);
  }, [timePerQuestion]);

  const resetQuestionTimer = useCallback(() => {
    questionActiveRef.current = false;
    questionStartedAt.current = null;

    setIsQuestionActive(false);
    setDeadline(null);
    setNow(0);
  }, []);

  const run = useCallback(
    (action: (g: GameState) => GameState, fallbackMessage: string): boolean => {
      const current = gameRef.current;

      if (!current) return false;

      try {
        commit(action(current));
        setError(null);
        return true;
      } catch (err) {
        setError(getErrorMessage(err, fallbackMessage));
        return false;
      }
    },
    [commit],
  );

  // ======================================================
  // DERIVES
  // ======================================================

  const currentQuestion = useMemo(
    () => (game ? getCurrentQuestion(game) : null),
    [game],
  );

  const currentAnswer = useMemo(() => {
    if (!game) return null;

    const question = getCurrentQuestion(game);

    if (!question) return null;

    return (
      game.answers.find(
        (answer) =>
          answer.questionId === question.id &&
          answer.playerId === currentPlayerId,
      ) ?? null
    );
  }, [game, currentPlayerId]);

  const isAnswered = currentAnswer !== null;

  const isPlaying = game?.status === "in_progress";

  const isFinished = game?.status === "finished";

  const remainingTime =
    deadline === null
      ? timePerQuestion
      : Math.min(
          timePerQuestion,
          Math.max(0, Math.ceil((deadline - now) / 1000)),
        );

  // ======================================================
  // informations individuelles du joueur
  // ======================================================

  const currentPlayer = useMemo(
    () =>
      game?.players.find((player) => player.playerId === currentPlayerId) ??
      null,
    [game, currentPlayerId],
  );

  const currentPlayerState = useMemo(
    () =>
      game?.currentTurn?.playerStates.find(
        (playerState) => playerState.playerId === currentPlayerId,
      ) ?? null,
    [game, currentPlayerId],
  );

  const isTurnFinished = game?.currentTurn?.status === "finished";

  const isCurrentPlayerEliminated = currentPlayer?.isEliminated ?? false;

  const attemptsUsed = currentPlayerState?.attemptsUsed ?? 0;

  const maxAttempts = config.answerType === "qcm" ? 1 : config.nbrRetries;

  const remainingAttempts = Math.max(0, maxAttempts - attemptsUsed);

  const hasAnsweredCorrectly =
    currentPlayerState?.hasAnsweredCorrectly ?? false;

  const hasFinishedAnswering =
    currentPlayerState?.hasFinishedAnswering ?? false;

  const activePlayers = useMemo(
    () => game?.players.filter((player) => !player.isEliminated) ?? [],
    [game],
  );

  // ======================================================
  // INITIALISATION
  // ======================================================

  const initializeGame = useCallback(async () => {
    const currentId = ++initializationId.current;

    setIsInitializing(true);
    setError(null);

    resetQuestionTimer();

    commit(null);

    try {
      const newGame = await createGame(config, players);

      if (currentId !== initializationId.current) return;

      commit(newGame);
    } catch (err) {
      if (currentId !== initializationId.current) return;

      setError(getErrorMessage(err, "Impossible de créer la partie."));
    } finally {
      if (currentId === initializationId.current) {
        setIsInitializing(false);
      }
    }
  }, [config, players, commit, resetQuestionTimer]);

  // ======================================================
  // DEMARRAGE LOGIQUE
  // ======================================================

  const start = useCallback(() => {
    resetQuestionTimer();

    run(startGame, "Impossible de démarrer la partie.");
  }, [run, resetQuestionTimer]);

  // ======================================================
  // ACTIVATION EFFECTIVE DE LA QUESTION
  // ======================================================

  const activateQuestion = useCallback((): boolean => {
    const current = gameRef.current;

    if (!current || current.status !== "in_progress") {
      return false;
    }

    if (questionActiveRef.current) {
      return false;
    }

    if (!current.currentTurn || current.currentTurn.status !== "playing") {
      return false;
    }

    const question = getCurrentQuestion(current);

    if (!question) return false;

    questionActiveRef.current = true;

    startQuestionTimer();

    setIsQuestionActive(true);

    return true;
  }, [startQuestionTimer]);

  // ======================================================
  // REPONSE
  // ======================================================

  const answer = useCallback(
    (selectedAnswer: string) => {
      if (selectedAnswer === null) {
        resetQuestionTimer();

        run(expireQuestion, "Impossible de terminer la question.");

        return;
      }

      const current = gameRef.current;

      if (!current || !questionActiveRef.current) return;

      if (current.status !== "in_progress") return;

      if (current.currentTurn?.status !== "playing") return;

      const startedAt = questionStartedAt.current;

      if (startedAt === null) return;

      const responseTimeMs = Math.min(
        timePerQuestion * 1000,
        Math.max(0, Date.now() - startedAt),
      );

      const updated = run(
        (g) =>
          submitAnswer(g, currentPlayerId, selectedAnswer, {
            responseTimeMs,
            timeLimitMs: timePerQuestion * 1000,
          }),
        "Impossible d'enregistrer la réponse.",
      );

      if (!updated) return;

      const updatedGame = gameRef.current;

      if (!updatedGame) return;

      // Détection de la fin globale du tour
      if (shouldEndTurn(updatedGame)) {
        const reason: TurnEndReason =
          updatedGame.config.endType === "first"
            ? "first_correct"
            : "all_answered";

        run((g) => endTurn(g, reason), "Impossible de terminer le tour.");
      }
    },
    [run, currentPlayerId, timePerQuestion, resetQuestionTimer],
  );

  // ======================================================
  // QUESTION SUIVANTE
  // ======================================================

  const next = useCallback(() => {
    const current = gameRef.current;

    if (!current) return;

    resetQuestionTimer();

    try {
      const nextGame = nextQuestion(current);

      if (nextGame.status === "finished") {
        commit(nextGame);
        setError(null);
        return;
      }

      const startedGame = startTurn(nextGame);

      commit(startedGame);
      setError(null);
    } catch (err) {
      setError(
        getErrorMessage(err, "Impossible de passer à la question suivante."),
      );
    }
  }, [commit, resetQuestionTimer]);

  // ======================================================
  // QUESTION INDISPONIBLE
  // ======================================================

  const skip = useCallback(() => {
    const current = gameRef.current;

    if (!current || current.status !== "in_progress") {
      return;
    }

    resetQuestionTimer();

    run(skipQuestion, "Impossible de passer cette question.");
  }, [run, resetQuestionTimer]);

  // ======================================================
  // REFS POUR LES TIMEOUTS
  // ======================================================

  const answerRef = useRef(answer);

  useEffect(() => {
    answerRef.current = answer;
  }, [answer]);

  const nextRef = useRef(next);

  useEffect(() => {
    nextRef.current = next;
  }, [next]);

  // ======================================================
  // AFFICHAGE DU TEMPS
  // ======================================================

  useEffect(() => {
    if (!isPlaying || !isQuestionActive || deadline === null) {
      return;
    }

    if (isAnswered && !isManualMusic) {
      return;
    }

    const tick = window.setInterval(() => {
      setNow(Date.now());
    }, 250);

    return () => window.clearInterval(tick);
  }, [isPlaying, isQuestionActive, isAnswered, isManualMusic, deadline]);

  // ======================================================
  // TIMEOUT
  // ======================================================

  useEffect(() => {
    if (
      !isPlaying ||
      !isQuestionActive ||
      !deadline ||
      !game?.currentTurn ||
      game.currentTurn.status !== "playing"
    ) {
      return;
    }

    const timeout = window.setTimeout(
      () => {
        resetQuestionTimer();

        run(expireQuestion, "Impossible de terminer la question.");
      },
      Math.max(0, deadline - Date.now()),
    );

    return () => window.clearTimeout(timeout);
  }, [
    isPlaying,
    isQuestionActive,
    deadline,
    game?.currentTurn,
    run,
    resetQuestionTimer,
  ]);

  // ======================================================
  // ENCHAINEMENT AUTOMATIQUE
  // ======================================================

  useEffect(() => {
    if (!isPlaying || game?.currentTurn?.status !== "finished") {
      return;
    }

    if (isManualMusic) {
      return;
    }

    if (autoAdvanceDelayMs == null) {
      return;
    }

    const timeout = window.setTimeout(
      () => nextRef.current(),
      autoAdvanceDelayMs,
    );

    return () => window.clearTimeout(timeout);
  }, [isPlaying, game?.currentTurn?.status, isManualMusic, autoAdvanceDelayMs]);

  // ======================================================
  // PROGRESSION
  // ======================================================

  const progress = useMemo(() => {
    if (!game || game.questions.length === 0) return 0;

    if (game.status === "finished") return 100;

    return Math.round(
      (game.currentQuestionIndex / game.questions.length) * 100,
    );
  }, [game]);

  // ======================================================
  // RETURN
  // ======================================================

  return {
    // État global
    game,
    currentQuestion,
    error,

    // Joueur courant
    currentPlayer,
    currentPlayerState,
    currentPlayerId,

    // Réponse individuelle
    currentAnswer,
    isAnswered,
    hasAnsweredCorrectly,
    hasFinishedAnswering,

    // Tentatives
    attemptsUsed,
    maxAttempts,
    remainingAttempts,

    // Joueurs
    activePlayers,
    isCurrentPlayerEliminated,

    // Progression du tour
    isTurnFinished,
    isQuestionActive,

    // Temps et progression
    remainingTime,
    progress,
    currentQuestionNumber: game ? game.currentQuestionIndex + 1 : 0,
    totalQuestions: game?.questions.length ?? 0,

    // Score
    score: currentPlayer?.stats.score ?? 0,

    // Statut de la partie
    isInitializing,
    isReady: game?.status === "ready",
    isPlaying,
    isFinished,

    // Actions
    initializeGame,
    start,
    activateQuestion,
    answer,
    skip,
    next,
  };
}
