import type { QuizQuestion } from "../types/question";
import type { PlayerAnswer } from "../types/game";

interface QuestionCardProps {
  question: QuizQuestion;
  /** null tant que la question n'a pas reçu de réponse */
  answer: PlayerAnswer | null;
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
  onSelect,
}: QuestionCardProps) {
  const isAnswered = answer !== null;

  // Seule l'option choisie par le joueur est colorée : la bonne réponse
  // n'est jamais révélée s'il ne l'a pas trouvée
  const getOptionState = (option: string): OptionState => {
    if (!answer) return "idle";
    if (answer.selectedAnswer === null) return "disabled";
    if (option === answer.selectedAnswer) {
      return answer.isCorrect ? "correct" : "incorrect";
    }
    return "disabled";
  };

  const feedback =
    answer && answer.selectedAnswer !== null
      ? answer.isCorrect
        ? {
            text: `Bonne réponse ! +${answer.pointsEarned} pts`,
            className: "text-emerald-300",
          }
        : { text: "Faux", className: "text-red-300" }
      : null; // pas de réponse : rien à afficher

  return (
    <article className="p-6 md:p-8 rounded-2xl border border-white/10 bg-[#171721]">
      <h2 className="text-2xl md:text-3xl font-bold text-white mb-6">
        {question.prompt}
      </h2>

      <ul className="grid gap-3 sm:grid-cols-2">
        {question.options.map((option) => (
          <li key={option}>
            <button
              type="button"
              disabled={isAnswered}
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

      <p
        role="status"
        aria-live="polite"
        className={`mt-6 min-h-6 text-sm font-semibold ${feedback?.className ?? ""}`}
      >
        {feedback?.text}
      </p>
    </article>
  );
}
