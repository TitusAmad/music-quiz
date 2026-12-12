import type {
  AudioEntry,
  AudioManagerConfig,
  AudioManagerState,
} from "../types/audioManager.types";

import { DEFAULT_AUDIO_CONFIG } from "../types/audioManager.types";

type Listener = () => void;

export class AudioManager {
  private config: AudioManagerConfig;

  private trackIds: number[] = [];

  private audios = new Map<number, AudioEntry>();

  private listeners = new Set<Listener>();

  private snapshot: AudioManagerState = {
    audios: new Map(),
  };

  /** URLs reçues, en attente d'entrée dans la fenêtre */
  private previews = new Map<number, string>();

  /** Fenêtre de préchargement courante */
  private windowStart = 0;

  private windowEnd = 0;

  private generation = 0;

  private destroyed = false;

  private audioCleanups = new WeakMap<HTMLAudioElement, () => void>();

  constructor(config: Partial<AudioManagerConfig> = {}) {
    this.config = {
      ...DEFAULT_AUDIO_CONFIG,
      ...config,
    };

    if (
      !Number.isInteger(this.config.preloadCount) ||
      this.config.preloadCount < 1
    ) {
      throw new Error("preloadCount doit être un entier strictement positif.");
    }
  }

  // ======================================================
  // INITIALISATION
  // ======================================================

  initialize(trackIds: number[]): void {
    this.ensureActive();

    if (new Set(trackIds).size !== trackIds.length) {
      throw new Error("Les trackId doivent être uniques.");
    }

    this.generation++;

    this.releaseAll();

    this.trackIds = [...trackIds];

    this.previews.clear();

    this.audios.clear();

    this.windowStart = 0;
    this.windowEnd = 0;

    for (const trackId of trackIds) {
      this.audios.set(trackId, {
        trackId,
        status: "pending",
        audio: null,
        error: null,
      });
    }

    this.notify();
  }

  // ======================================================
  // RECEPTION DES PREVIEWS
  // ======================================================

  setPreview(trackId: number, url: string): void {
    this.ensureActive();

    const entry = this.audios.get(trackId);

    // Un morceau inconnu est ignoré.
    if (!entry) return;

    // Une URL invalide rend le morceau indisponible.
    if (!url) {
      this.setUnavailable(trackId, "URL de preview invalide.");
      return;
    }

    const existingUrl = this.previews.get(trackId);

    // Une URL identique ne nécessite aucune opération.
    if (existingUrl === url) return;

    // Libération de l'ancien élément audio éventuel.
    this.releaseAudio(entry.audio);

    // Enregistrement de la nouvelle URL.
    this.previews.set(trackId, url);

    // Réinitialisation de l'état.
    this.audios.set(trackId, {
      trackId,
      status: "pending",
      audio: null,
      error: null,
    });

    this.notify();

    // Chargement immédiat uniquement si le morceau
    // appartient à la fenêtre de préchargement.
    const index = this.trackIds.indexOf(trackId);

    if (index >= this.windowStart && index < this.windowEnd) {
      this.loadAudio(trackId, url, this.generation);
    }
  }

  setUnavailable(trackId: number, error: string): void {
    this.ensureActive();

    const entry = this.audios.get(trackId);

    if (!entry || entry.status === "ready") return;

    this.releaseAudio(entry.audio);

    this.previews.delete(trackId);

    this.audios.set(trackId, {
      trackId,
      status: "error",
      audio: null,
      error,
    });

    this.notify();
  }

  // ======================================================
  // FENETRE DE PRECHARGEMENT
  // ======================================================

  preloadFrom(startIndex: number): void {
    this.ensureActive();

    if (
      !Number.isInteger(startIndex) ||
      startIndex < 0 ||
      startIndex > this.trackIds.length
    ) {
      throw new Error("Index de préchargement invalide.");
    }

    this.windowStart = startIndex;

    this.windowEnd = Math.min(
      startIndex + this.config.preloadCount,
      this.trackIds.length,
    );

    const activeTrackIds = new Set(
      this.trackIds.slice(this.windowStart, this.windowEnd),
    );

    // Libération des éléments qui sortent de la fenêtre.
    for (const [trackId, entry] of this.audios) {
      if (!activeTrackIds.has(trackId) && entry.audio) {
        this.releaseAudio(entry.audio);

        this.audios.set(trackId, {
          trackId,
          status: "pending",
          audio: null,
          error: null,
        });
      }
    }

    // Chargement des URLs déjà disponibles.
    for (let index = this.windowStart; index < this.windowEnd; index++) {
      const trackId = this.trackIds[index];

      const entry = this.audios.get(trackId);
      const url = this.previews.get(trackId);

      if (entry?.status === "pending" && url) {
        this.loadAudio(trackId, url, this.generation);
      }
    }

    this.notify();
  }

  // ======================================================
  // CHARGEMENT AUDIO
  // ======================================================

  private loadAudio(trackId: number, url: string, generation: number): void {
    if (generation !== this.generation) return;

    const entry = this.audios.get(trackId);

    if (!entry || entry.status !== "pending") {
      return;
    }

    let audio: HTMLAudioElement;

    try {
      audio = new Audio();
    } catch (error) {
      this.failAudio(
        trackId,
        null,
        generation,
        error instanceof Error
          ? error.message
          : "Impossible de créer le lecteur audio.",
      );
      return;
    }

    const isCurrent = () =>
      !this.destroyed &&
      generation === this.generation &&
      this.audios.get(trackId)?.audio === audio;

    const cleanupListeners = () => {
      audio.removeEventListener("canplay", handleCanPlay);
      audio.removeEventListener("error", handleError);
    };

    this.audioCleanups.set(audio, cleanupListeners);

    const handleCanPlay = () => {
      if (!isCurrent()) return;

      cleanupListeners();

      this.audios.set(trackId, {
        trackId,
        status: "ready",
        audio,
        error: null,
      });

      this.notify();
    };

    const handleError = () => {
      if (!isCurrent()) return;

      cleanupListeners();

      const mediaError = audio.error;

      this.failAudio(
        trackId,
        audio,
        generation,
        mediaError
          ? `Erreur audio (${mediaError.code}).`
          : "Impossible de charger le fichier audio.",
      );
    };

    this.audios.set(trackId, {
      trackId,
      status: "loading",
      audio,
      error: null,
    });

    audio.preload = "auto";

    audio.addEventListener("canplay", handleCanPlay);
    audio.addEventListener("error", handleError);

    this.notify();

    audio.src = url;
    audio.load();

    // Le navigateur peut avoir déjà suffisamment chargé le fichier.
    if (audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
      handleCanPlay();
    }
  }

  private failAudio(
    trackId: number,
    audio: HTMLAudioElement | null,
    generation: number,
    error: string,
  ): void {
    if (generation !== this.generation) return;

    const current = this.audios.get(trackId);

    if (audio && current?.audio !== audio) return;

    this.releaseAudio(audio);

    this.audios.set(trackId, {
      trackId,
      status: "error",
      audio: null,
      error,
    });

    this.notify();
  }

  // ======================================================
  // CONSULTATION
  // ======================================================

  getAudio(trackId: number): HTMLAudioElement | null {
    const entry = this.audios.get(trackId);

    if (entry?.status !== "ready") return null;

    return entry.audio;
  }

  getEntry(trackId: number): AudioEntry | null {
    return this.audios.get(trackId) ?? null;
  }

  getSnapshot = (): AudioManagerState => {
    return this.snapshot;
  };

  // ======================================================
  // OBSERVATION
  // ======================================================

  subscribe = (listener: Listener): (() => void) => {
    this.ensureActive();

    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  };

  private notify(): void {
    if (this.destroyed) return;

    this.snapshot = {
      audios: new Map(this.audios),
    };

    this.listeners.forEach((listener) => listener());
  }

  // ======================================================
  // NETTOYAGE
  // ======================================================

  private releaseAudio(audio: HTMLAudioElement | null): void {
    if (!audio) return;

    this.audioCleanups.get(audio)?.();
    this.audioCleanups.delete(audio);

    audio.pause();

    audio.removeAttribute("src");

    audio.load();
  }

  private releaseAll(): void {
    for (const entry of this.audios.values()) {
      this.releaseAudio(entry.audio);
    }
  }

  reset(): void {
    this.ensureActive();

    this.generation++;

    this.releaseAll();

    this.trackIds = [];

    this.previews.clear();

    this.audios.clear();

    this.windowStart = 0;
    this.windowEnd = 0;

    this.notify();
  }

  destroy(): void {
    if (this.destroyed) return;

    this.generation++;

    this.releaseAll();

    this.trackIds = [];

    this.previews.clear();

    this.audios.clear();

    this.listeners.clear();

    this.destroyed = true;
  }

  private ensureActive(): void {
    if (this.destroyed) {
      throw new Error(
        "AudioManager a été détruit et ne peut plus être utilisé.",
      );
    }
  }
}
