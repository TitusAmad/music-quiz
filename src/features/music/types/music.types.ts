export type ArtistRole = "main" | "featured";

export interface TrackArtist {
  id: number;
  name: string;
  role: ArtistRole;
}

export interface TrackAlbum {
  id: number;
  title: string;
  coverUrl?: string;
  releaseDate?: string;
  label?: string;
}

export interface TrackGenre {
  id: number;
  name: string;
}

export interface Track {
  id: number;
  deezerId: number;

  title: string;
  titleShort?: string;
  titleVersion?: string;

  artists: TrackArtist[];
  album?: TrackAlbum;
  genres: TrackGenre[];

  duration?: number;
  releaseDate?: string;
  releaseYear?: number;

  explicitLyrics?: boolean;
  deezerRank?: number;
  difficultyTier?: number;

  // Sera utilisé dans une prochaine étape
  audioUrl?: string;
}
