import { describe, it, expect } from "vitest";
import { validateGameConfig } from "./validateGameConfig";
import { getDefaultGameConfig } from "./defaultGameConfig";
import type { Track } from "../../music/types/LocalMusic";

const tracks = [
  {
    id: "track-001",
    title: "Song One",
    artists: [
      {
        artistId: "artist-001",
        name: "Artist One",
        role: "main",
      },
    ],
    album: "Album One",
    releaseYear: 2020,
    genre: "Rap français",
    audioUrl: "/audio/track-001.mp3",
  },
  {
    id: "track-002",
    title: "Song Two",
    artists: [
      {
        artistId: "artist-002",
        name: "Artist Two",
        role: "main",
      },
    ],
    album: "Album Two",
    releaseYear: 2021,
    genre: "Pop",
    audioUrl: "/audio/track-002.mp3",
  },
] satisfies Track[];

describe("validateGameConfig", () => {
  it("accepte une configuration valide", () => {
    const config = {
      ...getDefaultGameConfig("solo"),
      questionCount: 2,
    };

    expect(validateGameConfig(config, tracks)).toEqual([]);
  });

  it("refuse un nombre de questions supérieur au catalogue", () => {
    const config = {
      ...getDefaultGameConfig("solo"),
      questionCount: 3,
    };

    expect(validateGameConfig(config, tracks)).toContain(
      "Seulement 2 morceaux disponibles pour 3 questions.",
    );
  });

  it("considère une liste de genres vide comme tous les genres", () => {
    const config = {
      ...getDefaultGameConfig("solo"),
      questionCount: 2,
      genres: [],
    };

    expect(validateGameConfig(config, tracks)).toEqual([]);
  });

  it("refuse une configuration sans type de question", () => {
    const config = {
      ...getDefaultGameConfig("solo"),
      questionCount: 2,
      questionTypes: [],
    };

    expect(validateGameConfig(config, tracks)).toContain(
      "Sélectionne au moins un type de question.",
    );
  });
});
