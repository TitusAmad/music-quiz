import type { QuestionType } from "../../../../../game/types/question";

interface Props {
  selectedTypes: QuestionType[];
  onToggle: (type: QuestionType) => void;
}

const QUESTION_TYPES: {
  value: QuestionType;
  label: string;
}[] = [
  { value: "title", label: "Titre du morceau" },
  { value: "artist", label: "Artiste" },
  { value: "album", label: "Album" },
  { value: "releaseYear", label: "Année de sortie" },
];

export default function QuestionTypeSelector({
  selectedTypes,
  onToggle,
}: Props) {
  return (
    <section>
      <h3 className="text-white font-semibold mb-3">Types de questions</h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {QUESTION_TYPES.map((type) => {
          const selected = selectedTypes.includes(type.value);

          return (
            <button
              key={type.value}
              type="button"
              onClick={() => onToggle(type.value)}
              className={`flex items-center justify-between p-4 rounded-xl border transition ${
                selected
                  ? "bg-purple-600/15 border-purple-500 text-white"
                  : "bg-[#171721] border-white/10 text-gray-400 hover:border-purple-500"
              }`}
            >
              <span>{type.label}</span>

              <span>{selected ? "✓" : "+"}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
