import type { QuizDimension } from "../../config/quizDimensions";

/**
 * Statistiques relatives aux morceaux supports.
 */
export interface SourceTrackStatistics {
  availableCount: number;
}

/**
 * Statistiques relatives à une dimension de réponse.
 */
export type DistractorSearchScope = "sameGenre" | "selectedGenres" | "global";

export interface DimensionCatalogStatistics {
  /**
   * Nombre de valeurs distinctes disponibles
   * pour chaque périmètre de recherche.
   */
  availabilityByScope: Partial<Record<DistractorSearchScope, number>>;
}
/**
 * Statistiques retournées par le catalogue.
 */
export interface CatalogStatistics {
  sourceTracks: SourceTrackStatistics;

  answerDimensions: Partial<Record<QuizDimension, DimensionCatalogStatistics>>;
}
