import type { GenreAvailability } from "../../../../../music/types/music.types";

interface Props {
  genres: GenreAvailability[];
  selectedGenreIds: number[];
  unavailableGenreIds: number[];
  onToggle: (genreId: number) => void;
}

export default function GenreSelector({
  genres,
  selectedGenreIds,
  unavailableGenreIds,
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
          const selected = selectedGenreIds.includes(genre.id);
          const unavailable = unavailableGenreIds.includes(genre.id);

          // Un genre déjà sélectionné reste désélectionnable.
          // Un genre indisponible ne peut pas être ajouté.
          //const disabled = unavailable && !selected;

          // On empeche un genre detre indispo pour permettre une exension période
          const disabled = false;

          return (
            <button
              key={genre.id}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              title={
                unavailable
                  ? "Hors de la période actuelle. Cliquez pour l'ajouter et étendre la période."
                  : undefined
              }
              onClick={() => onToggle(genre.id)}
              className={`
                px-4 py-2 rounded-full border text-sm transition
                ${
                  selected
                    ? unavailable
                      ? "bg-purple-900/40 border-purple-500/40 text-purple-300"
                      : "bg-purple-600 border-purple-500 text-white"
                    : unavailable
                      ? "bg-[#171721] border-white/5 text-gray-600 cursor-not-allowed opacity-50"
                      : "bg-[#171721] border-white/10 text-gray-400 hover:border-purple-500"
                }
              `}
            >
              {genre.name}
              {unavailable && " · Indisponible"}
            </button>
          );
        })}
      </div>
    </section>
  );
}
