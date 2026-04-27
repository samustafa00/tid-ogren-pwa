import type { LessonUnit, LessonWord } from "../types/dataset";
import { createExamWords, getRandomPracticeItem, getReferenceMediaItems } from "../lessons/datasetLoader";

export interface QuizQuestion {
  word: LessonWord;
  order: number;
}

export function buildUnitQuiz(unit: LessonUnit, questionCount = 5): QuizQuestion[] {
  return createExamWords(unit, questionCount).map((word, index) => ({
    word,
    order: index + 1
  }));
}

export function pickTaskWord(units: LessonUnit[]): LessonWord | null {
  return getRandomPracticeItem(units);
}

export function pickGuessWord(units: LessonUnit[], random = Math.random): LessonWord | null {
  const words = getReferenceMediaItems(units);
  if (words.length === 0) return null;
  return words[Math.floor(random() * words.length)] ?? null;
}
