interface Props {
  value: boolean;
  onChange: (value: boolean) => void;
}

const OPTIONS = [
  { label: "Oui", optionValue: true },
  { label: "Non", optionValue: false },
];

export default function MusicPlaySelector({ value, onChange }: Props) {
  return (
    <section>
      <h3 className="text-white font-semibold">
        Musique jusqu'à la fin du temps
      </h3>

      <p className="text-sm text-gray-400 mt-1 mb-3">
        Après ta réponse, l'extrait continue de jouer jusqu'à la fin du temps
        imparti.
      </p>

      <div className="grid grid-cols-2 gap-3">
        {OPTIONS.map(({ label, optionValue }) => (
          <button
            key={label}
            type="button"
            onClick={() => onChange(optionValue)}
            className={`rounded-xl py-3 border transition ${
              value === optionValue
                ? "bg-purple-600 border-purple-500 text-white"
                : "bg-[#171721] border-white/10 text-gray-400"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
