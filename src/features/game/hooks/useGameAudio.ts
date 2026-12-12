import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";

import { PreviewManager } from "../../music/audio/preview/PreviewManager";
import { AudioManager } from "../../music/audio/manager/audioManager";

import type { AudioTrack } from "../../../features/game/types/game";
import type { AudioStatus } from "../../music/audio/types/audioManager.types";

interface UseGameAudioOptions {
  tracks: AudioTrack[];
  currentTrackId: number | null;
  preloadCount?: number;
}

interface UseGameAudioReturn {
  currentAudio: HTMLAudioElement | null;
  currentStatus: AudioStatus;
  currentError: string | null;

  isAudioReady: boolean;
  isAudioUnavailable: boolean;
}

export function useGameAudio({
  tracks,
  currentTrackId,
  preloadCount = 2,
}: UseGameAudioOptions): UseGameAudioReturn {
  // ======================================================
  // 1. CREATION DES GESTIONNAIRES
  // ======================================================

  const managers = useMemo(
    () => ({
      preview: new PreviewManager({
        preloadCount,
        retryCount: 1,
      }),

      audio: new AudioManager({
        preloadCount,
      }),
    }),
    [preloadCount],
  );

  const { preview: previewManager, audio: audioManager } = managers;

  // ======================================================
  // 2. OBSERVATION
  // ======================================================

  const previewState = useSyncExternalStore(
    previewManager.subscribe,
    previewManager.getSnapshot,
    previewManager.getSnapshot,
  );

  const audioState = useSyncExternalStore(
    audioManager.subscribe,
    audioManager.getSnapshot,
    audioManager.getSnapshot,
  );

  // ======================================================
  // 3. SUIVI DES PREVIEWS DEJA TRANSMISES
  // ======================================================

  const forwardedPreviews = useRef(new Map<number, string>());

  const forwardedErrors = useRef(new Set<number>());

  // ======================================================
  // 4. INITIALISATION
  // ======================================================

  useEffect(() => {
    const trackIds = tracks.map((track) => track.trackId);

    forwardedPreviews.current.clear();
    forwardedErrors.current.clear();

    previewManager.initialize(tracks);

    audioManager.initialize(trackIds);

    return () => {
      // Reset plutôt que destroy :
      // permet de supporter le cycle de vérification
      // des effets de React StrictMode.
      previewManager.reset();
      audioManager.reset();

      forwardedPreviews.current.clear();
      forwardedErrors.current.clear();
    };
  }, [tracks, previewManager, audioManager]);

  // ======================================================
  // 5. SYNCHRONISATION PREVIEWS -> AUDIOS
  // ======================================================

  useEffect(() => {
    for (const [trackId, preview] of previewState.previews) {
      if (preview.status === "ready" && preview.url) {
        const previousUrl = forwardedPreviews.current.get(trackId);

        if (previousUrl === preview.url) continue;

        forwardedPreviews.current.set(trackId, preview.url);

        forwardedErrors.current.delete(trackId);

        audioManager.setPreview(trackId, preview.url);
      }

      if (preview.status === "error") {
        if (forwardedErrors.current.has(trackId)) {
          continue;
        }

        forwardedErrors.current.add(trackId);

        audioManager.setUnavailable(
          trackId,
          preview.error ?? "Preview indisponible.",
        );
      }
    }
  }, [previewState, audioManager]);

  // ======================================================
  // 6. CALCUL DE LA POSITION COURANTE
  // ======================================================

  const currentIndex = useMemo(() => {
    if (currentTrackId === null) return -1;

    return tracks.findIndex((track) => track.trackId === currentTrackId);
  }, [tracks, currentTrackId]);

  // ======================================================
  // 7. GESTION DE LA FENETRE DE PRECHARGEMENT
  // ======================================================

  useEffect(() => {
    if (currentIndex < 0) return;

    previewManager.preloadFrom(currentIndex);

    audioManager.preloadFrom(currentIndex);
  }, [currentIndex, previewManager, audioManager]);

  // ======================================================
  // 8. AUDIO COURANT
  // ======================================================

  const currentEntry =
    currentTrackId === null
      ? null
      : (audioState.audios.get(currentTrackId) ?? null);

  const currentStatus: AudioStatus = currentEntry?.status ?? "pending";

  const currentAudio =
    currentStatus === "ready" ? (currentEntry?.audio ?? null) : null;

  const currentError = currentEntry?.error ?? null;

  // ======================================================
  // 9. EXPOSITION
  // ======================================================

  return {
    currentAudio,
    currentStatus,
    currentError,

    isAudioReady: currentStatus === "ready",

    isAudioUnavailable: currentStatus === "error",
  };
}
