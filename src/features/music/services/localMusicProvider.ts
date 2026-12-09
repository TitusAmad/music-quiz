import tracksData from "../data/tracks.json";
import type { Track } from "../types/LocalMusic";

const tracks = tracksData as Track[];

export function LocgetAllTracks(): Track[] {
  return tracks;
}

export function LocgetTrackById(id: string): Track | undefined {
  return tracks.find((track) => track.id === id);
}
