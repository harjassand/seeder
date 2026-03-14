import { useEffect, useState } from 'react'
import type { Lesson } from '../lib/types'

type LessonFocusModeProps = {
  lesson: Lesson
  open: boolean
  onClose: () => void
}

const STAGES = [
  'Overview',
  'Deep Dive',
  'Worked Examples',
  'Practice',
  'Vocabulary',
  'Alignment',
] as const

export function LessonFocusMode({
  lesson,
  open,
  onClose,
}: LessonFocusModeProps) {
  const [activeStageIndex, setActiveStageIndex] = useState(0)
  const [revealedWorkedAnswers, setRevealedWorkedAnswers] = useState<string[]>([])
  const [revealedPracticeHints, setRevealedPracticeHints] = useState<string[]>([])
  const [revealedPracticeAnswers, setRevealedPracticeAnswers] = useState<string[]>([])
  const activeStage = STAGES[activeStageIndex]

  useEffect(() => {
    if (!open) {
      return
    }

    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }

      if (event.key === 'ArrowRight') {
        setActiveStageIndex((current) => Math.min(current + 1, STAGES.length - 1))
      }

      if (event.key === 'ArrowLeft') {
        setActiveStageIndex((current) => Math.max(current - 1, 0))
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose, open])

  useEffect(() => {
    if (!open) {
      setActiveStageIndex(0)
      setRevealedWorkedAnswers([])
      setRevealedPracticeHints([])
      setRevealedPracticeAnswers([])
    }
  }, [open])

  if (!open) {
    return null
  }

  function toggleWorkedAnswer(title: string) {
    setRevealedWorkedAnswers((current) =>
      current.includes(title)
        ? current.filter((item) => item !== title)
        : [...current, title],
    )
  }

  function togglePracticeHint(id: string) {
    setRevealedPracticeHints((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }

  function togglePracticeAnswer(id: string) {
    setRevealedPracticeAnswers((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }

  return (
    <div className="focus-mode" role="dialog" aria-modal="true" aria-label="Lesson focus mode">
      <div className="focus-mode__backdrop" onClick={onClose} />
      <section className="focus-mode__panel">
        <header className="focus-mode__header">
          <div>
            <span className="section-kicker">Immersive lesson</span>
            <h2>{lesson.lesson_title}</h2>
            <p className="focus-mode__hook">{lesson.hook}</p>
          </div>
          <div className="focus-mode__header-actions">
            <div className="focus-mode__progress-copy">
              <strong>
                {activeStageIndex + 1}/{STAGES.length}
              </strong>
              <span>{activeStage}</span>
            </div>
            <button className="secondary-button" type="button" onClick={onClose}>
              Close
            </button>
          </div>
        </header>

        <nav className="focus-mode__nav" aria-label="Lesson sections">
          {STAGES.map((stage, index) => (
            <button
              key={stage}
              type="button"
              className={`focus-mode__tab ${activeStage === stage ? 'focus-mode__tab--active' : ''}`}
              onClick={() => setActiveStageIndex(index)}
            >
              <span>{stage}</span>
              <small>Step {index + 1}</small>
            </button>
          ))}
        </nav>

        <div className="focus-mode__body">
          {activeStage === 'Overview' ? (
            <div className="focus-mode__content">
              <div className="focus-mode__intro">
                {lesson.explanation.split(/\n{2,}/).map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>

              {lesson.key_takeaways?.length ? (
                <article className="focus-mode__section-card">
                  <span className="section-kicker">What to remember</span>
                  <ul className="focus-mode__takeaways">
                    {lesson.key_takeaways.map((takeaway) => (
                      <li key={takeaway}>{takeaway}</li>
                    ))}
                  </ul>
                </article>
              ) : null}

              <div className="focus-mode__milestone-row">
                <div className="focus-mode__milestone-card">
                  <strong>{lesson.lesson_sections?.length ?? 0}</strong>
                  <span>Deep-dive sections</span>
                </div>
                <div className="focus-mode__milestone-card">
                  <strong>{lesson.worked_examples?.length ?? 0}</strong>
                  <span>Worked examples</span>
                </div>
                <div className="focus-mode__milestone-card">
                  <strong>{lesson.guided_practice?.length ?? 0}</strong>
                  <span>Practice checks</span>
                </div>
                <div className="focus-mode__milestone-card">
                  <strong>{lesson.quiz.length}</strong>
                  <span>Quiz questions</span>
                </div>
              </div>
            </div>
          ) : null}

          {activeStage === 'Deep Dive' ? (
            <div className="focus-mode__grid">
              {(lesson.lesson_sections ?? []).map((section) => (
                <article className="focus-mode__section-card" key={section.title}>
                  <span className="section-kicker">{section.title}</span>
                  <h3>{section.title}</h3>
                  <p>{section.body}</p>
                </article>
              ))}
              {lesson.examples.map((example, index) => (
                <article className="focus-mode__section-card focus-mode__section-card--accent" key={example}>
                  <span className="section-kicker">Real example {index + 1}</span>
                  <p>{example}</p>
                </article>
              ))}
            </div>
          ) : null}

          {activeStage === 'Worked Examples' ? (
            <div className="focus-mode__content">
              {(lesson.worked_examples ?? []).map((example) => {
                const answerRevealed = revealedWorkedAnswers.includes(example.title)

                return (
                  <article className="focus-mode__lesson-step" key={example.title}>
                    <div className="focus-mode__lesson-step-header">
                      <div>
                        <span className="section-kicker">Worked example</span>
                        <h3>{example.title}</h3>
                      </div>
                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() => toggleWorkedAnswer(example.title)}
                      >
                        {answerRevealed ? 'Hide answer' : 'Reveal answer'}
                      </button>
                    </div>
                    <p>{example.walkthrough}</p>
                    <div className="focus-mode__check-card">
                      <strong>Check yourself</strong>
                      <p>{example.check_question}</p>
                      {answerRevealed ? (
                        <div className="focus-mode__answer-card">
                          <span className="section-kicker">Expected answer</span>
                          <p>{example.answer}</p>
                        </div>
                      ) : null}
                    </div>
                  </article>
                )
              })}
            </div>
          ) : null}

          {activeStage === 'Practice' ? (
            <div className="focus-mode__content">
              {(lesson.guided_practice ?? []).map((item, index) => {
                const hintRevealed = revealedPracticeHints.includes(item.id)
                const answerRevealed = revealedPracticeAnswers.includes(item.id)

                return (
                  <article className="focus-mode__lesson-step" key={item.id}>
                    <div className="focus-mode__lesson-step-header">
                      <div>
                        <span className="section-kicker">Practice {index + 1}</span>
                        <h3>{item.prompt}</h3>
                      </div>
                      <div className="focus-mode__inline-actions">
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => togglePracticeHint(item.id)}
                        >
                          {hintRevealed ? 'Hide hint' : 'Show hint'}
                        </button>
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => togglePracticeAnswer(item.id)}
                        >
                          {answerRevealed ? 'Hide answer' : 'Reveal answer'}
                        </button>
                      </div>
                    </div>

                    <div className="focus-mode__practice-box">
                      <textarea
                        className="focus-mode__response-box"
                        placeholder="Think it through, then write your own answer here."
                      />
                    </div>

                    {hintRevealed ? (
                      <div className="focus-mode__hint-card">
                        <span className="section-kicker">Hint</span>
                        <p>{item.hint}</p>
                      </div>
                    ) : null}

                    {answerRevealed ? (
                      <div className="focus-mode__answer-card">
                        <span className="section-kicker">Expected answer</span>
                        <p>{item.expected_answer}</p>
                      </div>
                    ) : null}
                  </article>
                )
              })}
            </div>
          ) : null}

          {activeStage === 'Vocabulary' ? (
            <div className="focus-mode__grid">
              {lesson.vocabulary.map((item) => (
                <article className="focus-mode__section-card" key={item.word}>
                  <span className="section-kicker">{item.word}</span>
                  <h3>{item.word}</h3>
                  <p>{item.definition}</p>
                </article>
              ))}
            </div>
          ) : null}

          {activeStage === 'Alignment' ? (
            <div className="focus-mode__content">
              {lesson.source_guidance ? (
                <>
                  <div className="focus-mode__alignment">
                    <span className="section-kicker">Source title</span>
                    <h3>{lesson.source_guidance.source_title}</h3>
                    <p>{lesson.source_guidance.focus_summary}</p>
                  </div>
                  <div className="focus-mode__alignment-grid">
                    <article className="focus-mode__section-card">
                      <span className="section-kicker">Learning goals</span>
                      <ul className="focus-mode__bullet-list">
                        {lesson.source_guidance.learning_goals.map((goal) => (
                          <li key={goal}>{goal}</li>
                        ))}
                      </ul>
                    </article>
                    <article className="focus-mode__section-card">
                      <span className="section-kicker">Reference points</span>
                      <ul className="focus-mode__bullet-list">
                        {lesson.source_guidance.reference_points.map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>
                    </article>
                  </div>
                  <article className="focus-mode__excerpt">
                    <span className="section-kicker">Source excerpt</span>
                    <p>{lesson.source_guidance.source_excerpt}</p>
                  </article>
                </>
              ) : (
                <p className="helper-copy">
                  No source grounding packet was attached to this lesson.
                </p>
              )}
            </div>
          ) : null}
        </div>

        <footer className="focus-mode__footer">
          <button
            className="secondary-button"
            type="button"
            disabled={activeStageIndex === 0}
            onClick={() => setActiveStageIndex((current) => Math.max(current - 1, 0))}
          >
            Previous step
          </button>
          <button
            className="primary-button"
            type="button"
            disabled={activeStageIndex === STAGES.length - 1}
            onClick={() => setActiveStageIndex((current) => Math.min(current + 1, STAGES.length - 1))}
          >
            Next step
          </button>
        </footer>
      </section>
    </div>
  )
}
