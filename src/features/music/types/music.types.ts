export interface CatalogYearRange {
  min: number;
  max: number;
}

export interface GenreAvailability {
  id: number;
  name: string;
  minYear: number | null;
  maxYear: number | null;
  availableYears: number[];
}

export interface CatalogMetadata {
  genres: GenreAvailability[];
  yearRange: CatalogYearRange | null;
}

export interface CatalogDisco {
  artist: GameTrackArtist | null;
  album: GameTrackAlbum | null;
}

export interface GameTrackArtist {
  id: number;
  deezer_id: number;
  name: string;
  name_normalized: string;
  picture_md5: string | null;
}

export interface GameTrackAlbumGenre {
  genreId: number;
  nomGenre: string;
  genrePrimaire: boolean;
}

export interface GameTrackAlbum {
  id: number;
  deezer_id: number;
  artist_id: number | null;
  title: string;
  cover_md5: string | null;
  label: string | null;
  nb_tracks: number | null;
  duration: number | null;
  fans: number | null;
  release_date: string | null;
  release_year: number | null;
  genres: GameTrackAlbumGenre[];
}

export interface GameTrackAssociatedArtist {
  artiste_id: number;
  role: string;
}

export interface GameTrackData {
  id: number;
  deezer_id: number;
  artist_id: number | null;
  album_id: number | null;
  title: string;
  title_short: string | null;
  title_normalized: string;
  duration: number | null;
  track_position: number | null;
  release_date: string | null;
  release_year: number | null;
  deezer_rank: number | null;
  difficulty_tier: number | null;
  artists: GameTrackAssociatedArtist[];
}

export interface GameTrack {
  artist: GameTrackArtist | null;
  album: GameTrackAlbum | null;
  track: GameTrackData;
}

export interface GameTracksResult {
  tracks: GameTrack[];
  requested_count: number;
  returned_count: number;
  complete: boolean;
}

export interface GetGameTracksParams {
  genreIds: number[];
  yearRange: {
    min: number;
    max: number;
  };
  questionCount: number;
}
