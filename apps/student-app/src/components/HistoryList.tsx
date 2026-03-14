import {
  formatTimestamp,
  getAttemptSummary,
  sortSnapshotsByDate,
} from '../lib/lesson-state'
import type {
  QuizAttemptRecord,
  StoredLessonRecord,
  StoredLessonSnapshot,
} from '../lib/types'

type HistoryListProps = {
  activeLessonId: string | null
  attempts: QuizAttemptRecord[]
  records: StoredLessonRecord[]
  snapshots: StoredLessonSnapshot[]
  onSelectLesson: (snapshot: StoredLessonSnapshot) => void
}

export function HistoryList({
  activeLessonId,
  attempts,
  records,
  snapshots,
  onSelectLesson,
}: HistoryListProps) {
  const orderedSnapshots = sortSnapshotsByDate(snapshots)

  return (
    <section className="panel history-panel">
      <div className="panel-heading">
        <div>
          <span className="section-kicker">6. Local history</span>
          <h2>Saved lessons and quiz attempts.</h2>
        </div>
        <span className="history-count">{records.length} saved</span>
      </div>

      {orderedSnapshots.length === 0 ? (
        <p className="history-empty">
          Generate a lesson to create the first local record.
        </p>
      ) : (
        <div className="history-list">
          {orderedSnapshots.map((snapshot) => {
            const summary = getAttemptSummary(snapshot.lesson.lesson_id, attempts)
            const isActive = snapshot.lesson.lesson_id === activeLessonId

            return (
              <button
                className={`history-card ${isActive ? 'history-card--active' : ''}`}
                key={snapshot.lesson.lesson_id}
                type="button"
                onClick={() => onSelectLesson(snapshot)}
              >
                <div className="history-card__header">
                  <strong>{snapshot.record.lessonTitle}</strong>
                  <span>{formatTimestamp(snapshot.record.generatedAt)}</span>
                </div>
                <p className="history-card__seed">{snapshot.record.seed}</p>
                <div className="history-card__metrics">
                  <span>{summary.total} attempts</span>
                  <span>{summary.correct} correct</span>
                  <span>{summary.incorrect} wrong</span>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
