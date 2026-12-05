interface Props {
  value: number;
  onChange: (value: number) => void;
}

const QUESTION_COUNTS = [10, 20, 30, 50];

export default function QuestionCountSelector({ value, onChange }: Props) {
  return (
    <section>
      <h3 className="text-white font-semibold mb-3">Nombre de questions</h3>

      <div className="grid grid-cols-4 gap-3">
        {QUESTION_COUNTS.map((count) => (
          <button
            key={count}
            type="button"
            onClick={() => onChange(count)}
            className={`rounded-xl py-3 border transition font-semibold ${
              value === count
                ? "bg-purple-600 border-purple-500 text-white"
                : "bg-[#171721] border-white/10 text-gray-400 hover:border-purple-500"
            }`}
          >
            {count}
          </button>
        ))}
      </div>
    </section>
  );
}
