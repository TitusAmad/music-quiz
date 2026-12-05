interface Props {
  genres: string[];
  selectedGenres: string[];
  onToggle: (genre: string) => void;
}

export default function GenreSelector({
  genres,
  selectedGenres,
  onToggle,
}: Props) {
  return (
    <section>
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-white font-semibold">Genres musicaux</h3>

        <span className="text-gray-500 text-xs">Aucun sélectionné = Tous</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {genres.map((genre) => {
          const selected = selectedGenres.includes(genre);

          return (
            <button
              key={genre}
              type="button"
              onClick={() => onToggle(genre)}
              className={`px-4 py-2 rounded-full border text-sm transition ${
                selected
                  ? "bg-purple-600 border-purple-500 text-white"
                  : "bg-[#171721] border-white/10 text-gray-400 hover:border-purple-500"
              }`}
            >
              {genre}
            </button>
          );
        })}
      </div>
    </section>
  );
}
