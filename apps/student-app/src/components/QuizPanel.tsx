import type { CSSProperties } from 'react'
import { RetryExplanation } from './RetryExplanation'
import { getCorrectAttemptCount } from '../lib/lesson-state'
import type {
  Lesson,
  QuizAttemptRecord,
  QuizFeedback,
} from '../lib/types'

type QuizPanelProps = {
  lesson: Lesson
  currentQuestionIndex: number
  resolvedQuestionIds: string[]
  feedback: QuizFeedback | null
  activeAttempts: QuizAttemptRecord[]
  isSubmittingAnswer: boolean
  onAnswerQuestion: (selectedAnswer: string) => void
  onAdvanceQuestion: () => void
  onRetrySameQuestion: () => void
  onRestartQuiz: () => void
}

export function QuizPanel({
  lesson,
  currentQuestionIndex,
  resolvedQuestionIds,
  feedback,
  activeAttempts,
  isSubmittingAnswer,
  onAnswerQuestion,
  onAdvanceQuestion,
  onRetrySameQuestion,
  onRestartQuiz,
}: QuizPanelProps) {
  const correctAttemptCount = getCorrectAttemptCount(activeAttempts)
  const isQuizComplete = currentQuestionIndex >= lesson.quiz.length
  const progressStyle = {
    '--progress': `${((currentQuestionIndex + 1) / lesson.quiz.length) * 100}%`,
  } as CSSProperties

  if (isQuizComplete) {
    return (
      <section className="panel quiz-panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">4. Quiz complete</span>
            <h2>Quiz loop finished.</h2>
          </div>
        </div>

        <div className="completion-card">
          <p>
            You answered
            {' '}
            <strong>{correctAttemptCount}</strong>
            {' '}
            of
            {' '}
            <strong>{lesson.quiz.length}</strong>
            {' '}
            questions correctly across saved attempts.
          </p>
          <button className="secondary-button" onClick={onRestartQuiz}>
            Restart quiz
          </button>
        </div>
      </section>
    )
  }

  const question = lesson.quiz[currentQuestionIndex]
  const canAdvance = feedback?.correct ?? false

  return (
    <section className="panel quiz-panel">
      <div className="panel-heading">
        <div>
          <span className="section-kicker">4. Quiz screen</span>
          <h2>{question.question}</h2>
        </div>
        <div className="quiz-progress">
          <strong>
            {currentQuestionIndex + 1}/{lesson.quiz.length}
          </strong>
          <span>
            {resolvedQuestionIds.length} mastered
          </span>
        </div>
      </div>

      <div aria-hidden="true" className="progress-bar" style={progressStyle} />

      <div className="quiz-options">
        {question.options.map((option, index) => {
          const optionLabel = String.fromCharCode(65 + index)
          const isSelected = feedback?.selectedAnswer === option
          const isCorrectAnswer = option === question.answer

          return (
            <button
              className={[
                'quiz-option',
                isSelected ? 'quiz-option--selected' : '',
                feedback?.correct && isCorrectAnswer ? 'quiz-option--correct' : '',
                feedback && !feedback.correct && isSelected
                  ? 'quiz-option--wrong'
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}
              disabled={isSubmittingAnswer || feedback?.correct === true}
              key={option}
              type="button"
              onClick={() => onAnswerQuestion(option)}
            >
              <span className="quiz-option__label">{optionLabel}</span>
              <span>{option}</span>
            </button>
          )
        })}
      </div>

      {isSubmittingAnswer ? (
        <div className="callout callout--neutral">Loading retry coaching...</div>
      ) : null}

      {feedback ? (
        <div
          className={`result-banner result-banner--${feedback.correct ? 'correct' : 'wrong'}`}
        >
          <strong>{feedback.correct ? 'Correct.' : 'Not yet.'}</strong>
          {' '}
          {feedback.explanation}
        </div>
      ) : null}

      {feedback?.retry ? (
        <RetryExplanation response={feedback.retry} source={feedback.source} />
      ) : null}

      <div className="quiz-actions">
        {feedback && !feedback.correct ? (
          <button className="secondary-button" onClick={onRetrySameQuestion}>
            Try this question again
          </button>
        ) : null}

        <button
          className="primary-button"
          disabled={!feedback || (!canAdvance && !feedback.retry)}
          onClick={onAdvanceQuestion}
        >
          {currentQuestionIndex === lesson.quiz.length - 1
            ? 'Finish quiz'
            : 'Next question'}
        </button>
      </div>
    </section>
  )
}
