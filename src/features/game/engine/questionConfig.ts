import type { QuestionType } from "../types/question";

export const questionConfig: Record<QuestionType, { prompt: string }> = {
  title: {
    prompt: "Quel est le titre de ce morceau ?",
  },

  artist: {
    prompt: "Qui interprète ce morceau ?",
  },

  releaseYear: {
    prompt: "En quelle année ce morceau est-il sorti ?",
  },

  album: {
    prompt: "De quel album est extrait ce morceau ?",
  },
};
