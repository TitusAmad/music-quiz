import { useRef, useState } from "react";

interface AudioPlayerProps {
  src: string;
  autoPlay?: boolean;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return "0:00";

  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = String(total % 60).padStart(2, "0");

  return `${minutes}:${rest}`;
}

export default function AudioPlayer({
  src,
  autoPlay = true,
}: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      // Sur un élément terminé, play() relance depuis le début
      void audio.play().catch(() => undefined);
    } else {
      audio.pause();
    }
  }

  const statusLabel = hasError
    ? "Extrait indisponible"
    : isPlaying
      ? "Écoute en cours…"
      : "Appuie sur lecture pour écouter";

  return (
    <div className="flex items-center gap-4 p-4 rounded-2xl border border-white/10 bg-[#171721]">
      <audio
        ref={audioRef}
        src={src}
        autoPlay={autoPlay}
        preload="auto"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onWaiting={() => setIsLoading(true)}
        onCanPlay={() => setIsLoading(false)}
        onPlaying={() => setIsLoading(false)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onError={() => {
          setHasError(true);
          setIsLoading(false);
          setIsPlaying(false);
        }}
      />

      <button
        type="button"
        onClick={togglePlay}
        disabled={hasError}
        aria-label={isPlaying ? "Mettre en pause" : "Écouter l'extrait"}
        className="flex h-12 w-12 shrink-0 items-center justify-center
          rounded-full bg-purple-500 text-white text-lg
          hover:bg-purple-400 transition
          disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isLoading && !hasError ? (
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
        ) : isPlaying ? (
          "⏸"
        ) : (
          "▶"
        )}
      </button>

      <div className="flex-1 min-w-0">
        <p
          className={`text-sm font-medium mb-2 ${
            hasError ? "text-red-300" : "text-white"
          }`}
        >
          {statusLabel}
        </p>

        <div
          role="progressbar"
          aria-label="Progression de l'extrait"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          className="h-2 w-full rounded-full bg-white/10 overflow-hidden"
        >
          <div
            className="h-full rounded-full bg-purple-400 transition-[width] duration-300 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <span className="w-20 text-right text-xs tabular-nums text-gray-400">
        {formatTime(currentTime)} / {formatTime(duration)}
      </span>
    </div>
  );
}
