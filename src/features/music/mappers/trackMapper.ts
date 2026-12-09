import type { Track, ArtistRole } from "../types/music.types";
import type { SupabaseTrackRow } from "../queries/trackQuery";

function mapArtistRole(role: string): ArtistRole {
  return role.toLowerCase() === "featured" ? "featured" : "main";
}

export function mapSupabaseTrack(data: SupabaseTrackRow): Track {
  // ARTISTS
  const artists = data.track_artists
    .sort((a, b) => a.position - b.position)
    .map((item) => ({
      id: item.artist.id,
      name: item.artist.name,
      role: mapArtistRole(item.role),
    }));

  // ALBUM
  const album = data.album
    ? {
        id: data.album.id,
        title: data.album.title,
        coverUrl: data.album.cover_md5
          ? `https://cdn-images.dzcdn.net/images/cover/${data.album.cover_md5}/250x250-000000-80-0-0.jpg`
          : undefined,
        releaseDate: data.album.release_date ?? undefined,
        label: data.album.label ?? undefined,
      }
    : undefined;

  // GENRES
  const genres = (data.album?.album_genres ?? []).map((item) => ({
    id: item.genre.id,
    name: item.genre.name,
  }));

  // TRACK
  return {
    id: data.id,
    deezerId: data.deezer_id,

    title: data.title,
    titleShort: data.title_short ?? undefined,
    titleVersion: data.title_version ?? undefined,

    artists,
    album,
    genres,

    duration: data.duration ?? undefined,

    releaseDate: data.release_date ?? undefined,

    releaseYear: data.release_date
      ? Number(data.release_date.substring(0, 4))
      : undefined,

    explicitLyrics: data.explicit_lyrics ?? undefined,
    deezerRank: data.deezer_rank ?? undefined,
    difficultyTier: data.difficulty_tier ?? undefined,
  };
}
