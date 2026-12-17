import type { PlayerAnswer } from "../types/game";

interface GameResultsProps {
  playerId: string;
  score: number;
  answers: PlayerAnswer[];
  totalQuestions: number;
  onReplay: () => void;
}

export default function GameResults({
  playerId,
  score,
  answers,
  totalQuestions,
  onReplay,
}: GameResultsProps) {
  const playerAnswers = answers.filter(
    (answer) => answer.playerId === playerId,
  );

  const correctCount = playerAnswers.filter(
    (answer) => answer.result === "correct",
  ).length;

  const unansweredCount = playerAnswers.filter(
    (answer) => answer.result === "unanswered",
  ).length;

  const incorrectCount = playerAnswers.filter(
    (answer) => answer.result === "incorrect",
  ).length;

  const skippedCount = playerAnswers.filter(
    (answer) => answer.result === "skipped",
  ).length;

  const stats = [
    {
      label: "Bonnes réponses",
      value: correctCount,
      color: "text-emerald-300",
    },
    {
      label: "Erreurs",
      value: incorrectCount,
      color: "text-red-300",
    },
    {
      label: "Sans réponse",
      value: unansweredCount,
      color: "text-amber-300",
    },
  ];

  return (
    <section className="p-8 rounded-2xl border border-white/10 bg-[#171721] text-center">
      <span className="text-5xl">🏆</span>

      <p className="text-purple-400 font-medium mt-6 mb-2">PARTIE TERMINÉE</p>

      <h2 className="text-4xl md:text-5xl font-bold text-white">
        {score} <span className="text-2xl text-gray-400">points</span>
      </h2>

      <p className="text-gray-400 mt-3 text-lg">
        {correctCount} bonne{correctCount > 1 ? "s" : ""} réponse
        {correctCount > 1 ? "s" : ""} sur {totalQuestions}
      </p>

      <div className="grid grid-cols-3 gap-3 mt-8 mb-8">
        {stats.map(({ label, value, color }) => (
          <div
            key={label}
            className="p-4 rounded-xl bg-white/5 border border-white/5"
          >
            <p className={`text-2xl font-bold ${color}`}>{value}</p>
            <p className="text-xs text-gray-400 mt-1">{label}</p>
          </div>
        ))}
      </div>

      {skippedCount > 0 && (
        <p className="text-xs text-gray-500 mb-6">
          {skippedCount} question(s) ignorée(s) pour raison technique.
        </p>
      )}

      <button
        type="button"
        onClick={onReplay}
        className="px-8 py-3 rounded-xl bg-purple-500 font-semibold
          text-white hover:bg-purple-400 transition"
      >
        Rejouer
      </button>
    </section>
  );
}
