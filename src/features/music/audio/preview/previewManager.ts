import { musicService } from "../../services/musicService";

import type {
  PreviewEntry,
  PreviewManagerConfig,
  PreviewManagerState,
} from "../types/audioManager.types";
import type { AudioTrack } from "../../../game/types/game";

import { DEFAULT_PREVIEW_CONFIG } from "../types/audioManager.types";

import type { DeezerPreviewResult } from "../../types/audio.types";

type Listener = () => void;

export class PreviewManager {
  private config: PreviewManagerConfig;

  private tracks: AudioTrack[] = [];

  private previews = new Map<number, PreviewEntry>();

  private snapshot: PreviewManagerState = {
    previews: new Map(),
  };

  private listeners = new Set<Listener>();

  /** Requêtes en cours, indexées par trackId */
  private pendingRequests = new Map<number, Promise<void>>();

  /** Identifie la génération courante */
  private generation = 0;

  private destroyed = false;

  constructor(config: Partial<PreviewManagerConfig> = {}) {
    this.config = {
      ...DEFAULT_PREVIEW_CONFIG,
      ...config,
    };

    if (
      this.config.preloadCount < 1 ||
      !Number.isInteger(this.config.preloadCount)
    ) {
      throw new Error("preloadCount doit être un entier positif.");
    }

    if (
      this.config.retryCount < 0 ||
      !Number.isInteger(this.config.retryCount)
    ) {
      throw new Error("retryCount doit être un entier positif ou nul.");
    }
  }

  // ======================================================
  // INITIALISATION
  // ======================================================

  initialize(tracks: AudioTrack[]): void {
    this.ensureActive();

    // Invalide les opérations précédentes
    this.generation++;

    this.tracks = [...tracks];

    this.pendingRequests.clear();

    this.previews.clear();

    for (const track of tracks) {
      this.previews.set(track.trackId, {
        trackId: track.trackId,
        deezerId: track.deezerId,
        status: "pending",
        url: null,
        error: null,
      });
    }

    this.notify();
  }

  // ======================================================
  // ANTICIPATION
  // ======================================================

  async preloadFrom(startIndex: number): Promise<void> {
    this.ensureActive();

    if (!Number.isInteger(startIndex) || startIndex < 0) {
      throw new Error("startIndex doit être un entier positif ou nul.");
    }

    const generation = this.generation;

    const endIndex = Math.min(
      startIndex + this.config.preloadCount,
      this.tracks.length,
    );

    const windowTracks = this.tracks.slice(startIndex, endIndex);

    const tracksToLoad = windowTracks.filter((track) => {
      const status = this.previews.get(track.trackId)?.status;

      return status === "pending" || status === "loading";
    });

    if (tracksToLoad.length === 0) return;

    await this.loadBatch(tracksToLoad, generation);
  }

  // ======================================================
  // RECUPERATION DES PREVIEWS
  // ======================================================

  private async loadBatch(
    tracks: AudioTrack[],
    generation: number,
  ): Promise<void> {
    const newTracks: AudioTrack[] = [];
    const existingRequests = new Set<Promise<void>>();

    for (const track of tracks) {
      const existing = this.pendingRequests.get(track.trackId);

      if (existing) {
        existingRequests.add(existing);
      } else {
        newTracks.push(track);
      }
    }

    if (newTracks.length > 0) {
      for (const track of newTracks) {
        this.updatePreview(track.trackId, {
          status: "loading",
          error: null,
        });
      }

      const requests = newTracks.map((track) => ({
        deezer_id: track.deezerId,
      }));

      const batchPromise = this.fetchBatch(newTracks, requests, generation);

      for (const track of newTracks) {
        this.pendingRequests.set(track.trackId, batchPromise);
      }

      const cleanup = batchPromise.finally(() => {
        if (generation !== this.generation) return;

        for (const track of newTracks) {
          if (this.pendingRequests.get(track.trackId) === batchPromise) {
            this.pendingRequests.delete(track.trackId);
          }
        }
      });

      await Promise.all([cleanup, ...existingRequests]);
    } else {
      await Promise.all(existingRequests);
    }
  }
  private async fetchBatch(
    tracks: AudioTrack[],
    requests: { deezer_id: number }[],
    generation: number,
  ): Promise<void> {
    let results: DeezerPreviewResult[] = [];

    try {
      const response = await musicService.getPreviews({
        tracks: requests,
      });

      results = response.results ?? [];
    } catch (error) {
      if (generation !== this.generation) return;

      console.error("[PREVIEW MANAGER] Batch failed:", error);
    }

    if (generation !== this.generation) return;

    const resultsById = new Map(
      results.map((result) => [result.deezer_id, result]),
    );

    const failedTracks: AudioTrack[] = [];

    for (const track of tracks) {
      const result = resultsById.get(track.deezerId);

      if (result?.preview) {
        this.updatePreview(track.trackId, {
          status: "ready",
          url: result.preview,
          error: null,
        });
      } else {
        failedTracks.push(track);

        this.updatePreview(track.trackId, {
          status: "loading",
          error: result?.error ?? "Preview indisponible.",
        });
      }
    }

    // Nouvelle tentative pour les previews indisponibles
    if (failedTracks.length > 0 && this.config.retryCount > 0) {
      await this.retryBatch(failedTracks, generation);
    }

    if (generation !== this.generation) return;

    // Les échecs définitifs sont marqués
    for (const track of failedTracks) {
      const current = this.previews.get(track.trackId);

      if (current?.status !== "ready") {
        this.updatePreview(track.trackId, {
          status: "error",
          url: null,
          error: current?.error ?? "Preview indisponible.",
        });
      }
    }
  }

  // ======================================================
  // RETRY
  // ======================================================

  private async retryBatch(
    tracks: AudioTrack[],
    generation: number,
  ): Promise<void> {
    let remainingTracks = [...tracks];

    for (let attempt = 1; attempt <= this.config.retryCount; attempt++) {
      if (generation !== this.generation || remainingTracks.length === 0) {
        return;
      }

      try {
        const response = await musicService.getPreviews({
          tracks: remainingTracks.map((track) => ({
            deezer_id: track.deezerId,
          })),
        });

        if (generation !== this.generation) return;

        const resultsById = new Map(
          (response.results ?? []).map((result) => [result.deezer_id, result]),
        );

        const nextFailedTracks: AudioTrack[] = [];

        for (const track of remainingTracks) {
          const result = resultsById.get(track.deezerId);

          if (result?.preview) {
            this.updatePreview(track.trackId, {
              status: "ready",
              url: result.preview,
              error: null,
            });
          } else {
            nextFailedTracks.push(track);

            this.updatePreview(track.trackId, {
              status: "loading",
              error:
                result?.error ??
                "Preview indisponible après nouvelle tentative.",
            });
          }
        }

        remainingTracks = nextFailedTracks;
      } catch (error) {
        if (generation !== this.generation) return;

        console.error(`[PREVIEW MANAGER] Retry ${attempt} failed:`, error);
      }
    }
  }

  // ======================================================
  // CONSULTATION
  // ======================================================

  getPreview(trackId: number): PreviewEntry | null {
    return this.previews.get(trackId) ?? null;
  }

  getSnapshot = (): PreviewManagerState => {
    return this.snapshot;
  };

  // ======================================================
  // OBSERVATION
  // ======================================================

  subscribe(listener: Listener): () => void {
    this.ensureActive();

    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  private syncSnapshot(): void {
    this.snapshot = {
      previews: new Map(this.previews),
    };
  }

  private notify(): void {
    if (this.destroyed) return;

    this.syncSnapshot();

    this.listeners.forEach((listener) => listener());
  }

  private updatePreview(trackId: number, updates: Partial<PreviewEntry>): void {
    if (this.destroyed) return;

    const current = this.previews.get(trackId);

    if (!current) return;

    this.previews.set(trackId, {
      ...current,
      ...updates,
    });

    this.notify();
  }

  // ======================================================
  // CYCLE DE VIE
  // ======================================================

  reset(): void {
    this.ensureActive();

    this.generation++;

    this.tracks = [];

    this.previews.clear();

    this.pendingRequests.clear();

    this.notify();
  }

  destroy(): void {
    if (this.destroyed) return;

    this.generation++;

    this.tracks = [];

    this.previews.clear();

    this.pendingRequests.clear();

    this.listeners.clear();

    this.destroyed = true;
  }

  private ensureActive(): void {
    if (this.destroyed) {
      throw new Error(
        "PreviewManager a été détruit et ne peut plus être utilisé.",
      );
    }
  }
}
