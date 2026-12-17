import { useState } from "react";

import type { QuizQuestion } from "../types/question";
import type { PlayerStats, PlayerAnswer } from "../types/game";
import type { AnswerType } from "../../game-setup/types/gameConfig";

interface QuestionCardProps {
  question: QuizQuestion;
  answer: PlayerAnswer | null;
  stats: PlayerStats;

  answerType: AnswerType;
  attemptsUsed: number;
  maxAttempts: number;
  hasFinishedAnswering: boolean;

  onSelect: (option: string) => void;
}

type OptionState = "idle" | "correct" | "incorrect" | "disabled";

const OPTION_STYLES: Record<OptionState, string> = {
  idle: "bg-[#171721] border-white/10 text-white hover:border-purple-500/50 hover:bg-[#1D1D2A] hover:-translate-y-0.5",
  correct: "bg-emerald-500/10 border-emerald-500/50 text-emerald-300",
  incorrect: "bg-red-500/10 border-red-500/50 text-red-300",
  disabled: "bg-[#171721]/50 border-white/5 text-gray-500 opacity-60",
};

export default function QuestionCard({
  question,
  answer,
  stats,
  answerType,
  attemptsUsed,
  maxAttempts,
  hasFinishedAnswering,
  onSelect,
}: QuestionCardProps) {
  const [inputValue, setInputValue] = useState("");

  const isAnswered = answer !== null;
  const canAnswer = !hasFinishedAnswering && !isAnswered;

  const getOptionState = (option: string): OptionState => {
    if (!answer) return "idle";

    if (answer.selectedAnswer === null) return "disabled";

    if (option === answer.selectedAnswer) {
      return answer.isCorrect ? "correct" : "incorrect";
    }

    return "disabled";
  };

  const handleFreeSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const value = inputValue.trim();

    if (!value || !canAnswer) return;

    onSelect(value);
    setInputValue("");
  };

  return (
    <article className="p-6 md:p-8 rounded-2xl border border-white/10 bg-[#171721]">
      <h2 className="text-2xl md:text-3xl font-bold text-white mb-6">
        {question.prompt}
      </h2>

      {/* QCM */}
      {answerType === "qcm" && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {question.options.map((option) => (
            <li key={option}>
              <button
                type="button"
                disabled={!canAnswer}
                onClick={() => onSelect(option)}
                className={`w-full text-left px-5 py-4 rounded-xl border font-medium
                  transition-all duration-300 disabled:cursor-not-allowed
                  ${OPTION_STYLES[getOptionState(option)]}`}
              >
                {option}
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* FREE */}
      {answerType === "free" && (
        <form onSubmit={handleFreeSubmit} className="space-y-4">
          <div className="flex gap-3">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={!canAnswer}
              placeholder="Saisir votre réponse..."
              className="flex-1 min-w-0 px-4 py-3 rounded-xl
                bg-[#101019] border border-white/10 text-white
                placeholder:text-gray-500 focus:outline-none
                focus:border-purple-500 disabled:opacity-50"
            />

            <button
              type="submit"
              disabled={!canAnswer || !inputValue.trim()}
              className="px-5 py-3 rounded-xl bg-purple-500
                text-white font-semibold hover:bg-purple-400
                disabled:opacity-40 disabled:cursor-not-allowed
                transition"
            >
              Valider
            </button>
          </div>
        </form>
      )}

      {/* TENTATIVES */}
      {answerType === "free" && (
        <div className="mt-4 flex justify-between text-sm text-gray-400">
          <span>
            Tentatives : {attemptsUsed}/{maxAttempts}
          </span>

          <span>{Math.max(0, maxAttempts - attemptsUsed)} restante(s)</span>
        </div>
      )}

      {/* FEEDBACK INTERMEDIAIRE */}
      {answerType === "free" && attemptsUsed > 0 && !hasFinishedAnswering && (
        <p role="status" className="mt-4 text-red-300 font-medium">
          Mauvaise réponse. Vous pouvez réessayer.
        </p>
      )}

      {/* FEEDBACK FINAL */}
      {answer && (
        <div role="status" aria-live="polite" className="mt-6 space-y-3">
          {answer.isCorrect ? (
            <>
              <p className="text-emerald-300 font-semibold">
                Bonne réponse ! +{answer.pointsEarned} pts
              </p>

              {answer.speedBonus > 0 && (
                <div
                  className="flex items-center gap-3 p-3 rounded-xl
                  bg-amber-500/10 border border-amber-500/20"
                >
                  <span className="text-2xl">⚡</span>

                  <div>
                    <p className="text-amber-300 font-bold">
                      Bonus de rapidité !
                    </p>
                    <p className="text-sm text-amber-200/70">
                      +{answer.speedBonus} pts
                    </p>
                  </div>
                </div>
              )}

              {answer.streakBonus > 0 && (
                <div
                  className="flex items-center gap-3 p-3 rounded-xl
                  bg-orange-500/10 border border-orange-500/20"
                >
                  <span className="text-2xl">🔥</span>

                  <div>
                    <p className="text-orange-300 font-bold">
                      Série de {stats.consecutiveCorrectAnswers} !
                    </p>
                    <p className="text-sm text-orange-200/70">
                      +{answer.streakBonus} pts
                    </p>
                  </div>
                </div>
              )}
            </>
          ) : answer.result === "incorrect" ? (
            <p className="text-red-300 font-semibold">Mauvaise réponse.</p>
          ) : (
            <p className="text-gray-400 font-semibold">
              Question non répondue.
            </p>
          )}
        </div>
      )}
    </article>
  );
}
