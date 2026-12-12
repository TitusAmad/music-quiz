import { useEffect, useRef } from "react";

interface AudioPlayerProps {
  audio: HTMLAudioElement | null;
  shouldPlay: boolean;
  stopPlayback?: boolean;

  onReady?: () => void;
  onStarted?: () => void;
  onError?: (error: Error) => void;
  onEnded?: () => void;
}

export default function AudioPlayer({
  audio,
  shouldPlay,
  stopPlayback = false,
  onReady,
  onStarted,
  onError,
  onEnded,
}: AudioPlayerProps) {
  const playbackId = useRef(0);

  // ======================================================
  // 1. OBSERVATION DE L'ELEMENT AUDIO
  // ======================================================

  useEffect(() => {
    if (!audio) return;

    const handleCanPlay = () => {
      onReady?.();
    };

    const handleError = () => {
      onError?.(new Error("Impossible de charger le fichier audio."));
    };

    const handleEnded = () => {
      onEnded?.();
    };

    audio.addEventListener("canplay", handleCanPlay);
    audio.addEventListener("error", handleError);
    audio.addEventListener("ended", handleEnded);

    if (audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
      handleCanPlay();
    }

    return () => {
      audio.removeEventListener("canplay", handleCanPlay);
      audio.removeEventListener("error", handleError);
      audio.removeEventListener("ended", handleEnded);
    };
  }, [audio, onReady, onError, onEnded]);

  // ======================================================
  // 2. GESTION DE LA LECTURE
  // ======================================================

  useEffect(() => {
    const currentPlaybackId = ++playbackId.current;

    if (!audio) return;

    if (!shouldPlay || stopPlayback) {
      audio.pause();
      return;
    }

    let cancelled = false;

    const play = async () => {
      try {
        await audio.play();

        if (cancelled || currentPlaybackId !== playbackId.current) {
          audio.pause();
          return;
        }

        onStarted?.();
      } catch (err) {
        if (cancelled || currentPlaybackId !== playbackId.current) {
          return;
        }

        const error =
          err instanceof Error
            ? err
            : new Error("Impossible de démarrer la lecture.");

        console.error("[AUDIO PLAYER] Playback failed:", error);

        onError?.(error);
      }
    };

    play();

    return () => {
      cancelled = true;
      audio.pause();
    };
  }, [audio, shouldPlay, stopPlayback, onStarted, onError]);

  return null;
}
