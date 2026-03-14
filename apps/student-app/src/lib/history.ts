import { createSeedlingStorage } from '../../../../packages/storage/src/index.ts'
import type {
  Lesson,
  QuizAttemptRecord,
  StoredLessonRecord,
  StoredLessonSnapshot,
} from './types'

const LESSON_SNAPSHOTS_KEY = 'seedling.lesson-snapshots.v1'
const HISTORY_LIMIT = 12
const seedlingStorage = createSeedlingStorage()

export function loadLessonRecords() {
  return seedlingStorage.listLessons()
}

export function loadLessonSnapshots() {
  return readStorage<StoredLessonSnapshot[]>(LESSON_SNAPSHOTS_KEY, [])
}

export function loadQuizAttempts() {
  return seedlingStorage.listQuizAttempts()
}

export function saveLessonSnapshot(lesson: Lesson) {
  const record: StoredLessonRecord = {
    lessonId: lesson.lesson_id,
    seed: lesson.seed.raw,
    generatedAt: lesson.metadata.generated_at,
    lessonTitle: lesson.lesson_title,
  }
  seedlingStorage.saveLesson(record)
  const nextRecords = seedlingStorage.listLessons().slice(0, HISTORY_LIMIT)
  const nextSnapshots = dedupeByLessonId(
    [{ record, lesson }, ...loadLessonSnapshots()],
    (item) => item.lesson.lesson_id,
  ).slice(0, HISTORY_LIMIT)

  writeStorage(LESSON_SNAPSHOTS_KEY, nextSnapshots)

  return {
    records: nextRecords,
    snapshots: nextSnapshots,
  }
}

export function saveQuizAttempt(attempt: QuizAttemptRecord) {
  seedlingStorage.saveQuizAttempt(attempt)
  const nextAttempts = seedlingStorage
    .listQuizAttempts()
    .slice(0, HISTORY_LIMIT * 20)

  return nextAttempts
}

function readStorage<T>(key: string, fallback: T) {
  if (typeof window === 'undefined') {
    return fallback
  }

  try {
    const rawValue = window.localStorage.getItem(key)

    if (!rawValue) {
      return fallback
    }

    return JSON.parse(rawValue) as T
  } catch {
    return fallback
  }
}

function writeStorage<T>(key: string, value: T) {
  if (typeof window === 'undefined') {
    return
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Local history is best-effort for the MVP.
  }
}

function dedupeByLessonId<T>(
  entries: T[],
  getId: (entry: T) => string = (entry) => (entry as StoredLessonRecord).lessonId,
) {
  const seen = new Set<string>()

  return entries.filter((entry) => {
    const lessonId = getId(entry)

    if (seen.has(lessonId)) {
      return false
    }

    seen.add(lessonId)
    return true
  })
}
