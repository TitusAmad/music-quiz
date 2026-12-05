import { describe, it, expect } from "vitest";

import { generateQuestion } from "./questionGenerator";
import { musicService } from "../../music/services/musicService";

describe("questionGenerator", () => {
  const tracks = musicService.getAllTracks();

  it("génère une question avec quatre propositions", () => {
    const question = generateQuestion(tracks, tracks[0], "artist");

    expect(question.options).toHaveLength(4);
  });

  it("contient la bonne réponse dans les propositions", () => {
    const question = generateQuestion(tracks, tracks[0], "title");

    expect(question.options).toContain(question.correctAnswer);
  });

  it("ne génère pas de propositions en double", () => {
    const question = generateQuestion(tracks, tracks[0], "artist");

    const normalizedOptions = question.options.map((option) =>
      option.trim().normalize("NFC").toLowerCase(),
    );

    expect(new Set(normalizedOptions).size).toBe(4);
  });

  it("génère correctement les quatre types de questions", () => {
    const types = ["title", "artist", "releaseYear", "album"] as const;

    for (const type of types) {
      const question = generateQuestion(tracks, tracks[0], type);

      expect(question.type).toBe(type);
      expect(question.options).toHaveLength(4);
      expect(question.options).toContain(question.correctAnswer);
    }
  });

  it("refuse de générer une question si le catalogue est insuffisant", () => {
    const limitedTracks = tracks.slice(0, 1);

    expect(() =>
      generateQuestion(limitedTracks, limitedTracks[0], "artist"),
    ).toThrow();
  });
});
