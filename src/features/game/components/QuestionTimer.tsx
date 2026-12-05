interface QuestionTimerProps {
  remainingTime: number;
  totalTime: number;
  /** Vrai quand la question a reçu une réponse */
  isPaused: boolean;
}

export default function QuestionTimer({
  remainingTime,
  totalTime,
  isPaused,
}: QuestionTimerProps) {
  const ratio = totalTime > 0 ? remainingTime / totalTime : 0;
  const isUrgent = !isPaused && remainingTime <= 5;

  return (
    <div
      role="timer"
      aria-label={`Temps restant : ${remainingTime} secondes`}
      className="flex items-center gap-4"
    >
      <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ease-linear ${
            isUrgent ? "bg-red-500" : isPaused ? "bg-gray-500" : "bg-purple-400"
          }`}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>

      <span
        className={`w-12 text-right text-sm font-semibold tabular-nums ${
          isUrgent ? "text-red-400" : "text-gray-300"
        }`}
      >
        {remainingTime}s
      </span>
    </div>
  );
}
