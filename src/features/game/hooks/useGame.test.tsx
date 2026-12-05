import { describe, it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";

import { useGame } from "./useGame";
import { getDefaultGameConfig } from "../../game-setup/utils/defaultGameConfig";

describe("useGame", () => {
  const config = {
    ...getDefaultGameConfig("solo"),
    questionCount: 10,
  };

  it("initialise une partie", () => {
    const { result } = renderHook(() => useGame({ config }));

    act(() => {
      result.current.initializeGame();
    });

    expect(result.current.game).not.toBeNull();
    expect(result.current.isReady).toBe(true);
    expect(result.current.totalQuestions).toBe(10);
  });

  it("démarre une partie", () => {
    const { result } = renderHook(() => useGame({ config }));

    act(() => {
      result.current.initializeGame();
    });

    act(() => {
      result.current.start();
    });

    expect(result.current.isPlaying).toBe(true);
  });

  it("enregistre une réponse", () => {
    const { result } = renderHook(() => useGame({ config }));

    act(() => {
      result.current.initializeGame();
      result.current.start();
    });

    const correctAnswer = result.current.currentQuestion!.correctAnswer;

    act(() => {
      result.current.answer(correctAnswer);
    });

    expect(result.current.isAnswered).toBe(true);
    expect(result.current.score).toBe(100);
  });

  it("passe à la question suivante", () => {
    const { result } = renderHook(() => useGame({ config }));

    act(() => {
      result.current.initializeGame();
      result.current.start();
    });

    act(() => {
      result.current.answer(result.current.currentQuestion!.correctAnswer);
    });

    act(() => {
      result.current.next();
    });

    expect(result.current.currentQuestionNumber).toBe(2);
  });

  it("gère le chronomètre", () => {
    vi.useFakeTimers();

    const { result } = renderHook(() =>
      useGame({
        config: {
          ...config,
          timePerQuestion: 10,
        },
      }),
    );

    act(() => {
      result.current.initializeGame();
      result.current.start();
    });

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(result.current.remainingTime).toBe(7);

    vi.useRealTimers();
  });
});
