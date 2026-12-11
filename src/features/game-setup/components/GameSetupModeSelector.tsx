import type { GameSetupMode } from "../types/gameProfile";

interface Props {
  value: GameSetupMode;
  onChange: (mode: GameSetupMode) => void;
}

const modes: {
  value: GameSetupMode;
  title: string;
  description: string;
  icon: string;
}[] = [
  {
    value: "manual",
    title: "Manuel",
    description: "Personnalise tes paramètres de jeu.",
    icon: "🎛️",
  },
  {
    value: "preset",
    title: "Prédéfini",
    description:
      "Choisis une difficulté et laisse le jeu configurer ta partie.",
    icon: "✨",
  },
];

export default function GameSetupModeSelector({ value, onChange }: Props) {
  return (
    <section>
      <h3 className="text-white font-semibold mb-3">Mode de configuration</h3>

      <div className="grid grid-cols-2 gap-3">
        {modes.map((mode) => {
          const selected = value === mode.value;

          return (
            <button
              key={mode.value}
              type="button"
              onClick={() => onChange(mode.value)}
              aria-pressed={selected}
              className={`text-left rounded-xl border p-4 transition ${
                selected
                  ? "bg-purple-600/15 border-purple-500 ring-1 ring-purple-500/30"
                  : "bg-[#171721] border-white/10 hover:border-white/30"
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-2xl">{mode.icon}</span>

                {selected && (
                  <span className="text-purple-400 text-sm font-medium">
                    ✓ Sélectionné
                  </span>
                )}
              </div>

              <p className="text-white font-semibold">{mode.title}</p>

              <p className="text-gray-400 text-xs mt-1 leading-relaxed">
                {mode.description}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
