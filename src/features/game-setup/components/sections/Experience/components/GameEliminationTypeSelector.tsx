import type { EliminationType } from "../../../../types/gameConfig";

interface Props {
  value: EliminationType;
  onChange: (mode: EliminationType) => void;
}

const modes: {
  value: EliminationType;
  title: string;
  description: string;
  icon: string;
}[] = [
  {
    value: "none",
    title: "Survie",
    description: "Démographie galopante",
    icon: "👥",
  },
  {
    value: "death",
    title: "Mort Subite",
    description: "Erreur Fatale",
    icon: "💀",
  },
  {
    value: "hard-death",
    title: "Roulette Russe",
    description: "Tir ou Crève",
    icon: "💀",
  },
];

export default function GameEliminationTypeSelector({
  value,
  onChange,
}: Props) {
  return (
    <section>
      <h3 className="text-white font-semibold mb-3">Règles d'élimination</h3>

      <div>
        <div className="grid grid-cols-3 gap-3">
          {modes.map((mode) => {
            const selected = value === mode.value;

            return (
              <button
                key={mode.value}
                type="button"
                onClick={() => onChange(mode.value)}
                aria-pressed={selected}
                className={`rounded-xl border p-3 text-left transition ${
                  selected
                    ? "bg-purple-600/15 border-purple-500 ring-1 ring-purple-500/30"
                    : "bg-[#171721] border-white/10 hover:border-white/30"
                }`}
              >
                <div className="text-2xl mb-2">{mode.icon}</div>

                <p className="text-white font-semibold">{mode.title}</p>

                <p className="text-gray-400 text-xs mt-1">{mode.description}</p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
