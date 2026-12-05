export type QuestionType = "title" | "artist" | "releaseYear" | "album";

export interface QuizQuestion {
  id: string;
  trackId: string;
  type: QuestionType;

  prompt: string;

  options: string[];

  correctAnswer: string;
}
