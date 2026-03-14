import type {
  BridgeStatus,
  GenerationPhase,
  LessonInputKind,
  SeedPayload,
} from '../lib/types'

type SeedInputProps = {
  seed: string
  parsedSeed: SeedPayload | null
  phaseCopy: string
  generationPhase: GenerationPhase
  bridgeStatus: BridgeStatus
  errorMessage: string | null
  groundingHint: string | null
  inputKind: LessonInputKind
  onGenerateLesson: () => void
  onSeedFileSelect: (file: File | null) => void
  onSeedChange: (seed: string) => void
}

export function SeedInput({
  seed,
  parsedSeed,
  phaseCopy,
  generationPhase,
  bridgeStatus,
  errorMessage,
  groundingHint,
  inputKind,
  onGenerateLesson,
  onSeedFileSelect,
  onSeedChange,
}: SeedInputProps) {
  const isBusy =
    generationPhase === 'parsing' || generationPhase === 'generating'

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <span className="section-kicker">1. Seed input</span>
          <h2>Paste a seed or grounded payload and generate the lesson.</h2>
        </div>
        <span className={`bridge-chip bridge-chip--${bridgeStatus}`}>
          {bridgeStatus === 'online'
            ? 'Bridge ready'
            : bridgeStatus === 'offline'
              ? 'Bridge unreachable'
              : 'Checking bridge'}
        </span>
      </div>

      <form
        className="seed-form"
        onSubmit={(event) => {
          event.preventDefault()
          onGenerateLesson()
        }}
      >
        <label className="field-label" htmlFor="seed-input">
          Seed, compiled payload, or signed envelope JSON
        </label>
        <textarea
          id="seed-input"
          className="seed-textarea"
          name="seed"
          rows={3}
          spellCheck={false}
          value={seed}
          onChange={(event) => onSeedChange(event.target.value)}
        />

        <div className="seed-upload">
          <label className="field-label" htmlFor="seed-file">
            Or upload a brief or grounded payload file
          </label>
          <input
            id="seed-file"
            className="seed-file-input"
            accept=".txt,.md,.json,.seedling.json,application/json,text/plain,text/markdown"
            disabled={isBusy}
            type="file"
            onChange={(event) => {
              const [file] = Array.from(event.currentTarget.files ?? [])

              onSeedFileSelect(file ?? null)
              event.currentTarget.value = ''
            }}
          />
          <p className="helper-copy">
            Supports a canonical seed, compiled payload JSON, signed envelope JSON, or simple
            {' '}
            <code>Grade: 5</code>
            {' '}
            style lines.
          </p>
        </div>

        <div className="seed-form__footer">
          <p className="helper-copy">
            Plain seed format:
            {' '}
            <code>G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual</code>
          </p>
          <button className="primary-button" disabled={isBusy} type="submit">
            {isBusy ? 'Generating lesson...' : 'Generate lesson'}
          </button>
        </div>
      </form>

      <div className="callout callout--neutral">
        <strong>Status:</strong> {phaseCopy}
      </div>

      {groundingHint ? (
        <div
          className={`callout ${
            inputKind === 'canonical-seed' ? 'callout--warning' : 'callout--success'
          }`}
        >
          <strong>Grounding:</strong> {groundingHint}
        </div>
      ) : null}

      {errorMessage ? (
        <div className="callout callout--error" role="alert">
          <strong>Generation failed.</strong> {errorMessage}
        </div>
      ) : null}

      {parsedSeed ? (
        <div className="seed-breakdown">
          <span className="section-kicker">Parsed seed</span>
          <div className="seed-tags">
            <span className="tag">Grade {parsedSeed.grade}</span>
            <span className="tag">{parsedSeed.subject}</span>
            <span className="tag">{parsedSeed.topic}</span>
            <span className="tag">{parsedSeed.language}</span>
            <span className="tag">{parsedSeed.context}</span>
            <span className="tag">{parsedSeed.mode}</span>
          </div>
        </div>
      ) : null}
    </section>
  )
}
