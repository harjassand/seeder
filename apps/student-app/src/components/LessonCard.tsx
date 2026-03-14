import type { ApiSource, Lesson } from '../lib/types'
import { formatTimestamp } from '../lib/lesson-state'

type LessonCardProps = {
  lesson: Lesson
  source: ApiSource | null
  onOpenFocusMode: () => void
}

export function LessonCard({ lesson, source, onOpenFocusMode }: LessonCardProps) {
  const summaryParagraphs = lesson.explanation.split(/\n{2,}/).slice(0, 2)
  const learningPath = [
    `${lesson.lesson_sections?.length ?? 0} deep-dive sections`,
    `${lesson.worked_examples?.length ?? 0} worked examples`,
    `${lesson.guided_practice?.length ?? 0} guided practice checks`,
    `${lesson.quiz.length} quiz questions`,
  ]

  return (
    <section className="panel lesson-panel">
      <div className="panel-heading">
        <div>
          <span className="section-kicker">2. Lesson overview</span>
          <h2>{lesson.lesson_title}</h2>
          <p className="lesson-panel__lede">
            {lesson.source_guidance
              ? `Grounded in ${lesson.source_guidance.source_title}`
              : 'Ready to read, review, and open in immersive mode.'}
          </p>
        </div>
        <div className="lesson-panel__actions">
          <span className={`source-badge source-badge--${source ?? 'pending'}`}>
            {source === 'fixture'
              ? 'Fixture lesson'
              : source === 'bridge'
                ? lesson.metadata.model
                : 'Awaiting source'}
          </span>
          <button className="primary-button" type="button" onClick={onOpenFocusMode}>
            Open immersive lesson
          </button>
        </div>
      </div>

      <div className="lesson-meta-pills">
        <span className="tag lesson-meta-pill">{formatTimestamp(lesson.metadata.generated_at)}</span>
        <span className="tag lesson-meta-pill">{lesson.metadata.estimated_minutes} min</span>
        <span className="tag lesson-meta-pill">{lesson.metadata.language}</span>
        <span className="tag lesson-meta-pill">{lesson.metadata.runtime}</span>
      </div>

      <div className="lesson-block lesson-block--accent">
        <span className="section-kicker">Hook</span>
        <p>{lesson.hook}</p>
      </div>

      <div className="lesson-block">
        <span className="section-kicker">Lesson summary</span>
        <div className="lesson-copy">
          {summaryParagraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </div>

      {lesson.key_takeaways?.length ? (
        <div className="lesson-block">
          <span className="section-kicker">Key takeaways</span>
          <ul className="takeaway-list">
            {lesson.key_takeaways.map((takeaway) => (
              <li key={takeaway}>{takeaway}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="lesson-block">
        <span className="section-kicker">Learning path</span>
        <div className="lesson-path-grid">
          {learningPath.map((item) => (
            <div className="lesson-path-card" key={item}>
              {item}
            </div>
          ))}
        </div>
      </div>

      {lesson.source_guidance ? (
        <article className="lesson-source-glance">
          <span className="section-kicker">Syllabus anchor</span>
          <strong>{lesson.source_guidance.focus_heading}</strong>
          <p>{lesson.source_guidance.reference_points[0]}</p>
        </article>
      ) : null}

      <p className="lesson-panel__note">
        Use immersive mode for the full deep dive, worked examples, guided practice, vocabulary, and source alignment.
      </p>
    </section>
  )
}
