interface Props {
  value: number;
  onChange: (value: number) => void;
}

import { GAME_SETUP_OPTIONS } from "../../../../utils/defaultGameConfig";

export default function QuestionFailsSelector({ value, onChange }: Props) {
  return (
    <section>
      <h3 className="text-white font-semibold mb-3">
        Max consécutives erreurs
      </h3>

      <div className="grid grid-cols-4 gap-3">
        {GAME_SETUP_OPTIONS.questionFails.map((count) => (
          <button
            key={count}
            type="button"
            onClick={() => onChange(count)}
            className={`
              rounded-xl py-3 border transition
              ${
                value === count
                  ? "bg-purple-600 border-purple-500 text-white"
                  : "bg-[#0D0D14] border-white/10 text-gray-400 hover:border-purple-500/40"
              }
            `}
          >
            {count}
          </button>
        ))}
      </div>
    </section>
  );
}
