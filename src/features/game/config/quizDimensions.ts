export const QUIZ_DIMENSIONS = [
  "track",
  "artist",
  "album",
  "releaseYear",
] as const;

export type QuizDimension = (typeof QUIZ_DIMENSIONS)[number];

/**
 * Taux de diversité associé à chaque dimension musicale.
 * Valeur comprise entre 0 et 1.
 */
export type DiversityRates = Record<QuizDimension, number>;

/**
 * Métadonnées descriptives des dimensions.
 */
export const quizDimensions: Record<
  QuizDimension,
  {
    label: string;
    description: string;
  }
> = {
  track: {
    label: "Morceau",
    description: "Titres musicaux distincts.",
  },

  artist: {
    label: "Artiste",
    description: "Artistes distincts.",
  },

  album: {
    label: "Album",
    description: "Albums distincts.",
  },

  releaseYear: {
    label: "Année de sortie",
    description: "Années de sortie distinctes.",
  },
};
