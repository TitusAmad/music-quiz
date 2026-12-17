interface GameHeaderProps {
  questionNumber: number;
  totalQuestions: number;
  score: number;
  progress: number;

  username?: string;
  consecutiveIncorrectAnswers?: number;
  maxFails?: number;
  showFails?: boolean;
}

export default function GameHeader({
  questionNumber,
  totalQuestions,
  score,
  progress,
  username,
  consecutiveIncorrectAnswers = 0,
  maxFails = 0,
  showFails = false,
}: GameHeaderProps) {
  return (
    <header>
      <div className="flex items-end justify-between mb-3">
        <div>
          {username && <p className="text-gray-400 text-sm mb-1">{username}</p>}

          <p className="text-purple-400 text-sm font-medium">QUESTION</p>

          <p className="text-2xl font-bold text-white">
            {questionNumber}
            <span className="text-gray-500"> / {totalQuestions}</span>
          </p>
        </div>

        <div className="text-right">
          <p className="text-gray-400 text-sm">Score</p>
          <p className="text-2xl font-bold text-white">{score}</p>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label="Progression de la partie"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        className="h-2 w-full rounded-full bg-white/10 overflow-hidden"
      >
        <div
          className="h-full rounded-full bg-purple-500 transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      {showFails && (
        <p className="mt-3 text-sm text-gray-400">
          Erreurs consécutives :{" "}
          <span className="text-white font-semibold">
            {consecutiveIncorrectAnswers}/{maxFails}
          </span>
        </p>
      )}
    </header>
  );
}
