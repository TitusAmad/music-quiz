import type { GameConfig } from "../types/gameConfig";
import { gameProfiles } from "./gameProfiles";

export function validateGameConfig(config: GameConfig): string[] {
  const errors: string[] = [];

  // Cohérence du mode et du profil
  if (config.setupMode === "manual" && config.profile !== "manual") {
    errors.push("Le profil de configuration est invalide.");
  }

  if (config.setupMode === "preset" && config.profile === "manual") {
    errors.push("Sélectionne un profil de difficulté.");
  }

  // Période musicale
  if (
    !Number.isInteger(config.yearRange.min) ||
    !Number.isInteger(config.yearRange.max) ||
    config.yearRange.min > config.yearRange.max
  ) {
    errors.push("La période musicale est invalide.");
  }

  // Nombre de questions
  if (!Number.isInteger(config.questionCount) || config.questionCount <= 0) {
    errors.push("Le nombre de questions doit être un entier positif.");
  }

  // Types de questions
  const questionTypes =
    config.setupMode === "preset" && config.profile !== "manual"
      ? gameProfiles[config.profile].questionTypes
      : config.questionTypes;

  if (questionTypes.length === 0) {
    errors.push("Sélectionne au moins un type de question.");
  }

  // Temps par question
  if (
    !Number.isInteger(config.timePerQuestion) ||
    config.timePerQuestion <= 0
  ) {
    errors.push("Le temps de réponse doit être un entier positif.");
  }

  return errors;
}
