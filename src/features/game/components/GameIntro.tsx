interface GameIntroProps {
  totalQuestions: number;
  timePerQuestion: number;
  onStart: () => void;
}

export default function GameIntro({
  totalQuestions,
  timePerQuestion,
  onStart,
}: GameIntroProps) {
  return (
    <section className="p-8 rounded-2xl border border-white/10 bg-[#171721] text-center">
      <span className="text-5xl">🎧</span>

      <p className="text-purple-400 font-medium mt-6 mb-2">PRÊT À JOUER ?</p>

      <h2 className="text-3xl md:text-4xl font-bold text-white">
        Teste tes connaissances
      </h2>

      <div className="flex justify-center gap-4 mt-6 mb-8">
        <span className="px-4 py-2 rounded-full bg-white/10 text-sm text-gray-300">
          {totalQuestions} questions
        </span>
        <span className="px-4 py-2 rounded-full bg-white/10 text-sm text-gray-300">
          {timePerQuestion} s par question
        </span>
      </div>

      <button
        type="button"
        onClick={onStart}
        className="group px-8 py-3 rounded-xl bg-purple-500
          font-semibold text-white hover:bg-purple-400 transition"
      >
        Commencer
        <span className="inline-block ml-2 transition-transform group-hover:translate-x-1">
          →
        </span>
      </button>
    </section>
  );
}
