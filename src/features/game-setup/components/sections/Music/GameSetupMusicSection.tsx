import type { CatalogMetadata } from "../../../../music/types/music.types";

import GenreSelector from "./components/GenreSelector";
import YearRangeSelector from "./components/YearRangeSelector";

interface Props {
  metadata: CatalogMetadata | null;
  metadataLoading: boolean;
  metadataError: string | null;

  selectedGenreIds: number[];
  unavailableGenreIds: number[];

  selectableYearRange: { min: number; max: number } | null;

  yearRange: [number, number];

  onToggleGenre: (genreId: number) => void;
  onUpdateYearRange: (range: [number, number]) => void;
}

export default function GameSetupMusicSection({
  metadata,
  metadataLoading,
  metadataError,
  selectedGenreIds,
  unavailableGenreIds,
  selectableYearRange,
  yearRange,
  onToggleGenre,
  onUpdateYearRange,
}: Props) {
  if (metadataLoading) {
    return <p className="text-gray-400 text-sm">Chargement du catalogue...</p>;
  }

  if (metadataError) {
    return <p className="text-red-400 text-sm">{metadataError}</p>;
  }

  const genres = metadata?.genres ?? [];

  return (
    <div className="space-y-8">
      <GenreSelector
        genres={genres}
        selectedGenreIds={selectedGenreIds}
        unavailableGenreIds={unavailableGenreIds}
        onToggle={onToggleGenre}
      />

      {metadata?.yearRange && selectableYearRange ? (
        <YearRangeSelector
          key={`${selectableYearRange.min}-${selectableYearRange.max}`}
          minYear={metadata.yearRange.min}
          maxYear={metadata.yearRange.max}
          selectableMinYear={selectableYearRange.min}
          selectableMaxYear={selectableYearRange.max}
          value={yearRange}
          onChange={onUpdateYearRange}
        />
      ) : (
        <p className="text-gray-400 text-sm">
          Aucune année disponible dans le catalogue.
        </p>
      )}
    </div>
  );
}
