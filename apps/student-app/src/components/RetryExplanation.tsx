import type { ApiSource, RetryResponse } from '../lib/types'

type RetryExplanationProps = {
  response: RetryResponse
  source: ApiSource
}

export function RetryExplanation({
  response,
  source,
}: RetryExplanationProps) {
  return (
    <div className="retry-panel">
      <div className="retry-panel__header">
        <span className="section-kicker">5. Retry explanation</span>
        <span className={`source-badge source-badge--${source}`}>
          {source === 'bridge' ? 'Bridge coaching' : 'Fixture coaching'}
        </span>
      </div>
      <p className="retry-panel__body">{response.retry_explanation}</p>
      <p className="retry-panel__tip">
        <strong>Coaching tip:</strong> {response.coaching_tip}
      </p>
    </div>
  )
}
