interface Props {
  canSubmit: boolean;
  errors: string[];
  onSubmit: () => void;
}

export default function GameSetupFooter({
  canSubmit,
  errors,
  onSubmit,
}: Props) {
  return (
    <footer className="border-t border-white/10 pt-6 space-y-5">
      {/* Global configuration status */}
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-white">
          Configuration globale
        </p>

        <span
          className={`
            flex items-center gap-2 text-xs font-semibold
            ${canSubmit ? "text-green-400" : "text-gray-400"}
          `}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              canSubmit ? "bg-green-400" : "bg-gray-500"
            }`}
          />

          {canSubmit ? "Validée" : "En attente"}
        </span>
      </div>

      {/* Global validation errors */}
      {errors.length > 0 && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
          <p className="text-red-400 font-semibold mb-2">
            Configuration invalide
          </p>

          <ul className="text-sm text-red-300 space-y-1">
            {errors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Launch */}
      <button
        type="button"
        disabled={!canSubmit}
        onClick={onSubmit}
        className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold rounded-xl py-4 transition"
      >
        Lancer la partie →
      </button>
    </footer>
  );
}
