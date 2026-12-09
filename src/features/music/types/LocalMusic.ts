export interface TrackArtist {
  artistId: string;
  name: string;
  role: "main" | "featured";
}

export interface Track {
  id: string;
  title: string;
  artists: TrackArtist[];
  album: string;
  releaseYear: number;
  genre?: string;
  audioUrl: string;
}
