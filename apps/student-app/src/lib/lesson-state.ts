import type {
  ApiSource,
  BridgeStatus,
  GenerationPhase,
  Lesson,
  QuizAttemptRecord,
  StoredLessonSnapshot,
} from './types'

export function getBridgeStatusCopy(status: BridgeStatus) {
  switch (status) {
    case 'online':
      return 'online'
    case 'offline':
      return 'offline'
    default:
      return 'checking'
  }
}

export function getGenerationPhaseCopy(phase: GenerationPhase) {
  switch (phase) {
    case 'parsing':
      return {
        label: 'Parsing seed',
        detail: 'The app is validating the seed format before generation.',
      }
    case 'generating':
      return {
        label: 'Generating lesson',
        detail: 'The lesson request is running and the UI is waiting on content.',
      }
    case 'ready':
      return {
        label: 'Lesson ready',
        detail: 'The lesson is rendered and the quiz is ready to answer.',
      }
    case 'error':
      return {
        label: 'Needs attention',
        detail: 'The last request failed. Fix the seed or bridge connection and try again.',
      }
    default:
      return {
        label: 'Ready for input',
        detail: 'Paste the canonical seed, then start generation.',
      }
  }
}

export function formatTimestamp(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.valueOf())) {
    return value
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export function getAttemptSummary(
  lessonId: string,
  attempts: QuizAttemptRecord[],
) {
  const lessonAttempts = attempts.filter((attempt) => attempt.lessonId === lessonId)
  const correct = lessonAttempts.filter((attempt) => attempt.correct).length

  return {
    total: lessonAttempts.length,
    correct,
    incorrect: lessonAttempts.length - correct,
  }
}

export function getCorrectAttemptCount(attempts: QuizAttemptRecord[]) {
  return new Set(
    attempts
      .filter((attempt) => attempt.correct)
      .map((attempt) => attempt.questionId),
  ).size
}

export function getResolvedQuestionIds(
  lessonId: string,
  attempts: QuizAttemptRecord[],
) {
  return [
    ...new Set(
      attempts
        .filter((attempt) => attempt.lessonId === lessonId && attempt.correct)
        .map((attempt) => attempt.questionId),
    ),
  ]
}

export function getNextQuestionIndex(lesson: Lesson, resolvedQuestionIds: string[]) {
  const nextIndex = lesson.quiz.findIndex(
    (question) => !resolvedQuestionIds.includes(question.id),
  )

  return nextIndex === -1 ? lesson.quiz.length : nextIndex
}

export function getLessonSource(lesson: Lesson): ApiSource {
  return /seedling-demo-fixture|fixture-local-stub|student-local-grounded-fallback/i.test(
    lesson.metadata.model,
  )
    ? 'fixture'
    : 'bridge'
}

export function sortSnapshotsByDate(snapshots: StoredLessonSnapshot[]) {
  return [...snapshots].sort(
    (left, right) =>
      new Date(right.record.generatedAt).valueOf() -
      new Date(left.record.generatedAt).valueOf(),
  )
}
