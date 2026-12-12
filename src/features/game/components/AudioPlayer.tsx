import { useEffect, useState } from "react";

interface AudioPlayerProps {
  audio: HTMLAudioElement | null;
  shouldPlay: boolean;
  onReady?: () => void;
  onError?: () => void;
  onEnded?: () => void;
}

export default function AudioPlayer({
  audio,
  shouldPlay,
  onReady,
  onError,
  onEnded,
}: AudioPlayerProps) {
  const [isReady, setIsReady] = useState(false);

  // Réinitialisation lors du changement de morceau
  useEffect(() => {
    setIsReady(false);

    if (!audio) return;

    const handleCanPlay = () => {
      setIsReady(true);
      onReady?.();
    };

    const handleError = () => {
      setIsReady(false);
      onError?.();
    };

    const handleEnded = () => {
      onEnded?.();
    };

    audio.addEventListener("canplay", handleCanPlay);
    audio.addEventListener("error", handleError);
    audio.addEventListener("ended", handleEnded);

    // Le fichier peut être déjà chargé
    if (audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
      handleCanPlay();
    }

    return () => {
      audio.removeEventListener("canplay", handleCanPlay);
      audio.removeEventListener("error", handleError);
      audio.removeEventListener("ended", handleEnded);
    };
  }, [audio, onReady, onError, onEnded]);

  // Gestion de la lecture
  useEffect(() => {
    if (!audio) return;

    if (!shouldPlay || !isReady) {
      audio.pause();
      return;
    }

    audio.play().catch((error: unknown) => {
      console.error("[AUDIO PLAYER] Playback failed:", error);
      onError?.();
    });

    return () => {
      audio.pause();
    };
  }, [audio, shouldPlay, isReady, onError]);

  return null;
}
