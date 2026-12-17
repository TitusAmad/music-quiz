import { useCallback, useEffect, useRef } from "react";

import type { GameConfig } from "../features/game-setup/types/gameConfig";
import type { AudioTrack, GamePlayerInput } from "../features/game/types/game";

import { useGame } from "../features/game/hooks/useGame";
import { useGameAudio } from "../features/game/hooks/useGameAudio";

import GameIntro from "../features/game/components/GameIntro";
import GameHeader from "../features/game/components/GameHeader";
import QuestionTimer from "../features/game/components/QuestionTimer";
import QuestionCard from "../features/game/components/QuestionCard";
import GameResults from "../features/game/components/GameResults";
import AudioPlayer from "../features/game/components/AudioPlayer";

const EMPTY_AUDIO_TRACKS: AudioTrack[] = [];

interface GamePageProps {
  config: GameConfig;
  players: GamePlayerInput[];
  currentPlayerId: string;
}

export default function GamePage({
  config,
  players,
  currentPlayerId,
}: GamePageProps) {
  const {
    game,
    currentQuestion,
    currentAnswer,
    currentPlayer,
    remainingTime,
    error,
    progress,
    score,
    currentQuestionNumber,
    totalQuestions,
    isInitializing,
    isReady,
    isPlaying,
    isFinished,
    isQuestionActive,
    isTurnFinished,
    attemptsUsed,
    maxAttempts,
    hasFinishedAnswering,
    initializeGame,
    start,
    activateQuestion,
    answer,
    skip,
    next,
  } = useGame({
    config,
    players,
    currentPlayerId,
  });

  const hasAudioEnded = useRef(false);

  // ======================================================
  // 1. INITIALISATION
  // ======================================================

  useEffect(() => {
    initializeGame();
  }, [initializeGame]);

  // ======================================================
  // 2. GESTION AUDIO
  // ======================================================

  const audioTracks = game?.audioTracks ?? EMPTY_AUDIO_TRACKS;

  const { currentAudio, currentStatus, isAudioReady, isAudioUnavailable } =
    useGameAudio({
      tracks: audioTracks,
      currentTrackId: currentQuestion?.trackId ?? null,
      preloadCount: 2,
    });

  const shouldPlay = isPlaying && isAudioReady;
  const stopPlayback = false;

  // ======================================================
  // 4. EVENEMENTS AUDIO
  // ======================================================

  const handleStarted = useCallback(() => {
    activateQuestion();
  }, [activateQuestion]);

  const handleAudioError = useCallback(() => {
    skip();
  }, [skip]);

  const lastAdvancedQuestionId = useRef<string | null>(null);

  const handleNext = useCallback(() => {
    const questionId = currentQuestion?.id;

    if (!questionId || lastAdvancedQuestionId.current === questionId) {
      return;
    }

    lastAdvancedQuestionId.current = questionId;
    hasAudioEnded.current = false;

    next();
  }, [currentQuestion?.id, next]);

  const handleAudioEnded = useCallback(() => {
    if (config.musicPlaying !== "manual") return;

    hasAudioEnded.current = true;

    if (isTurnFinished) {
      handleNext();
    }
  }, [config.musicPlaying, isTurnFinished, handleNext]);

  useEffect(() => {
    if (
      !isPlaying ||
      !isTurnFinished ||
      !hasAudioEnded.current ||
      config.musicPlaying !== "manual"
    ) {
      return;
    }

    handleNext();
  }, [isPlaying, isTurnFinished, config.musicPlaying, handleNext]);

  // ======================================================
  // 5. QUESTION INDISPONIBLE
  // ======================================================

  useEffect(() => {
    if (!isPlaying || isQuestionActive || isTurnFinished) return;

    if (isAudioUnavailable) {
      skip();
    }
  }, [isPlaying, isQuestionActive, isTurnFinished, isAudioUnavailable, skip]);

  // ======================================================
  // 7. INITIALISATION EN ATTENTE
  // ======================================================

  if (!game) {
    return (
      <main className="max-w-3xl mx-auto px-6 py-10">
        {error ? (
          <div
            role="alert"
            className="p-6 rounded-2xl border border-red-500/30 bg-red-500/10"
          >
            <p className="text-red-300 mb-4">{error}</p>

            <button
              type="button"
              onClick={initializeGame}
              className="px-4 py-2 rounded-lg border border-white/10
                text-sm text-gray-300 hover:bg-white/5
                hover:text-white transition"
            >
              Réessayer
            </button>
          </div>
        ) : (
          <p className="text-gray-400 text-lg">
            {isInitializing
              ? "Préparation de la partie…"
              : "Initialisation en attente…"}
          </p>
        )}
      </main>
    );
  }

  // ======================================================
  // 8. AFFICHAGE
  // ======================================================

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      {isReady && (
        <GameIntro
          totalQuestions={totalQuestions}
          timePerQuestion={config.timePerQuestion}
          onStart={start}
        />
      )}

      {isFinished && (
        <GameResults
          playerId={currentPlayerId}
          score={score}
          answers={game.answers}
          totalQuestions={totalQuestions}
          onReplay={initializeGame}
        />
      )}

      {isPlaying && currentQuestion && (
        <section className="space-y-6">
          <GameHeader
            questionNumber={currentQuestionNumber}
            totalQuestions={totalQuestions}
            score={score}
            progress={progress}
            username={currentPlayer?.username}
            consecutiveIncorrectAnswers={
              currentPlayer?.stats.consecutiveIncorrectAnswers
            }
            maxFails={config.maxFails}
            showFails={config.eliminationType !== "none"}
          />

          <QuestionTimer
            remainingTime={remainingTime}
            totalTime={config.timePerQuestion}
            isPaused={!isQuestionActive}
          />

          <AudioPlayer
            key={currentQuestion.trackId}
            audio={currentAudio}
            shouldPlay={shouldPlay}
            stopPlayback={stopPlayback}
            onStarted={handleStarted}
            onError={handleAudioError}
            onEnded={handleAudioEnded}
          />

          {!isQuestionActive && (
            <p className="text-gray-400 text-sm">
              {currentStatus === "error"
                ? "Morceau indisponible…"
                : currentStatus === "ready"
                  ? "Démarrage de la lecture…"
                  : "Préparation du morceau…"}
            </p>
          )}

          {!currentPlayer?.isEliminated && (
            <QuestionCard
              key={currentQuestion.id}
              question={currentQuestion}
              answer={currentAnswer}
              stats={
                currentPlayer?.stats ?? {
                  score: 0,
                  consecutiveCorrectAnswers: 0,
                  consecutiveIncorrectAnswers: 0,
                }
              }
              answerType={config.answerType}
              attemptsUsed={attemptsUsed}
              maxAttempts={maxAttempts}
              hasFinishedAnswering={hasFinishedAnswering}
              onSelect={answer}
            />
          )}

          {currentPlayer?.isEliminated && (
            <p className="text-red-300 font-semibold text-center">
              Vous avez été éliminé de la partie.
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="text-sm text-red-300 bg-red-500/10
                border border-red-500/30 rounded-lg px-4 py-3"
            >
              {error}
            </p>
          )}

          {isTurnFinished && config.musicPlaying === "manual" && (
            <button
              type="button"
              onClick={handleNext}
              className="w-full px-6 py-3 rounded-xl bg-purple-500
                font-semibold text-white hover:bg-purple-400 transition"
            >
              {currentQuestionNumber === totalQuestions
                ? "Voir les résultats"
                : "Question suivante →"}
            </button>
          )}
        </section>
      )}
    </div>
  );
}
