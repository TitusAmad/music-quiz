// music/utils/audioUrl.ts
export default function getTrackAudioUrl(trackId: string): string {
  return `/audio/${trackId}.mp3`;
}
