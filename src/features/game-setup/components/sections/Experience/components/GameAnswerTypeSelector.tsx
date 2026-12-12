import type { AnswerType } from "../../../../types/gameConfig";

interface Props {
  value: AnswerType;
  onChange: (mode: AnswerType) => void;
}

const modes: {
  value: AnswerType;
  title: string;
  description: string;
  icon: string;
}[] = [
  {
    value: "qcm",
    title: "QCM",
    description: "Classic Sheet",
    icon: "🎯",
  },
  {
    value: "free",
    title: "Réponse libre",
    description: "Face à toi même",
    icon: "✍️",
  },
];

export default function GameAnswerTypeSelector({ value, onChange }: Props) {
  return (
    <section>
      <h3 className="text-white font-semibold mb-3">Types de réponse</h3>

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
