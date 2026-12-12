import type { EndType } from "../../../../types/gameConfig";

interface Props {
  value: EndType;
  onChange: (mode: EndType) => void;
}

const modes: {
  value: EndType;
  title: string;
  description: string;
  icon: string;
}[] = [
  {
    value: "classic",
    title: "Tout le monde",
    description: "Passager Clandestin",
    icon: "👥",
  },
  {
    value: "first",
    title: "Premier arrivé",
    description: "Capitalisme",
    icon: "⚡",
  },
  {
    value: "death",
    title: "Mort Subite",
    description: "Erreur Fatale",
    icon: "💀",
  },
];

export default function GameEndTypeSelector({ value, onChange }: Props) {
  return (
    <section>
      <h3 className="text-white font-semibold mb-3">Règles de réponse</h3>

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
