import { getTracksQuery } from "../queries/trackQuery";
import { mapSupabaseTrack } from "../mappers/trackMapper";
import type { Track } from "../types/music.types";

export async function getAllTracks(): Promise<Track[]> {
  const { data, error } = await getTracksQuery();

  if (error) {
    throw new Error(`Erreur récupération tracks : ${error.message}`);
  }

  return (data ?? []).map(mapSupabaseTrack);
}
