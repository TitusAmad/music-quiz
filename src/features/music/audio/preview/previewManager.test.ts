import { beforeEach, describe, expect, it, vi } from "vitest";

import { PreviewManager } from "./PreviewManager";
import { musicService } from "../../services/musicService";

import type { AudioTrack } from "../../../../features/game/types/game";

vi.mock("../../services/musicService", () => ({
  musicService: {
    getPreviews: vi.fn(),
  },
}));

const mockedGetPreviews = vi.mocked(musicService.getPreviews);

function createTrack(trackId: number, deezerId: number): AudioTrack {
  return {
    trackId,
    deezerId,
  } as AudioTrack;
}

function createTracks(): AudioTrack[] {
  return [createTrack(1, 101), createTrack(2, 102), createTrack(3, 103)];
}

describe("PreviewManager", () => {
  let manager: PreviewManager;

  beforeEach(() => {
    vi.clearAllMocks();

    manager = new PreviewManager({
      preloadCount: 2,
      retryCount: 1,
    });
  });

  // ======================================================
  // INITIALISATION
  // ======================================================

  describe("initialize", () => {
    it("initialise toutes les previews en pending", () => {
      manager.initialize(createTracks());

      const snapshot = manager.getSnapshot();

      expect(snapshot.previews.size).toBe(3);

      for (const entry of snapshot.previews.values()) {
        expect(entry.status).toBe("pending");
        expect(entry.url).toBeNull();
        expect(entry.error).toBeNull();
      }
    });

    it("rejette les trackId dupliqués", () => {
      expect(() => {
        manager.initialize([createTrack(1, 101), createTrack(1, 102)]);
      }).toThrow();
    });
  });

  // ======================================================
  // PRECHARGEMENT
  // ======================================================

  describe("preloadFrom", () => {
    it("récupère le morceau courant et le suivant", async () => {
      mockedGetPreviews.mockResolvedValue({
        results: [
          { deezer_id: 101, preview: "url-101", error: null },
          { deezer_id: 102, preview: "url-102", error: null },
        ],
      });

      manager.initialize(createTracks());

      await manager.preloadFrom(0);

      expect(mockedGetPreviews).toHaveBeenCalledTimes(1);

      expect(mockedGetPreviews).toHaveBeenCalledWith({
        tracks: [{ deezer_id: 101 }, { deezer_id: 102 }],
      });

      expect(manager.getPreview(1)?.status).toBe("ready");
      expect(manager.getPreview(2)?.status).toBe("ready");
      expect(manager.getPreview(3)?.status).toBe("pending");
    });

    it("ne redemande pas une preview déjà disponible", async () => {
      mockedGetPreviews.mockResolvedValue({
        results: [
          { deezer_id: 101, preview: "url-101", error: null },
          { deezer_id: 102, preview: "url-102", error: null },
        ],
      });

      manager.initialize(createTracks());

      await manager.preloadFrom(0);
      await manager.preloadFrom(0);

      expect(mockedGetPreviews).toHaveBeenCalledTimes(1);
    });

    it("rejette un index invalide", async () => {
      manager.initialize(createTracks());

      await expect(manager.preloadFrom(-1)).rejects.toThrow();

      await expect(manager.preloadFrom(1.5)).rejects.toThrow();
    });
  });

  // ======================================================
  // DOUBLONS DEEZER
  // ======================================================

  describe("deduplication", () => {
    it("ne demande qu'une fois un deezerId partagé", async () => {
      mockedGetPreviews.mockResolvedValue({
        results: [{ deezer_id: 101, preview: "url-101", error: null }],
      });

      manager.initialize([createTrack(1, 101), createTrack(2, 101)]);

      await manager.preloadFrom(0);

      expect(mockedGetPreviews).toHaveBeenCalledTimes(1);

      expect(mockedGetPreviews).toHaveBeenCalledWith({
        tracks: [{ deezer_id: 101 }],
      });

      expect(manager.getPreview(1)?.status).toBe("ready");
      expect(manager.getPreview(2)?.status).toBe("ready");

      expect(manager.getPreview(1)?.url).toBe("url-101");
      expect(manager.getPreview(2)?.url).toBe("url-101");
    });
  });

  // ======================================================
  // RETRIES
  // ======================================================

  describe("retry", () => {
    it("effectue une nouvelle tentative après un échec", async () => {
      mockedGetPreviews
        .mockResolvedValueOnce({
          results: [{ deezer_id: 101, preview: null, error: "Indisponible" }],
        })
        .mockResolvedValueOnce({
          results: [{ deezer_id: 101, preview: "url-101", error: null }],
        });

      manager.initialize([createTrack(1, 101)]);

      await manager.preloadFrom(0);

      expect(mockedGetPreviews).toHaveBeenCalledTimes(2);

      expect(manager.getPreview(1)?.status).toBe("ready");
      expect(manager.getPreview(1)?.url).toBe("url-101");
    });

    it("marque la preview en erreur après épuisement des retries", async () => {
      mockedGetPreviews.mockResolvedValue({
        results: [{ deezer_id: 101, preview: null, error: "Indisponible" }],
      });

      manager.initialize([createTrack(1, 101)]);

      await manager.preloadFrom(0);

      expect(mockedGetPreviews).toHaveBeenCalledTimes(2);

      expect(manager.getPreview(1)?.status).toBe("error");
    });
  });

  // ======================================================
  // RESET
  // ======================================================

  describe("reset", () => {
    it("vide les previews", () => {
      manager.initialize(createTracks());

      manager.reset();

      expect(manager.getSnapshot().previews.size).toBe(0);
    });

    it("ignore une réponse appartenant à une ancienne génération", async () => {
      let resolveRequest!: (value: {
        results: {
          deezer_id: number;
          preview: string | null;
          error: string | null;
        }[];
      }) => void;

      mockedGetPreviews.mockReturnValue(
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
      );

      manager.initialize([createTrack(1, 101)]);

      const request = manager.preloadFrom(0);

      manager.reset();

      resolveRequest({
        results: [{ deezer_id: 101, preview: "url-101", error: null }],
      });

      await request;

      expect(manager.getSnapshot().previews.size).toBe(0);
    });
  });

  // ======================================================
  // CONCURRENCE
  // ======================================================

  describe("concurrency", () => {
    it("ne déclenche pas deux requêtes pour deux preloadFrom simultanés", async () => {
      let resolveRequest!: (value: {
        results: {
          deezer_id: number;
          preview: string | null;
          error: string | null;
        }[];
      }) => void;

      mockedGetPreviews.mockReturnValue(
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
      );

      manager.initialize(createTracks());

      const first = manager.preloadFrom(0);
      const second = manager.preloadFrom(0);

      // Laisse les microtasks démarrer la requête.
      await Promise.resolve();
      await Promise.resolve();

      expect(mockedGetPreviews).toHaveBeenCalledTimes(1);

      resolveRequest({
        results: [
          { deezer_id: 101, preview: "url-101", error: null },
          { deezer_id: 102, preview: "url-102", error: null },
        ],
      });

      await Promise.all([first, second]);

      expect(manager.getPreview(1)?.status).toBe("ready");
      expect(manager.getPreview(2)?.status).toBe("ready");
    });

    it("partage les requêtes des fenêtres de préchargement chevauchantes", async () => {
      const requests: Array<{
        resolve: (value: {
          results: {
            deezer_id: number;
            preview: string | null;
            error: string | null;
          }[];
        }) => void;
      }> = [];

      mockedGetPreviews.mockImplementation(() => {
        return new Promise((resolve) => {
          requests.push({ resolve });
        });
      });

      manager.initialize(createTracks());

      const first = manager.preloadFrom(0);

      await Promise.resolve();
      await Promise.resolve();

      expect(requests).toHaveLength(1);

      expect(mockedGetPreviews).toHaveBeenNthCalledWith(1, {
        tracks: [{ deezer_id: 101 }, { deezer_id: 102 }],
      });

      const second = manager.preloadFrom(1);

      await Promise.resolve();
      await Promise.resolve();

      expect(requests).toHaveLength(2);

      expect(mockedGetPreviews).toHaveBeenNthCalledWith(2, {
        tracks: [{ deezer_id: 103 }],
      });

      requests[0].resolve({
        results: [
          { deezer_id: 101, preview: "url-101", error: null },
          { deezer_id: 102, preview: "url-102", error: null },
        ],
      });

      requests[1].resolve({
        results: [{ deezer_id: 103, preview: "url-103", error: null }],
      });

      await Promise.all([first, second]);

      expect(manager.getPreview(1)?.status).toBe("ready");
      expect(manager.getPreview(2)?.status).toBe("ready");
      expect(manager.getPreview(3)?.status).toBe("ready");
    });
  });

  describe("retry", () => {
    it("ne retente que les previews en échec", async () => {
      mockedGetPreviews
        .mockResolvedValueOnce({
          results: [
            { deezer_id: 101, preview: "url-101", error: null },
            { deezer_id: 102, preview: null, error: "Indisponible" },
          ],
        })
        .mockResolvedValueOnce({
          results: [{ deezer_id: 102, preview: "url-102", error: null }],
        });

      manager.initialize(createTracks());

      await manager.preloadFrom(0);

      expect(mockedGetPreviews).toHaveBeenCalledTimes(2);

      expect(mockedGetPreviews).toHaveBeenNthCalledWith(1, {
        tracks: [{ deezer_id: 101 }, { deezer_id: 102 }],
      });

      expect(mockedGetPreviews).toHaveBeenNthCalledWith(2, {
        tracks: [{ deezer_id: 102 }],
      });

      expect(manager.getPreview(1)?.status).toBe("ready");
      expect(manager.getPreview(2)?.status).toBe("ready");
    });
  });

  describe("generations", () => {
    it("ignore les résultats d'une ancienne génération après initialize", async () => {
      let resolveOldRequest!: (value: {
        results: {
          deezer_id: number;
          preview: string | null;
          error: string | null;
        }[];
      }) => void;

      mockedGetPreviews
        .mockReturnValueOnce(
          new Promise((resolve) => {
            resolveOldRequest = resolve;
          }),
        )
        .mockResolvedValueOnce({
          results: [{ deezer_id: 201, preview: "url-201", error: null }],
        });

      manager.initialize([createTrack(1, 101)]);

      const oldRequest = manager.preloadFrom(0);

      await Promise.resolve();
      await Promise.resolve();

      manager.initialize([createTrack(2, 201)]);

      await manager.preloadFrom(0);

      resolveOldRequest({
        results: [{ deezer_id: 101, preview: "ancienne-url", error: null }],
      });

      await oldRequest;

      expect(manager.getSnapshot().previews.size).toBe(1);

      expect(manager.getPreview(2)?.status).toBe("ready");
      expect(manager.getPreview(2)?.url).toBe("url-201");

      expect(manager.getPreview(1)).toBeNull();
    });
  });

  describe("snapshot", () => {
    it("protège les entrées du snapshot contre les modifications", () => {
      manager.initialize([createTrack(1, 101)]);

      const snapshot = manager.getSnapshot();
      const entry = snapshot.previews.get(1)!;

      expect(Object.isFrozen(entry)).toBe(true);

      expect(() => {
        (entry as { status: string }).status = "ready";
      }).toThrow();

      expect(manager.getPreview(1)?.status).toBe("pending");
    });
  });
});
