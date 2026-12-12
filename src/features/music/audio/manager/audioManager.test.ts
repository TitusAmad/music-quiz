import { beforeEach, describe, expect, it, vi } from "vitest";

import { AudioManager } from "./audioManager";

class MockAudio {
  src = "";
  preload = "";
  readyState = 0;

  error: MediaError | null = null;

  paused = true;

  private listeners = new Map<string, Set<EventListener>>();

  load = vi.fn();

  play = vi.fn(async () => {
    this.paused = false;
  });

  pause = vi.fn(() => {
    this.paused = true;
  });

  addEventListener = vi.fn((event: string, listener: EventListener) => {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }

    this.listeners.get(event)!.add(listener);
  });

  removeEventListener = vi.fn((event: string, listener: EventListener) => {
    this.listeners.get(event)?.delete(listener);
  });

  removeAttribute = vi.fn((attribute: string) => {
    if (attribute === "src") {
      this.src = "";
    }
  });

  simulateCanPlay() {
    this.readyState = HTMLMediaElement.HAVE_FUTURE_DATA;
    this.dispatch("canplay");
  }

  simulateError(code = 2) {
    this.error = { code } as MediaError;
    this.dispatch("error");
  }

  dispatch(event: string) {
    for (const listener of this.listeners.get(event) ?? []) {
      listener(new Event(event));
    }
  }

  getListenerCount(event: string) {
    return this.listeners.get(event)?.size ?? 0;
  }
}

const mockAudios: MockAudio[] = [];

vi.stubGlobal(
  "Audio",
  vi.fn(function () {
    const audio = new MockAudio();

    mockAudios.push(audio);

    return audio;
  }),
);

vi.stubGlobal("HTMLMediaElement", {
  HAVE_FUTURE_DATA: 3,
});

describe("AudioManager", () => {
  let manager: AudioManager;

  beforeEach(() => {
    vi.clearAllMocks();
    mockAudios.length = 0;

    manager = new AudioManager({
      preloadCount: 2,
    });
  });

  // ======================================================
  // INITIALISATION
  // ======================================================

  describe("initialize", () => {
    it("initialise les morceaux en pending", () => {
      manager.initialize([1, 2, 3]);

      const snapshot = manager.getSnapshot();

      expect(snapshot.audios.size).toBe(3);

      for (const entry of snapshot.audios.values()) {
        expect(entry.status).toBe("pending");
        expect(entry.audio).toBeNull();
        expect(entry.error).toBeNull();
      }

      expect(mockAudios).toHaveLength(0);
    });

    it("ne crée aucun élément audio avant réception des previews", () => {
      manager.initialize([1, 2, 3]);

      manager.preloadFrom(0);

      expect(mockAudios).toHaveLength(0);
    });

    it("rejette les trackId dupliqués", () => {
      expect(() => {
        manager.initialize([1, 2, 1]);
      }).toThrow();
    });

    it("remplace les données lors d'une nouvelle initialisation", () => {
      manager.initialize([1, 2]);

      manager.initialize([3, 4]);

      const snapshot = manager.getSnapshot();

      expect(snapshot.audios.size).toBe(2);
      expect(snapshot.audios.has(1)).toBe(false);
      expect(snapshot.audios.has(2)).toBe(false);
      expect(snapshot.audios.has(3)).toBe(true);
      expect(snapshot.audios.has(4)).toBe(true);
    });
  });

  describe("setPreview", () => {
    beforeEach(() => {
      manager.initialize([1, 2, 3]);
    });

    it("enregistre une URL sans charger immédiatement un morceau hors fenêtre", () => {
      manager.setPreview(3, "https://example.com/track-3.mp3");

      const entry = manager.getEntry(3);

      expect(entry?.status).toBe("pending");
      expect(entry?.audio).toBeNull();
      expect(mockAudios).toHaveLength(0);
    });

    it("charge immédiatement une preview si le morceau est dans la fenêtre", () => {
      manager.preloadFrom(0);

      manager.setPreview(1, "https://example.com/track-1.mp3");

      expect(mockAudios).toHaveLength(1);
      expect(mockAudios[0].src).toBe("https://example.com/track-1.mp3");

      expect(manager.getEntry(1)?.status).toBe("loading");
    });

    it("ignore une URL identique", () => {
      manager.preloadFrom(0);

      manager.setPreview(1, "https://example.com/track-1.mp3");

      const firstAudio = mockAudios[0];

      manager.setPreview(1, "https://example.com/track-1.mp3");

      expect(mockAudios).toHaveLength(1);
      expect(manager.getEntry(1)?.audio).toBe(firstAudio);
    });

    it("remplace un audio lorsque l'URL change", () => {
      manager.preloadFrom(0);

      manager.setPreview(1, "https://example.com/track-1-v1.mp3");

      const firstAudio = mockAudios[0];

      manager.setPreview(1, "https://example.com/track-1-v2.mp3");

      expect(mockAudios).toHaveLength(2);

      const secondAudio = mockAudios[1];

      expect(firstAudio.pause).toHaveBeenCalled();
      expect(firstAudio.src).toBe("");

      expect(secondAudio.src).toBe("https://example.com/track-1-v2.mp3");

      expect(manager.getEntry(1)?.audio).toBe(secondAudio);
      expect(manager.getEntry(1)?.status).toBe("loading");
    });

    it("rejette une URL vide", () => {
      manager.setPreview(1, "");

      expect(manager.getEntry(1)?.status).toBe("error");
      expect(manager.getEntry(1)?.audio).toBeNull();
    });

    it("ignore une preview pour un trackId inconnu", () => {
      manager.setPreview(999, "https://example.com/unknown.mp3");

      expect(manager.getEntry(999)).toBeNull();
      expect(mockAudios).toHaveLength(0);
    });
  });

  describe("preloadFrom", () => {
    beforeEach(() => {
      manager.initialize([1, 2, 3, 4]);
    });

    it("charge les previews disponibles dans la fenêtre", () => {
      manager.setPreview(1, "url-1");
      manager.setPreview(2, "url-2");

      manager.preloadFrom(0);

      expect(mockAudios).toHaveLength(2);

      expect(manager.getEntry(1)?.status).toBe("loading");
      expect(manager.getEntry(2)?.status).toBe("loading");
    });

    it("conserve un élément audio qui reste dans la fenêtre", () => {
      manager.setPreview(1, "url-1");
      manager.setPreview(2, "url-2");
      manager.setPreview(3, "url-3");

      manager.preloadFrom(0);

      const audio2 = manager.getEntry(2)?.audio;

      manager.preloadFrom(1);

      expect(manager.getEntry(2)?.audio).toBe(audio2);
      expect(audio2?.pause).not.toHaveBeenCalled();
    });

    it("libère les éléments audio qui sortent de la fenêtre", () => {
      manager.setPreview(1, "url-1");
      manager.setPreview(2, "url-2");
      manager.setPreview(3, "url-3");

      manager.preloadFrom(0);

      const audio1 = manager.getEntry(1)?.audio;

      manager.preloadFrom(1);

      expect(audio1?.pause).toHaveBeenCalled();
      expect(audio1?.src).toBe("");

      expect(manager.getEntry(1)?.status).toBe("pending");
      expect(manager.getEntry(1)?.audio).toBeNull();
    });

    it("charge une preview reçue après l'entrée dans la fenêtre", () => {
      manager.preloadFrom(0);

      expect(mockAudios).toHaveLength(0);

      manager.setPreview(1, "url-1");

      expect(mockAudios).toHaveLength(1);
      expect(manager.getEntry(1)?.status).toBe("loading");
    });

    it("ne charge pas une preview reçue hors fenêtre", () => {
      manager.preloadFrom(0);

      manager.setPreview(4, "url-4");

      expect(mockAudios).toHaveLength(0);
      expect(manager.getEntry(4)?.status).toBe("pending");

      manager.preloadFrom(2);

      expect(mockAudios).toHaveLength(1);
      expect(manager.getEntry(4)?.status).toBe("loading");
    });

    it("ne crée pas plusieurs éléments audio pour un même morceau", () => {
      manager.setPreview(1, "url-1");

      manager.preloadFrom(0);
      manager.preloadFrom(0);

      expect(mockAudios).toHaveLength(1);
    });

    it("rejette un index de préchargement invalide", () => {
      expect(() => manager.preloadFrom(-1)).toThrow();
      expect(() => manager.preloadFrom(1.5)).toThrow();
      expect(() => manager.preloadFrom(5)).toThrow();
    });
  });

  describe("audio loading", () => {
    beforeEach(() => {
      manager.initialize([1, 2]);
      manager.preloadFrom(0);
    });

    it("passe à ready lorsque canplay est déclenché", () => {
      manager.setPreview(1, "url-1");

      const audio = mockAudios[0];

      expect(manager.getEntry(1)?.status).toBe("loading");

      audio.dispatch("canplay");

      expect(manager.getEntry(1)?.status).toBe("ready");
      expect(manager.getEntry(1)?.audio).toBe(audio);
      expect(manager.getEntry(1)?.error).toBeNull();
    });

    it("supprime les listeners après canplay", () => {
      manager.setPreview(1, "url-1");

      const audio = mockAudios[0];

      audio.dispatch("canplay");

      expect(audio.getListenerCount("canplay")).toBe(0);
      expect(audio.getListenerCount("error")).toBe(0);
    });

    it("passe à error lorsque le chargement échoue", () => {
      manager.setPreview(1, "url-1");

      const audio = mockAudios[0];

      audio.error = { code: 4 } as MediaError;

      audio.dispatch("error");

      expect(manager.getEntry(1)?.status).toBe("error");
      expect(manager.getEntry(1)?.audio).toBeNull();
      expect(manager.getEntry(1)?.error).toContain("4");
    });

    it("libère l'élément audio après une erreur", () => {
      manager.setPreview(1, "url-1");

      const audio = mockAudios[0];

      audio.dispatch("error");

      expect(audio.pause).toHaveBeenCalled();
      expect(audio.src).toBe("");
    });

    it("détecte un audio déjà suffisamment chargé", () => {
      const originalAudio = globalThis.Audio;

      vi.stubGlobal(
        "Audio",
        vi.fn(function () {
          const audio = new MockAudio();

          audio.readyState = 3;

          mockAudios.push(audio);

          return audio;
        }),
      );

      manager.setPreview(1, "url-1");

      expect(manager.getEntry(1)?.status).toBe("ready");

      vi.stubGlobal("Audio", originalAudio);
    });
  });

  describe("stale events", () => {
    beforeEach(() => {
      manager.initialize([1, 2, 3]);
      manager.preloadFrom(0);
    });

    it("ignore canplay après libération de l'audio", () => {
      manager.setPreview(1, "url-1");

      const audio = mockAudios[0];

      manager.preloadFrom(1);

      expect(manager.getEntry(1)?.status).toBe("pending");

      audio.dispatch("canplay");

      expect(manager.getEntry(1)?.status).toBe("pending");
      expect(manager.getEntry(1)?.audio).toBeNull();
    });

    it("ignore error après libération de l'audio", () => {
      manager.setPreview(1, "url-1");

      const audio = mockAudios[0];

      manager.preloadFrom(1);

      audio.error = { code: 4 } as MediaError;
      audio.dispatch("error");

      expect(manager.getEntry(1)?.status).toBe("pending");
      expect(manager.getEntry(1)?.audio).toBeNull();
    });

    it("ignore les événements d'une ancienne génération", () => {
      manager.setPreview(1, "url-1");

      const oldAudio = mockAudios[0];

      manager.initialize([1, 2]);
      manager.preloadFrom(0);
      manager.setPreview(1, "url-1");

      const currentAudio = mockAudios[1];

      oldAudio.dispatch("canplay");

      expect(manager.getEntry(1)?.audio).toBe(currentAudio);
      expect(manager.getEntry(1)?.status).toBe("loading");
    });

    it("ne libère pas un nouvel audio à cause d'un ancien événement", () => {
      manager.setPreview(1, "url-1");

      const oldAudio = mockAudios[0];

      manager.setPreview(1, "url-2");

      const currentAudio = mockAudios[1];

      oldAudio.dispatch("error");

      expect(manager.getEntry(1)?.audio).toBe(currentAudio);
      expect(manager.getEntry(1)?.status).toBe("loading");
    });
  });

  describe("lifecycle", () => {
    beforeEach(() => {
      manager.initialize([1, 2]);
      manager.preloadFrom(0);

      manager.setPreview(1, "url-1");
      manager.setPreview(2, "url-2");
    });

    it("reset libère tous les éléments audio", () => {
      const audios = [...mockAudios];

      manager.reset();

      for (const audio of audios) {
        expect(audio.pause).toHaveBeenCalled();
        expect(audio.src).toBe("");
      }

      expect(manager.getSnapshot().audios.size).toBe(0);
    });

    it("initialize libère les anciens éléments audio", () => {
      const oldAudios = [...mockAudios];

      manager.initialize([3, 4]);

      for (const audio of oldAudios) {
        expect(audio.pause).toHaveBeenCalled();
        expect(audio.src).toBe("");
      }

      expect(manager.getSnapshot().audios.size).toBe(2);
      expect(manager.getEntry(3)?.status).toBe("pending");
    });

    it("destroy libère les ressources", () => {
      const audios = [...mockAudios];

      manager.destroy();

      for (const audio of audios) {
        expect(audio.pause).toHaveBeenCalled();
        expect(audio.src).toBe("");
      }
    });

    it("destroy supprime les abonnements", () => {
      const listener = vi.fn();

      manager.subscribe(listener);

      manager.destroy();

      expect(listener).not.toHaveBeenCalled();
    });

    it("interdit les opérations après destruction", () => {
      manager.destroy();

      expect(() => manager.initialize([1])).toThrow();
      expect(() => manager.preloadFrom(0)).toThrow();
      expect(() => manager.setPreview(1, "url")).toThrow();
      expect(() => manager.setUnavailable(1, "error")).toThrow();
      expect(() => manager.subscribe(vi.fn())).toThrow();
      expect(() => manager.reset()).toThrow();
    });

    it("n'émet plus de notifications après destruction", () => {
      const listener = vi.fn();

      manager.subscribe(listener);

      manager.destroy();

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe("loadAudio", () => {
    it("crée un élément audio et passe en loading", () => {
      manager.initialize([1]);
      manager.preloadFrom(0);

      manager.setPreview(1, "url-1");

      expect(mockAudios).toHaveLength(1);
      expect(mockAudios[0].src).toBe("url-1");

      expect(manager.getEntry(1)?.status).toBe("loading");
    });

    it("passe en ready après canplay", () => {
      manager.initialize([1]);
      manager.preloadFrom(0);

      manager.setPreview(1, "url-1");

      mockAudios[0].simulateCanPlay();

      expect(manager.getEntry(1)?.status).toBe("ready");
      expect(manager.getEntry(1)?.audio).toBe(mockAudios[0]);
    });

    it("passe en error après une erreur de chargement", () => {
      manager.initialize([1]);
      manager.preloadFrom(0);

      manager.setPreview(1, "url-1");

      mockAudios[0].simulateError();

      expect(manager.getEntry(1)?.status).toBe("error");
      expect(manager.getEntry(1)?.audio).toBeNull();
    });
  });

  it("ignore canplay de l'ancien audio après remplacement", () => {
    manager.initialize([1, 2]);
    manager.preloadFrom(0);

    manager.setPreview(1, "url-1");

    const oldAudio = mockAudios[0];

    manager.setPreview(1, "url-2");

    const newAudio = mockAudios[1];

    expect(manager.getEntry(1)?.status).toBe("loading");
    expect(manager.getEntry(1)?.audio).toBe(newAudio);

    oldAudio.simulateCanPlay();

    expect(manager.getEntry(1)?.status).toBe("loading");
    expect(manager.getEntry(1)?.audio).toBe(newAudio);
  });

  it("ignore error de l'ancien audio après remplacement", () => {
    manager.initialize([1, 2]);
    manager.preloadFrom(0);

    manager.setPreview(1, "url-1");

    const oldAudio = mockAudios[0];

    manager.setPreview(1, "url-2");

    const newAudio = mockAudios[1];

    oldAudio.simulateError();

    expect(manager.getEntry(1)?.status).toBe("loading");
    expect(manager.getEntry(1)?.audio).toBe(newAudio);
  });

  it("ignore canplay après une erreur de chargement", () => {
    manager.initialize([1, 2]);
    manager.preloadFrom(0);

    manager.setPreview(1, "url-1");

    const audio = mockAudios[0];

    audio.simulateError();

    audio.simulateCanPlay();

    expect(manager.getEntry(1)?.status).toBe("error");
    expect(manager.getEntry(1)?.audio).toBeNull();
  });

  describe("subscriptions", () => {
    beforeEach(() => {
      manager.initialize([1, 2]);
    });

    it("notifie les abonnés après une modification", () => {
      const listener = vi.fn();

      manager.subscribe(listener);

      manager.setPreview(1, "url-1");

      expect(listener).toHaveBeenCalled();
    });

    it("permet de se désabonner", () => {
      const listener = vi.fn();

      const unsubscribe = manager.subscribe(listener);

      unsubscribe();

      manager.setPreview(1, "url-1");

      expect(listener).not.toHaveBeenCalled();
    });

    it("notifie les abonnés après un changement de statut", () => {
      manager.preloadFrom(0);

      const listener = vi.fn();

      manager.subscribe(listener);

      manager.setPreview(1, "url-1");

      listener.mockClear();

      mockAudios[0].simulateCanPlay();

      expect(listener).toHaveBeenCalledTimes(1);
    });

    it("ne notifie pas un abonné plusieurs fois pour un même événement", () => {
      const listener = vi.fn();

      manager.subscribe(listener);

      manager.setPreview(1, "url-1");

      expect(listener).toHaveBeenCalledTimes(1);
    });
  });

  describe("snapshots", () => {
    beforeEach(() => {
      manager.initialize([1, 2]);
    });

    it("retourne toujours la même référence entre deux modifications", () => {
      const first = manager.getSnapshot();
      const second = manager.getSnapshot();

      expect(first).toBe(second);
    });

    it("crée un nouveau snapshot après une modification", () => {
      const previous = manager.getSnapshot();

      manager.setPreview(1, "url-1");

      const next = manager.getSnapshot();

      expect(next).not.toBe(previous);
    });

    it("ne modifie pas un ancien snapshot après une mise à jour", () => {
      const previous = manager.getSnapshot();

      manager.setPreview(1, "url-1");

      expect(previous.audios.get(1)?.status).toBe("pending");
      expect(manager.getSnapshot().audios.get(1)?.status).toBe("pending");
    });

    it("ne partage pas la Map entre deux snapshots", () => {
      const previous = manager.getSnapshot();

      manager.setPreview(1, "url-1");

      const next = manager.getSnapshot();

      expect(next.audios).not.toBe(previous.audios);
    });
  });

  describe("setUnavailable", () => {
    beforeEach(() => {
      manager.initialize([1, 2]);
      manager.preloadFrom(0);
    });

    it("marque un morceau comme indisponible", () => {
      manager.setUnavailable(1, "Preview indisponible");

      const entry = manager.getEntry(1);

      expect(entry?.status).toBe("error");
      expect(entry?.audio).toBeNull();
      expect(entry?.error).toBe("Preview indisponible");
    });

    it("ignore un trackId inconnu", () => {
      manager.setUnavailable(999, "Erreur");

      expect(manager.getEntry(999)).toBeNull();
    });

    it("libère un audio en cours de chargement", () => {
      manager.setPreview(1, "url-1");

      const audio = mockAudios[0];

      manager.setUnavailable(1, "Indisponible");

      expect(audio.pause).toHaveBeenCalled();
      expect(audio.src).toBe("");
      expect(manager.getEntry(1)?.status).toBe("error");
    });

    it("ignore une indisponibilité si l'audio est déjà ready", () => {
      manager.setPreview(1, "url-1");

      const audio = mockAudios[0];

      audio.simulateCanPlay();

      manager.setUnavailable(1, "Erreur");

      expect(manager.getEntry(1)?.status).toBe("ready");
      expect(manager.getEntry(1)?.audio).toBe(audio);
    });

    it("ignore les événements tardifs après indisponibilité", () => {
      manager.setPreview(1, "url-1");

      const audio = mockAudios[0];

      manager.setUnavailable(1, "Indisponible");

      audio.simulateCanPlay();

      expect(manager.getEntry(1)?.status).toBe("error");
      expect(manager.getEntry(1)?.audio).toBeNull();
    });
  });

  // Les prochaines catégories seront ajoutées ici.
});
