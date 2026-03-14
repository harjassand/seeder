export type StoredLessonRecord = {
  lessonId: string;
  seed: string;
  generatedAt: string;
  lessonTitle: string;
};

export type QuizAttemptRecord = {
  lessonId: string;
  questionId: string;
  selectedAnswer: string;
  correct: boolean;
  answeredAt: string;
};

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type SeedlingStorage = {
  saveLesson: (record: StoredLessonRecord) => void;
  saveQuizAttempt: (record: QuizAttemptRecord) => void;
  listLessons: () => StoredLessonRecord[];
  listQuizAttempts: (lessonId?: string) => QuizAttemptRecord[];
  clearAll: () => void;
};
