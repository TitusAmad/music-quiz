import tracksData from "../data/tracks.json";
import type { Track } from "../types/music";

const tracks = tracksData as Track[];

export function getAllTracks(): Track[] {
  return tracks;
}

export function getTrackById(id: string): Track | undefined {
  return tracks.find((track) => track.id === id);
}
