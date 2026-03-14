import { createMemoryStorage } from "./memory-storage.js";
import type {
  QuizAttemptRecord,
  SeedlingStorage,
  StorageLike,
  StoredLessonRecord,
} from "./types.js";

const DEFAULT_NAMESPACE = "seedling";

export const STORAGE_KEYS = {
  lessons: "lessons",
  quizAttempts: "quiz-attempts",
} as const;

const isStoredLessonRecord = (value: unknown): value is StoredLessonRecord => {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.lessonId === "string" &&
    typeof candidate.seed === "string" &&
    typeof candidate.generatedAt === "string" &&
    typeof candidate.lessonTitle === "string"
  );
};

const isQuizAttemptRecord = (value: unknown): value is QuizAttemptRecord => {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.lessonId === "string" &&
    typeof candidate.questionId === "string" &&
    typeof candidate.selectedAnswer === "string" &&
    typeof candidate.correct === "boolean" &&
    typeof candidate.answeredAt === "string"
  );
};

const readRecords = <T>(
  storage: StorageLike,
  key: string,
  guard: (value: unknown) => value is T,
): T[] => {
  const raw = storage.getItem(key);

  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw) as unknown;

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(guard);
  } catch {
    return [];
  }
};

const writeRecords = <T>(
  storage: StorageLike,
  key: string,
  records: T[],
): void => {
  storage.setItem(key, JSON.stringify(records));
};

const sortDescendingBy = <T>(
  records: T[],
  getValue: (record: T) => string,
): T[] =>
  [...records].sort((left, right) =>
    getValue(right).localeCompare(getValue(left)),
  );

const dedupeLessons = (records: StoredLessonRecord[]): StoredLessonRecord[] => {
  const latestByLessonId = new Map<string, StoredLessonRecord>();

  for (const record of sortDescendingBy(
    records,
    (lesson) => lesson.generatedAt,
  )) {
    if (!latestByLessonId.has(record.lessonId)) {
      latestByLessonId.set(record.lessonId, record);
    }
  }

  return [...latestByLessonId.values()];
};

const resolveStorage = (storage?: StorageLike): StorageLike => {
  if (storage) {
    return storage;
  }

  if (typeof window !== "undefined") {
    return window.localStorage;
  }

  return createMemoryStorage();
};

export const createSeedlingStorage = (options?: {
  storage?: StorageLike;
  namespace?: string;
}): SeedlingStorage => {
  const namespace = options?.namespace ?? DEFAULT_NAMESPACE;
  const storage = resolveStorage(options?.storage);
  const lessonsKey = `${namespace}:${STORAGE_KEYS.lessons}`;
  const attemptsKey = `${namespace}:${STORAGE_KEYS.quizAttempts}`;

  const readLessons = (): StoredLessonRecord[] =>
    sortDescendingBy(
      readRecords(storage, lessonsKey, isStoredLessonRecord),
      (record) => record.generatedAt,
    );

  const readAttempts = (): QuizAttemptRecord[] =>
    sortDescendingBy(
      readRecords(storage, attemptsKey, isQuizAttemptRecord),
      (record) => record.answeredAt,
    );

  return {
    saveLesson(record) {
      writeRecords(
        storage,
        lessonsKey,
        dedupeLessons([...readLessons(), record]),
      );
    },
    saveQuizAttempt(record) {
      writeRecords(storage, attemptsKey, [...readAttempts(), record]);
    },
    listLessons() {
      return readLessons();
    },
    listQuizAttempts(lessonId) {
      const attempts = readAttempts();

      return lessonId
        ? attempts.filter((record) => record.lessonId === lessonId)
        : attempts;
    },
    clearAll() {
      storage.removeItem(lessonsKey);
      storage.removeItem(attemptsKey);
    },
  };
};
