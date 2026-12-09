import { supabase } from "../../../lib/supabase";
import type { QueryData } from "@supabase/supabase-js";

const TRACK_SELECT = `
  id,
  deezer_id,
  title,
  title_short,
  title_version,
  duration,
  release_date,
  explicit_lyrics,
  deezer_rank,
  difficulty_tier,

  album:albums!tracks_album_id_fkey (
    id,
    title,
    cover_md5,
    release_date,
    label,

    album_genres (
      genre:genres!album_genres_genre_id_fkey (
        id,
        name
      )
    )
  ),

  track_artists (
    role,
    position,
    artist:artists!track_artists_artist_id_fkey (
      id,
      name
    )
  )
`;

export function getTracksQuery() {
  return supabase
    .from("tracks")
    .select(TRACK_SELECT)
    .eq("quiz_eligible", true)
    .order("id", { ascending: true });
}

export type SupabaseTrackRow = QueryData<
  ReturnType<typeof getTracksQuery>
>[number];
