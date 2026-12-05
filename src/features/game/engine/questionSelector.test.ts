import { describe, it, expect } from "vitest";

import { selectQuestions } from "./questionSelector";
import type { GameConfig } from "../../game-setup/types/gameConfig";
import { getDefaultGameConfig } from "../../game-setup/utils/defaultGameConfig";
import { musicService } from "../../music/services/musicService";

const tracks = musicService.getAllTracks();

describe("questionSelector", () => {
  it("génère le nombre de questions demandé", () => {
    const config: GameConfig = {
      ...getDefaultGameConfig("solo"),
      questionCount: 10,
    };

    const questions = selectQuestions(tracks, config);

    expect(questions).toHaveLength(10);
  });

  it("ne sélectionne jamais deux fois le même morceau", () => {
    const config: GameConfig = {
      ...getDefaultGameConfig("solo"),
      questionCount: 20,
    };

    const questions = selectQuestions(tracks, config);

    const trackIds = questions.map((question) => question.trackId);

    expect(new Set(trackIds).size).toBe(20);
  });

  it("respecte les genres sélectionnés", () => {
    const config: GameConfig = {
      ...getDefaultGameConfig("solo"),
      questionCount: 10,
      genres: ["Rap français"],
    };

    const questions = selectQuestions(tracks, config);

    const selectedIds = new Set(
      tracks
        .filter((track) => track.genre === "Rap français")
        .map((track) => track.id),
    );

    questions.forEach((question) => {
      expect(selectedIds.has(question.trackId)).toBe(true);
    });
  });

  it("utilise les types de questions sélectionnés", () => {
    const config: GameConfig = {
      ...getDefaultGameConfig("solo"),
      questionCount: 12,
      questionTypes: ["title", "artist", "album"] as const,
    };

    const questions = selectQuestions(tracks, config);

    questions.forEach((question) => {
      expect(config.questionTypes).toContain(question.type);
    });
  });

  it("répartit équitablement les types de questions", () => {
    const config: GameConfig = {
      ...getDefaultGameConfig("solo"),
      questionCount: 12,
      questionTypes: ["title", "artist", "album"] as const,
    };

    const questions = selectQuestions(tracks, config);

    const distribution = questions.reduce(
      (counts, question) => {
        counts[question.type] = (counts[question.type] ?? 0) + 1;

        return counts;
      },
      {} as Record<string, number>,
    );

    const counts = Object.values(distribution);

    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });

  it("refuse une configuration demandant trop de questions", () => {
    const config: GameConfig = {
      ...getDefaultGameConfig("solo"),
      questionCount: 50,
    };

    expect(() => selectQuestions(tracks, config)).toThrow();
  });

  it("refuse un type de question avec trop peu de réponses distinctes", () => {
    const limitedTracks = tracks.slice(0, 4).map((track, index) => ({
      ...track,
      id: `test-${index}`,
      genre: "Test",
      album: "Album unique",
    }));

    const config: GameConfig = {
      ...getDefaultGameConfig("solo"),
      questionCount: 4,
      genres: ["Test"],
      questionTypes: ["album"] as const,
    };

    expect(() => selectQuestions(limitedTracks, config)).toThrow(
      /réponses distinctes/,
    );
  });
});
