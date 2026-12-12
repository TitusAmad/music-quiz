import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { GameConfig } from "../../game-setup/types/gameConfig";
import type { GameState } from "../types/game";

import {
  createGame,
  startGame,
  getCurrentQuestion,
  getCurrentAnswer,
  submitAnswer,
  skipQuestion,
  nextQuestion,
} from "../engine/gameEngine";

/** Délai après une réponse en mode AUTO */
const DEFAULT_AFTER_ANSWER_DELAY_MS = 3000;

interface UseGameOptions {
  config: GameConfig;
  autoAdvanceDelayMs?: number | null;
}

const getErrorMessage = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

export function useGame({
  config,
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

  const commit = useCallback((nextGame: GameState | null) => {
    gameRef.current = nextGame;
    setGame(nextGame);
  }, []);

  const startQuestionTimer = useCallback(() => {
    const t = Date.now();

    setNow(t);
    setDeadline(t + timePerQuestion * 1000);
  }, [timePerQuestion]);

  const resetQuestionTimer = useCallback(() => {
    questionActiveRef.current = false;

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

  const currentAnswer = useMemo(
    () => (game ? getCurrentAnswer(game) : null),
    [game],
  );

  const isAnswered = currentAnswer !== null;

  const wasUnanswered = currentAnswer?.selectedAnswer === null;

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
  // INITIALISATION
  // ======================================================

  const initializeGame = useCallback(async () => {
    const currentId = ++initializationId.current;

    setIsInitializing(true);
    setError(null);

    resetQuestionTimer();

    commit(null);

    try {
      const newGame = await createGame(config);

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
  }, [config, commit, resetQuestionTimer]);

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

    const question = getCurrentQuestion(current);

    if (!question) return false;

    const alreadyAnswered = current.answers.some(
      (answer) => answer.questionId === question.id,
    );

    if (alreadyAnswered) return false;

    questionActiveRef.current = true;

    startQuestionTimer();

    setIsQuestionActive(true);

    return true;
  }, [startQuestionTimer]);

  // ======================================================
  // REPONSE
  // ======================================================

  const answer = useCallback(
    (selectedAnswer: string | null) => {
      const current = gameRef.current;

      if (!current || !questionActiveRef.current) return;

      const question = getCurrentQuestion(current);

      if (!question) return;

      if (current.answers.some((a) => a.questionId === question.id)) {
        return;
      }

      run(
        (g) => submitAnswer(g, selectedAnswer),
        "Impossible d'enregistrer la réponse.",
      );
    },
    [run],
  );

  // ======================================================
  // QUESTION SUIVANTE
  // ======================================================

  const next = useCallback(() => {
    resetQuestionTimer();

    run(nextQuestion, "Impossible de passer à la question suivante.");
  }, [run, resetQuestionTimer]);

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
  // FIN DE L'EXTRAIT AUDIO
  // ======================================================

  const handleAudioEnded = useCallback(() => {
    if (!isManualMusic) return;

    const current = gameRef.current;

    if (!current || current.status !== "in_progress") return;

    nextRef.current();
  }, [isManualMusic]);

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
    if (!isPlaying || !isQuestionActive || isAnswered || deadline === null) {
      return;
    }

    const timeout = window.setTimeout(
      () => {
        setNow(deadline);
        answerRef.current(null);
      },
      Math.max(0, deadline - Date.now()),
    );

    return () => window.clearTimeout(timeout);
  }, [isPlaying, isQuestionActive, isAnswered, deadline]);

  // ======================================================
  // ENCHAINEMENT AUTOMATIQUE
  // ======================================================

  useEffect(() => {
    if (!isPlaying || !isQuestionActive || !isAnswered) {
      return;
    }

    if (wasUnanswered) {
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
  }, [
    isPlaying,
    isQuestionActive,
    isAnswered,
    wasUnanswered,
    isManualMusic,
    autoAdvanceDelayMs,
  ]);

  // ======================================================
  // PROGRESSION
  // ======================================================

  const progress = useMemo(() => {
    if (!game || game.questions.length === 0) return 0;

    return Math.round((game.answers.length / game.questions.length) * 100);
  }, [game]);

  // ======================================================
  // RETURN
  // ======================================================

  return {
    game,
    currentQuestion,
    currentAnswer,

    remainingTime,
    error,
    progress,

    score: game?.score ?? 0,

    currentQuestionNumber: game ? game.currentQuestionIndex + 1 : 0,

    totalQuestions: game?.questions.length ?? 0,

    isInitializing,
    isReady: game?.status === "ready",
    isPlaying,
    isFinished,
    isAnswered,
    isQuestionActive,

    initializeGame,
    start,
    activateQuestion,
    answer,
    skip,
    next,
    handleAudioEnded,
  };
}
