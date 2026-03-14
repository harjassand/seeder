import { useEffect, useState } from 'react'
import type { SeedGuidance, SeedPayload } from '@seedling/contracts'
import type {
  CurriculumPackManifest,
  LearnerRecord,
  LearnerSummary,
  SeedAssignment,
} from '@seedling/seed-envelope'
import './App.css'
import {
  assignSeed,
  compileSeed,
  compileSeedFromFile,
  createLearner,
  createPack,
  listAssignments,
  listLearners,
  listPacks,
  listSummaries,
} from './lib/api'

const DEFAULT_CONTENT = [
  'Grade: 5',
  'Subject: math',
  'Topic: fractions',
  'Language: english',
  'Context: pizza',
  'Mode: visual',
].join('\n')

type PackFormState = {
  description: string
  grade: string
  language: string
  packId: string
  status: 'active' | 'draft'
  subject: string
  templateId: string
  version: string
}

function App() {
  const [packs, setPacks] = useState<CurriculumPackManifest[]>([])
  const [learners, setLearners] = useState<LearnerRecord[]>([])
  const [assignments, setAssignments] = useState<SeedAssignment[]>([])
  const [summaries, setSummaries] = useState<LearnerSummary[]>([])
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [latestAssignedAssignment, setLatestAssignedAssignment] =
    useState<SeedAssignment | null>(null)
  const [compiledSeed, setCompiledSeed] = useState<{
    canonicalSeed: string
    extractedTextPreview?: string
    fileTypeLabel?: string
    pack: CurriculumPackManifest | null
    seed: SeedPayload
    guidance: SeedGuidance | null
    warnings: string[]
  } | null>(null)
  const [packForm, setPackForm] = useState<PackFormState>({
    description: 'Default Grade 5 math pack',
    grade: '5',
    language: 'English',
    packId: 'g5-math-en-core',
    status: 'active',
    subject: 'math',
    templateId: 'fractions_v1',
    version: '1.0.0',
  })
  const [learnerForm, setLearnerForm] = useState({
    deviceId: 'device-demo-1',
    grade: '5',
    learnerId: 'learner-demo-1',
    name: 'Demo Learner',
    preferredLanguage: 'English',
  })
  const [compileForm, setCompileForm] = useState({
    channel: 'sync',
    content: DEFAULT_CONTENT,
    filename: 'fractions-brief.txt',
    learnerId: 'learner-demo-1',
    packId: '',
    seed: '',
  })

  useEffect(() => {
    void refreshAll()
  }, [])

  async function refreshAll() {
    const [packsResult, learnersResult, assignmentsResult, summariesResult] =
      await Promise.all([
        listPacks(),
        listLearners(),
        listAssignments(),
        listSummaries(),
      ])

    setPacks(packsResult.packs)
    setLearners(learnersResult.learners)
    setAssignments(assignmentsResult.assignments)
    setSummaries(summariesResult.summaries)
  }

  async function handleCreatePack(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)

    try {
      const result = await createPack(packForm)
      setStatusMessage(`Saved pack ${result.pack.packId}@${result.pack.version}.`)
      await refreshAll()
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Could not save the pack.',
      )
    }
  }

  async function handleCreateLearner(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)

    try {
      const result = await createLearner(learnerForm)
      setStatusMessage(`Saved learner ${result.learner.name}.`)
      await refreshAll()
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Could not save the learner.',
      )
    }
  }

  async function handleCompileSeed(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)

    try {
      const result = await compileSeed({
        ...(compileForm.seed.trim()
          ? { seed: compileForm.seed.trim() }
          : { content: compileForm.content, filename: compileForm.filename }),
        ...(compileForm.packId ? { packId: compileForm.packId } : {}),
      })

      setCompiledSeed(result)
      setStatusMessage('Compiled a reviewable lesson seed.')
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Could not compile the seed.',
      )
    }
  }

  async function handleAssignSeed() {
    setErrorMessage(null)

    try {
      const result = await assignSeed({
        learnerId: compileForm.learnerId,
        ...(compileForm.seed.trim()
          ? { seed: compileForm.seed.trim() }
          : { content: compileForm.content, filename: compileForm.filename }),
        ...(compileForm.packId ? { packId: compileForm.packId } : {}),
        guidance: compiledSeed?.guidance ?? null,
        channel: compileForm.channel,
      })

      setCompiledSeed((current) =>
        current
          ? {
              ...current,
              canonicalSeed: result.canonicalSeed,
            }
          : current,
      )
      setLatestAssignedAssignment(result.assignment)
      setStatusMessage(
        `Assigned envelope ${result.assignment.envelope.envelope.seedId} to ${result.assignment.deviceId}.`,
      )
      await refreshAll()
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Could not assign the seed.',
      )
    }
  }

  async function handleFileSelect(file: File | null) {
    if (!file) {
      return
    }

    setErrorMessage(null)

    try {
      const result = await compileSeedFromFile(file, compileForm.packId)

      setCompiledSeed(result)
      setCompileForm((current) => ({
        ...current,
        content: result.extractedTextPreview ?? current.content,
        filename: file.name,
        seed: result.canonicalSeed,
      }))
      setStatusMessage(
        `Compiled ${result.fileTypeLabel ?? 'uploaded file'} into a reviewable seed.`,
      )
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Could not compile the uploaded file.',
      )
    }
  }

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value)
      setStatusMessage(`Copied ${label}.`)
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : `Could not copy ${label}.`,
      )
    }
  }

  const compiledPayloadText = compiledSeed
    ? JSON.stringify(
        {
          canonicalSeed: compiledSeed.canonicalSeed,
          seed: compiledSeed.seed,
          guidance: compiledSeed.guidance,
          pack: compiledSeed.pack,
          warnings: compiledSeed.warnings,
        },
        null,
        2,
      )
    : ''
  const latestAssignmentText = latestAssignedAssignment
    ? JSON.stringify(latestAssignedAssignment, null, 2)
    : ''

  return (
    <div className="dashboard-shell">
      <header className="hero">
        <div>
          <p className="eyebrow">Seedling Product Control Plane</p>
          <h1>Teacher/admin tools for compiling, signing, and dispatching seeds.</h1>
          <p className="hero-copy">
            Upload a lesson brief, compile a canonical seed, attach a pack
            version, sign the envelope, and sync it to a learner device.
          </p>
        </div>
        <button className="refresh-button" type="button" onClick={() => void refreshAll()}>
          Refresh data
        </button>
      </header>

      {statusMessage ? <div className="callout success">{statusMessage}</div> : null}
      {errorMessage ? <div className="callout error">{errorMessage}</div> : null}

      <main className="dashboard-grid">
        <section className="panel">
          <span className="section-kicker">Pack Registry</span>
          <h2>Pack and version management</h2>
          <form className="form-grid" onSubmit={handleCreatePack}>
            <input
              value={packForm.packId}
              onChange={(event) =>
                setPackForm((current) => ({ ...current, packId: event.target.value }))
              }
              placeholder="packId"
            />
            <input
              value={packForm.version}
              onChange={(event) =>
                setPackForm((current) => ({ ...current, version: event.target.value }))
              }
              placeholder="version"
            />
            <input
              value={packForm.grade}
              onChange={(event) =>
                setPackForm((current) => ({ ...current, grade: event.target.value }))
              }
              placeholder="grade"
            />
            <input
              value={packForm.subject}
              onChange={(event) =>
                setPackForm((current) => ({ ...current, subject: event.target.value }))
              }
              placeholder="subject"
            />
            <input
              value={packForm.language}
              onChange={(event) =>
                setPackForm((current) => ({ ...current, language: event.target.value }))
              }
              placeholder="language"
            />
            <input
              value={packForm.templateId}
              onChange={(event) =>
                setPackForm((current) => ({ ...current, templateId: event.target.value }))
              }
              placeholder="templateId"
            />
            <input
              value={packForm.description}
              onChange={(event) =>
                setPackForm((current) => ({ ...current, description: event.target.value }))
              }
              placeholder="description"
            />
            <select
              value={packForm.status}
              onChange={(event) =>
                setPackForm((current) => ({
                  ...current,
                  status:
                    event.target.value === 'draft' ? 'draft' : 'active',
                }))
              }
            >
              <option value="active">active</option>
              <option value="draft">draft</option>
            </select>
            <button className="primary-button" type="submit">
              Save pack
            </button>
          </form>
          <ul className="data-list">
            {packs.map((pack) => (
              <li key={`${pack.packId}-${pack.version}`}>
                <strong>{pack.packId}</strong> {pack.version} / Grade {pack.grade} /{' '}
                {pack.language} / {pack.subject}
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <span className="section-kicker">Learners</span>
          <h2>Device roster</h2>
          <form className="form-grid" onSubmit={handleCreateLearner}>
            <input
              value={learnerForm.learnerId}
              onChange={(event) =>
                setLearnerForm((current) => ({
                  ...current,
                  learnerId: event.target.value,
                }))
              }
              placeholder="learnerId"
            />
            <input
              value={learnerForm.deviceId}
              onChange={(event) =>
                setLearnerForm((current) => ({
                  ...current,
                  deviceId: event.target.value,
                }))
              }
              placeholder="deviceId"
            />
            <input
              value={learnerForm.name}
              onChange={(event) =>
                setLearnerForm((current) => ({ ...current, name: event.target.value }))
              }
              placeholder="name"
            />
            <input
              value={learnerForm.grade}
              onChange={(event) =>
                setLearnerForm((current) => ({ ...current, grade: event.target.value }))
              }
              placeholder="grade"
            />
            <input
              value={learnerForm.preferredLanguage}
              onChange={(event) =>
                setLearnerForm((current) => ({
                  ...current,
                  preferredLanguage: event.target.value,
                }))
              }
              placeholder="preferred language"
            />
            <button className="primary-button" type="submit">
              Save learner
            </button>
          </form>
          <ul className="data-list">
            {learners.map((learner) => (
              <li key={learner.learnerId}>
                <strong>{learner.name}</strong> / {learner.learnerId} / device{' '}
                {learner.deviceId}
              </li>
            ))}
          </ul>
        </section>

        <section className="panel panel--wide">
          <span className="section-kicker">Compiler</span>
          <h2>File-to-seed compiler and signed dispatch</h2>
          <form className="compiler-form" onSubmit={handleCompileSeed}>
            <label className="field">
              <span>Optional canonical seed</span>
              <input
                value={compileForm.seed}
                onChange={(event) =>
                  setCompileForm((current) => ({ ...current, seed: event.target.value }))
                }
                placeholder="G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual"
              />
            </label>
            <label className="field">
              <span>Lesson brief file</span>
              <input
                type="file"
                accept=".txt,.md,.json,.pdf,.doc,.docx,application/json,text/plain,text/markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
                onChange={(event) => {
                  const [file] = Array.from(event.currentTarget.files ?? [])
                  void handleFileSelect(file ?? null)
                }}
              />
            </label>
            <label className="field field--full">
              <span>Lesson brief content</span>
              <textarea
                rows={9}
                value={compileForm.content}
                onChange={(event) =>
                  setCompileForm((current) => ({ ...current, content: event.target.value }))
                }
              />
            </label>
            <label className="field">
              <span>Filename</span>
              <input
                value={compileForm.filename}
                onChange={(event) =>
                  setCompileForm((current) => ({
                    ...current,
                    filename: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Learner</span>
              <select
                value={compileForm.learnerId}
                onChange={(event) =>
                  setCompileForm((current) => ({
                    ...current,
                    learnerId: event.target.value,
                  }))
                }
              >
                {learners.map((learner) => (
                  <option key={learner.learnerId} value={learner.learnerId}>
                    {learner.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Pack</span>
              <select
                value={compileForm.packId}
                onChange={(event) =>
                  setCompileForm((current) => ({
                    ...current,
                    packId: event.target.value,
                  }))
                }
              >
                <option value="">Auto-select compatible pack</option>
                {packs.map((pack) => (
                  <option key={`${pack.packId}-${pack.version}`} value={pack.packId}>
                    {pack.packId}@{pack.version}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Delivery channel</span>
              <select
                value={compileForm.channel}
                onChange={(event) =>
                  setCompileForm((current) => ({
                    ...current,
                    channel: event.target.value,
                  }))
                }
              >
                <option value="sync">sync</option>
                <option value="sms">sms</option>
                <option value="qr">qr</option>
                <option value="bluetooth">bluetooth</option>
                <option value="dashboard">dashboard</option>
              </select>
            </label>
            <div className="button-row field--full">
              <button className="primary-button" type="submit">
                Compile seed
              </button>
              <button className="secondary-button" type="button" onClick={() => void handleAssignSeed()}>
                Sign and assign to learner
              </button>
            </div>
          </form>
          {compiledSeed ? (
            <div className="compiled-preview">
              <p className="preview-seed">
                <strong>Canonical seed:</strong> {compiledSeed.canonicalSeed}
              </p>
              {compiledSeed.fileTypeLabel ? (
                <p>
                  <strong>Source:</strong> {compiledSeed.fileTypeLabel}
                </p>
              ) : null}
              <p>
                <strong>Pack:</strong>{' '}
                {compiledSeed.pack
                  ? `${compiledSeed.pack.packId}@${compiledSeed.pack.version}`
                  : 'No compatible pack selected yet'}
              </p>
              {compiledSeed.guidance ? (
                <div className="compiled-preview__excerpt">
                  <strong>Grounding packet:</strong>
                  <p>
                    <strong>{compiledSeed.guidance.focus_heading}</strong>
                  </p>
                  <p>{compiledSeed.guidance.focus_summary}</p>
                  <ul className="data-list">
                    {compiledSeed.guidance.learning_goals.map((goal) => (
                      <li key={goal}>{goal}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {compiledSeed.extractedTextPreview ? (
                <div className="compiled-preview__excerpt">
                  <strong>Extracted preview:</strong>
                  <pre>{compiledSeed.extractedTextPreview}</pre>
                </div>
              ) : null}
              <div className="compiled-preview__excerpt">
                <strong>Grounded payload for the student app:</strong>
                <textarea
                  className="payload-textarea"
                  readOnly
                  rows={10}
                  value={compiledPayloadText}
                />
                <div className="button-row">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => void copyText(compiledPayloadText, 'grounded payload')}
                  >
                    Copy grounded payload
                  </button>
                </div>
              </div>
              {compiledSeed.warnings.length > 0 ? (
                <ul className="data-list">
                  {compiledSeed.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No compiler warnings.</p>
              )}
            </div>
          ) : null}
        </section>

        <section className="panel">
          <span className="section-kicker">Assignments</span>
          <h2>Signed seed inbox</h2>
          <ul className="data-list">
            {assignments.map((assignment) => (
              <li key={assignment.assignmentId}>
                <strong>{assignment.assignmentId}</strong> / {assignment.deviceId}
                <br />
                {assignment.envelope.envelope.seed.raw}
                <div className="button-row compact-button-row">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() =>
                      void copyText(
                        JSON.stringify(assignment, null, 2),
                        `assignment ${assignment.assignmentId}`,
                      )
                    }
                  >
                    Copy assignment JSON
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {latestAssignedAssignment ? (
            <div className="compiled-preview__excerpt">
              <strong>Latest signed assignment payload:</strong>
              <textarea
                className="payload-textarea"
                readOnly
                rows={10}
                value={latestAssignmentText}
              />
            </div>
          ) : null}
        </section>

        <section className="panel">
          <span className="section-kicker">Learner Sync</span>
          <h2>Synced learner summaries</h2>
          <ul className="data-list">
            {summaries.map((summary) => (
              <li key={summary.summaryId}>
                <strong>{summary.lessonId}</strong> / {summary.correctCount}/
                {summary.questionCount} correct / {summary.deviceId}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  )
}

export default App
