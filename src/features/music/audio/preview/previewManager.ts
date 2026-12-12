import { musicService } from "../../services/musicService";

import type {
  PreviewEntry,
  PreviewManagerConfig,
  PreviewManagerState,
} from "../types/audioManager.types";

import type { AudioTrack } from "../../../game/types/game";

import { DEFAULT_PREVIEW_CONFIG } from "../types/audioManager.types";

type Listener = () => void;

interface PreviewOutcome {
  status: "ready" | "error";
  url: string | null;
  error: string | null;
}

interface PreviewRequest {
  generation: number;
  promise: Promise<PreviewOutcome>;
}

export class PreviewManager {
  private readonly config: PreviewManagerConfig;

  private tracks: AudioTrack[] = [];

  private previews = new Map<number, PreviewEntry>();

  private snapshot: PreviewManagerState = {
    previews: new Map(),
  };

  private listeners = new Set<Listener>();

  /**
   * Une promesse par deezerId et par génération.
   */
  private pendingRequests = new Map<number, PreviewRequest>();

  private generation = 0;

  private initialized = false;

  private destroyed = false;

  constructor(config: Partial<PreviewManagerConfig> = {}) {
    this.config = {
      ...DEFAULT_PREVIEW_CONFIG,
      ...config,
    };

    if (
      !Number.isInteger(this.config.preloadCount) ||
      this.config.preloadCount < 1
    ) {
      throw new Error("preloadCount doit être un entier positif.");
    }

    if (
      !Number.isInteger(this.config.retryCount) ||
      this.config.retryCount < 0
    ) {
      throw new Error("retryCount doit être un entier positif ou nul.");
    }
  }

  // ======================================================
  // INITIALISATION
  // ======================================================

  initialize(tracks: AudioTrack[]): void {
    this.ensureActive();

    const trackIds = new Set<number>();

    for (const track of tracks) {
      if (trackIds.has(track.trackId)) {
        throw new Error(`trackId dupliqué : ${track.trackId}.`);
      }

      trackIds.add(track.trackId);
    }

    this.generation++;

    this.initialized = true;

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
  // PRECHARGEMENT
  // ======================================================

  async preloadFrom(startIndex: number): Promise<void> {
    this.ensureActive();

    if (!Number.isInteger(startIndex) || startIndex < 0) {
      throw new Error("startIndex doit être un entier positif ou nul.");
    }

    if (!this.initialized || startIndex >= this.tracks.length) {
      return;
    }

    const generation = this.generation;

    const endIndex = Math.min(
      startIndex + this.config.preloadCount,
      this.tracks.length,
    );

    const windowTracks = this.tracks.slice(startIndex, endIndex);

    const uniqueIds = [...new Set(windowTracks.map((track) => track.deezerId))];

    const idsToRequest: number[] = [];

    const promises: Promise<PreviewOutcome>[] = [];

    for (const deezerId of uniqueIds) {
      const entries = this.getEntriesByDeezerId(deezerId);

      if (entries.length === 0) continue;

      if (entries.every((entry) => entry.status === "ready")) {
        continue;
      }

      if (entries.every((entry) => entry.status === "error")) {
        continue;
      }

      const existing = this.pendingRequests.get(deezerId);

      if (existing?.generation === generation) {
        promises.push(existing.promise);
        continue;
      }

      idsToRequest.push(deezerId);
    }

    if (idsToRequest.length > 0) {
      const batchPromise = Promise.resolve().then(() =>
        this.fetchBatch(idsToRequest, generation),
      );

      for (const deezerId of idsToRequest) {
        const promise = batchPromise.then(
          (outcomes) =>
            outcomes.get(deezerId) ?? {
              status: "error" as const,
              url: null,
              error: "Résultat de preview manquant.",
            },
        );

        const request: PreviewRequest = {
          generation,
          promise,
        };

        this.pendingRequests.set(deezerId, request);

        void promise.then(
          () => this.cleanupRequest(deezerId, request),
          () => this.cleanupRequest(deezerId, request),
        );

        promises.push(promise);
      }
    }

    await Promise.all(promises);
  }

  // ======================================================
  // RECUPERATION GROUPEE
  // ======================================================

  private async fetchBatch(
    deezerIds: number[],
    generation: number,
  ): Promise<Map<number, PreviewOutcome>> {
    const outcomes = new Map<number, PreviewOutcome>();

    let remainingIds = [...deezerIds];

    const lastErrors = new Map<number, string>();

    for (let attempt = 0; attempt <= this.config.retryCount; attempt++) {
      if (!this.isCurrentGeneration(generation)) {
        return outcomes;
      }

      if (remainingIds.length === 0) break;

      for (const deezerId of remainingIds) {
        this.updateTracksByDeezerId(
          deezerId,
          {
            status: "loading",
            error: null,
          },
          generation,
        );
      }

      try {
        const response = await musicService.getPreviews({
          tracks: remainingIds.map((deezerId) => ({
            deezer_id: deezerId,
          })),
        });

        if (!this.isCurrentGeneration(generation)) {
          return outcomes;
        }

        const resultsById = new Map(
          (response.results ?? []).map((result) => [result.deezer_id, result]),
        );

        const failedIds: number[] = [];

        for (const deezerId of remainingIds) {
          const result = resultsById.get(deezerId);

          if (result?.preview) {
            outcomes.set(deezerId, {
              status: "ready",
              url: result.preview,
              error: null,
            });

            lastErrors.delete(deezerId);
          } else {
            failedIds.push(deezerId);

            lastErrors.set(deezerId, result?.error ?? "Preview indisponible.");
          }
        }

        remainingIds = failedIds;
      } catch (error) {
        if (!this.isCurrentGeneration(generation)) {
          return outcomes;
        }

        const message =
          error instanceof Error
            ? error.message
            : "Erreur lors de la récupération des previews.";

        for (const deezerId of remainingIds) {
          lastErrors.set(deezerId, message);
        }

        console.error(
          `[PREVIEW MANAGER] Tentative ${attempt + 1} échouée:`,
          error,
        );
      }
    }

    if (!this.isCurrentGeneration(generation)) {
      return outcomes;
    }

    for (const deezerId of deezerIds) {
      const outcome = outcomes.get(deezerId) ?? {
        status: "error" as const,
        url: null,
        error: lastErrors.get(deezerId) ?? "Preview indisponible.",
      };

      outcomes.set(deezerId, outcome);

      this.updateTracksByDeezerId(
        deezerId,
        {
          status: outcome.status,
          url: outcome.url,
          error: outcome.error,
        },
        generation,
      );
    }

    return outcomes;
  }

  // ======================================================
  // CONSULTATION DES ENTREES
  // ======================================================

  private getEntriesByDeezerId(deezerId: number): PreviewEntry[] {
    return [...this.previews.values()].filter(
      (entry) => entry.deezerId === deezerId,
    );
  }

  getPreview(trackId: number): PreviewEntry | null {
    return this.previews.get(trackId) ?? null;
  }

  getSnapshot = (): PreviewManagerState => {
    return this.snapshot;
  };

  // ======================================================
  // MISE A JOUR
  // ======================================================

  private updateTracksByDeezerId(
    deezerId: number,
    updates: Partial<PreviewEntry>,
    generation: number,
  ): void {
    if (!this.isCurrentGeneration(generation)) return;

    let changed = false;

    for (const [trackId, current] of this.previews) {
      if (current.deezerId !== deezerId) continue;

      this.previews.set(trackId, {
        ...current,
        ...updates,
      });

      changed = true;
    }

    if (changed) {
      this.notify();
    }
  }

  private cleanupRequest(deezerId: number, request: PreviewRequest): void {
    if (!this.isCurrentGeneration(request.generation)) return;

    if (this.pendingRequests.get(deezerId) === request) {
      this.pendingRequests.delete(deezerId);
    }
  }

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

  private syncSnapshot(): void {
    this.snapshot = {
      previews: new Map(
        [...this.previews].map(([id, entry]) => [
          id,
          Object.freeze({ ...entry }),
        ]),
      ),
    };
  }

  private notify(): void {
    if (this.destroyed) return;

    this.syncSnapshot();

    for (const listener of [...this.listeners]) {
      try {
        listener();
      } catch (error) {
        console.error("[PREVIEW MANAGER] Listener failed:", error);
      }
    }
  }

  // ======================================================
  // CYCLE DE VIE
  // ======================================================

  reset(): void {
    this.ensureActive();

    this.generation++;

    this.initialized = false;

    this.tracks = [];

    this.previews.clear();

    this.pendingRequests.clear();

    this.notify();
  }

  destroy(): void {
    if (this.destroyed) return;

    this.generation++;

    this.initialized = false;

    this.tracks = [];

    this.previews.clear();

    this.pendingRequests.clear();

    this.listeners.clear();

    this.destroyed = true;
  }

  private isCurrentGeneration(generation: number): boolean {
    return (
      !this.destroyed && this.initialized && generation === this.generation
    );
  }

  private ensureActive(): void {
    if (this.destroyed) {
      throw new Error(
        "PreviewManager a été détruit et ne peut plus être utilisé.",
      );
    }
  }
}
