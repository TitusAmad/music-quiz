import { describe, it, expect } from "vitest";

import {
  createGame,
  startGame,
  getCurrentQuestion,
  submitAnswer,
  nextQuestion,
} from "./gameEngine";

import { getDefaultGameConfig } from "../../game-setup/utils/defaultGameConfig";

describe("gameEngine", () => {
  const config = {
    ...getDefaultGameConfig("solo"),
    questionCount: 10,
  };

  it("crée une partie dans l'état ready", () => {
    const game = createGame(config);

    expect(game.status).toBe("ready");
    expect(game.questions).toHaveLength(10);
    expect(game.score).toBe(0);
    expect(game.answers).toHaveLength(0);
  });

  it("démarre une partie", () => {
    const game = startGame(createGame(config));

    expect(game.status).toBe("in_progress");
    expect(game.startedAt).not.toBeNull();
  });

  it("récupère la question actuelle", () => {
    const game = startGame(createGame(config));

    expect(getCurrentQuestion(game)).not.toBeNull();
  });

  it("attribue 100 points pour une bonne réponse", () => {
    let game = startGame(createGame(config));

    const question = getCurrentQuestion(game)!;

    game = submitAnswer(game, question.correctAnswer);

    expect(game.score).toBe(100);
    expect(game.answers[0].isCorrect).toBe(true);
  });

  it("attribue zéro point pour une mauvaise réponse", () => {
    let game = startGame(createGame(config));

    const question = getCurrentQuestion(game)!;

    const wrongAnswer = question.options.find(
      (option) => option !== question.correctAnswer,
    )!;

    game = submitAnswer(game, wrongAnswer);

    expect(game.score).toBe(0);
    expect(game.answers[0].isCorrect).toBe(false);
  });

  it("refuse de passer à la question suivante sans réponse", () => {
    const game = startGame(createGame(config));

    expect(() => nextQuestion(game)).toThrow();
  });

  it("passe à la question suivante après une réponse", () => {
    let game = startGame(createGame(config));

    const firstQuestion = getCurrentQuestion(game)!;

    game = submitAnswer(game, firstQuestion.correctAnswer);
    game = nextQuestion(game);

    expect(game.currentQuestionIndex).toBe(1);
  });

  it("termine une partie après la dernière réponse", () => {
    let game = startGame(createGame(config));

    for (let i = 0; i < config.questionCount; i++) {
      const question = getCurrentQuestion(game)!;

      game = submitAnswer(game, question.correctAnswer);
      game = nextQuestion(game);
    }

    expect(game.status).toBe("finished");
    expect(game.finishedAt).not.toBeNull();
  });

  it("refuse de démarrer une partie déjà démarrée", () => {
    const game = startGame(createGame(config));

    expect(() => startGame(game)).toThrow();
  });

  it("refuse de répondre deux fois à la même question", () => {
    let game = startGame(createGame(config));

    const question = getCurrentQuestion(game)!;

    game = submitAnswer(game, question.correctAnswer);

    expect(() => submitAnswer(game, question.correctAnswer)).toThrow();
  });
});
