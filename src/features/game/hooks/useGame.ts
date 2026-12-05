import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { GameConfig } from "../../game-setup/types/gameConfig";
import type { GameState } from "../types/game";

import {
  createGame,
  startGame,
  getCurrentQuestion,
  getCurrentAnswer,
  submitAnswer,
  nextQuestion,
} from "../engine/gameEngine";

/** Délai d'écoute après une réponse quand la musique ne va pas jusqu'à la fin du temps */
const DEFAULT_AFTER_ANSWER_DELAY_MS = 6000;
/** Délai quand le temps est écoulé sans réponse */
const UNANSWERED_ADVANCE_DELAY_MS = 1500;
/** Plancher quand la musique va jusqu'à la fin (évite un enchaînement instantané) */
const MIN_ADVANCE_DELAY_MS = 800;

interface UseGameOptions {
  config: GameConfig;
  /** Délai après une réponse (mode « musique non prolongée »). null = passage manuel via next(). */
  autoAdvanceDelayMs?: number | null;
}

const getErrorMessage = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

export function useGame({
  config,
  autoAdvanceDelayMs = DEFAULT_AFTER_ANSWER_DELAY_MS,
}: UseGameOptions) {
  const { keepMusicUntilEnd, timePerQuestion } = config;

  const [game, setGame] = useState<GameState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  const gameRef = useRef<GameState | null>(null);

  const commit = useCallback((nextGame: GameState | null) => {
    gameRef.current = nextGame;
    setGame(nextGame);
  }, []);

  const startQuestionTimer = useCallback(() => {
    const t = Date.now();
    setNow(t);
    setDeadline(t + timePerQuestion * 1000);
  }, [timePerQuestion]);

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

  // --- Dérivés ---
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

  const remainingTime =
    deadline === null
      ? timePerQuestion
      : Math.min(
          timePerQuestion,
          Math.max(0, Math.ceil((deadline - now) / 1000)),
        );

  // --- Actions ---
  const initializeGame = useCallback(() => {
    try {
      commit(createGame(config));
      setDeadline(null);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err, "Impossible de créer la partie."));
    }
  }, [config, commit]);

  const start = useCallback(() => {
    if (run(startGame, "Impossible de démarrer la partie.")) {
      startQuestionTimer();
    }
  }, [run, startQuestionTimer]);

  const answer = useCallback(
    (selectedAnswer: string | null) => {
      const current = gameRef.current;
      if (!current) return;

      // Double soumission (clic tardif + timeout) : no-op silencieux
      const question = getCurrentQuestion(current);
      if (!question) return;
      if (current.answers.some((a) => a.questionId === question.id)) return;

      run(
        (g) => submitAnswer(g, selectedAnswer),
        "Impossible d'enregistrer la réponse.",
      );
    },
    [run],
  );

  const next = useCallback(() => {
    if (run(nextQuestion, "Impossible de passer à la question suivante.")) {
      startQuestionTimer();
    }
  }, [run, startQuestionTimer]);

  const answerRef = useRef(answer);
  useEffect(() => {
    answerRef.current = answer;
  }, [answer]);

  // --- Affichage du temps : continue après la réponse si la musique va jusqu'au bout ---
  useEffect(() => {
    if (!isPlaying || deadline === null) return;
    if (isAnswered && !keepMusicUntilEnd) return;

    const tick = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(tick);
  }, [isPlaying, isAnswered, keepMusicUntilEnd, deadline]);

  // --- Timeout : réponse « null » si le temps expire sans réponse ---
  useEffect(() => {
    if (!isPlaying || isAnswered || deadline === null) return;

    const timeout = window.setTimeout(
      () => {
        setNow(deadline); // force l'affichage à 0
        answerRef.current(null);
      },
      Math.max(0, deadline - Date.now()),
    );

    return () => window.clearTimeout(timeout);
  }, [isPlaying, isAnswered, deadline]);

  // --- Enchaînement automatique après une réponse ---
  useEffect(() => {
    if (autoAdvanceDelayMs == null) return;
    if (!isPlaying || !isAnswered || deadline === null) return;

    let delay: number;
    if (wasUnanswered) {
      delay = UNANSWERED_ADVANCE_DELAY_MS;
    } else if (keepMusicUntilEnd) {
      delay = Math.max(MIN_ADVANCE_DELAY_MS, deadline - Date.now());
    } else {
      delay = autoAdvanceDelayMs;
    }

    const timeout = window.setTimeout(next, delay);
    return () => window.clearTimeout(timeout);
  }, [
    isPlaying,
    isAnswered,
    wasUnanswered,
    keepMusicUntilEnd,
    deadline,
    autoAdvanceDelayMs,
    next,
  ]);

  // --- Progression ---
  const progress = useMemo(() => {
    if (!game || game.questions.length === 0) return 0;
    return Math.round((game.answers.length / game.questions.length) * 100);
  }, [game]);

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

    isReady: game?.status === "ready",
    isPlaying,
    isFinished: game?.status === "finished",
    isAnswered,

    initializeGame,
    start,
    answer,
    next,
  };
}
