export interface ScoreContext {
  isCorrect: boolean;
  responseTimeMs: number;
  timeLimitMs: number;
  consecutiveCorrectAnswers: number;
}

export interface ScoreResult {
  basePoints: number;
  speedBonus: number;
  streakBonus: number;
  totalPoints: number;
}

export function calculateQuestionScore(context: ScoreContext): ScoreResult {
  if (!context.isCorrect) {
    return {
      basePoints: 0,
      speedBonus: 0,
      streakBonus: 0,
      totalPoints: 0,
    };
  }

  // Bonus de vitesse
  const responseRatio =
    context.timeLimitMs > 0 ? context.responseTimeMs / context.timeLimitMs : 1;

  let speedBonus = 0;

  if (responseRatio <= 0.1) {
    speedBonus = 50;
  } else if (responseRatio <= 0.25) {
    speedBonus = 40;
  } else if (responseRatio <= 0.5) {
    speedBonus = 25;
  } else if (responseRatio <= 0.75) {
    speedBonus = 10;
  }

  // Bonus de bonnes réponses consécutives
  let streakBonus = 0;

  if (context.consecutiveCorrectAnswers >= 5) {
    streakBonus = 40;
  } else if (context.consecutiveCorrectAnswers === 4) {
    streakBonus = 30;
  } else if (context.consecutiveCorrectAnswers === 3) {
    streakBonus = 20;
  } else if (context.consecutiveCorrectAnswers === 2) {
    streakBonus = 10;
  }

  const basePoints = 100;

  return {
    basePoints,
    speedBonus,
    streakBonus,
    totalPoints: basePoints + speedBonus + streakBonus,
  };
}
