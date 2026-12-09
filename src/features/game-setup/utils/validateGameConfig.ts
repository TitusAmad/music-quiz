import type { Track } from "../../music/types/LocalMusic";
import type { GameConfig } from "../types/gameConfig";

export function validateGameConfig(
  config: GameConfig,
  tracks: Track[],
): string[] {
  const errors: string[] = [];

  if (config.questionCount <= 0) {
    errors.push("Le nombre de questions doit être positif.");
  }

  if (!Number.isInteger(config.questionCount)) {
    errors.push("Le nombre de questions doit être un entier.");
  }

  if (config.genres.some((genre) => !genre.trim())) {
    errors.push("Un genre musical ne peut pas être vide.");
  }

  if (config.questionTypes.length === 0) {
    errors.push("Sélectionne au moins un type de question.");
  }

  const availableTracks =
    config.genres.length === 0
      ? tracks
      : tracks.filter((track) => config.genres.includes(track.genre ?? ""));

  if (config.questionCount > availableTracks.length) {
    errors.push(
      `Seulement ${availableTracks.length} morceaux disponibles ` +
        `pour ${config.questionCount} questions.`,
    );
  }

  if (
    !Number.isInteger(config.timePerQuestion) ||
    config.timePerQuestion <= 0
  ) {
    errors.push("Le temps de réponse doit être un entier positif.");
  }

  return errors;
}
