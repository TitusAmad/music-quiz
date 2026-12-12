// URL PREVIEW
export type PreviewStatus = "pending" | "loading" | "ready" | "error";

export interface PreviewEntry {
  readonly trackId: number;
  readonly deezerId: number;
  readonly status: PreviewStatus;
  readonly url: string | null;
  readonly error: string | null;
}

export interface PreviewManagerConfig {
  /** Nombre de previews à anticiper */
  preloadCount: number;

  /** Nombre de nouvelles tentatives après un échec */
  retryCount: number;
}

export interface PreviewManagerState {
  previews: ReadonlyMap<number, PreviewEntry>;
}

export const DEFAULT_PREVIEW_CONFIG: PreviewManagerConfig = {
  preloadCount: 2,
  retryCount: 1,
};

// AUDIO PREVIEW

export type AudioStatus = "pending" | "loading" | "ready" | "error";

export interface AudioEntry {
  trackId: number;
  status: AudioStatus;
  audio: HTMLAudioElement | null;
  error: string | null;
}

export interface AudioManagerConfig {
  /** Nombre de fichiers audio à anticiper */
  preloadCount: number;
}

export interface AudioManagerState {
  audios: ReadonlyMap<number, AudioEntry>;
}

export const DEFAULT_AUDIO_CONFIG: AudioManagerConfig = {
  preloadCount: 2,
};
