import type {
  GameRequirements,
  DimensionRequirement,
} from "../../types/gameRequirements";
import type { QuestionType } from "../../types/question";
import type { QuizDimension } from "../../config/quizDimensions";
import { questionDefinitions } from "../../config/questionDefinitions";

import type { GameConfig } from "../../../game-setup/types/gameConfig";
import type { ResolvedGameSettings } from "../../../game-setup/types/gameProfile";

/**
 * Répartit équitablement les questions entre les types actifs.
 *
 * Si le nombre de questions est inférieur au nombre de types,
 * les premiers types de la liste sont retenus.
 */
function distributeQuestionCounts(
  questionTypes: QuestionType[],
  questionCount: number,
): Partial<Record<QuestionType, number>> {
  const uniqueTypes = [...new Set(questionTypes)];

  if (uniqueTypes.length === 0) {
    throw new Error("Aucun type de question sélectionné.");
  }

  const activeTypes = uniqueTypes.slice(0, questionCount);

  const baseCount = Math.floor(questionCount / activeTypes.length);

  const remainder = questionCount % activeTypes.length;

  const distribution: Partial<Record<QuestionType, number>> = {};

  activeTypes.forEach((type, index) => {
    distribution[type] = baseCount + (index < remainder ? 1 : 0);
  });

  return distribution;
}

/**
 * Calcule le nombre minimal de valeurs distinctes
 * souhaité pour une dimension.
 */
function calculateMinimumUniqueValues(
  questionCount: number,
  diversityRate: number,
): number {
  if (diversityRate < 0 || diversityRate > 1) {
    throw new Error(`Taux de diversité invalide : ${diversityRate}.`);
  }

  return Math.max(4, Math.ceil(questionCount * (1 + 3 * diversityRate)));
}

/**
 * Construit les besoins nécessaires à la préparation d'une partie.
 *
 * Cette fonction est indépendante de Supabase.
 */
export function buildGameRequirements(
  config: GameConfig,
  settings: ResolvedGameSettings,
): GameRequirements {
  if (!Number.isInteger(config.questionCount) || config.questionCount <= 0) {
    throw new Error("Le nombre de questions doit être un entier positif.");
  }

  // 1. Répartition des questions
  const questionsByType = distributeQuestionCounts(
    settings.questionTypes,
    config.questionCount,
  );

  // 2. Identification des dimensions nécessaires
  const requiredDimensions = new Set<QuizDimension>();

  // 3. Agrégation des besoins par dimension de réponse
  const answerQuestionCounts = new Map<QuizDimension, number>();

  for (const [type, count] of Object.entries(questionsByType)) {
    if (!count) continue;

    const definition = questionDefinitions[type as QuestionType];

    if (!definition) {
      throw new Error(`Aucune définition trouvée pour le type ${type}.`);
    }

    // Dimensions nécessaires à la génération
    definition.requiredDimensions.forEach((dimension) => {
      requiredDimensions.add(dimension);
    });

    // Agrégation par dimension utilisée pour les réponses
    const dimension = definition.answerDimension;

    answerQuestionCounts.set(
      dimension,
      (answerQuestionCounts.get(dimension) ?? 0) + count,
    );
  }

  // 4. Calcul des seuils de diversité
  const answerDimensions: Partial<Record<QuizDimension, DimensionRequirement>> =
    {};

  for (const [dimension, count] of answerQuestionCounts) {
    const diversityRate = settings.diversityRates[dimension];

    const requirement: DimensionRequirement = {
      questionCount: count,
      diversityRate,
      minimumUniqueValues: calculateMinimumUniqueValues(count, diversityRate),
    };

    answerDimensions[dimension] = requirement;
  }

  // 5. Construction du résultat
  return {
    questionCount: config.questionCount,

    questionsByType,

    requiredDimensions: [...requiredDimensions],

    answerDimensions,

    requiredSourceTracks: config.questionCount,
  };
}
