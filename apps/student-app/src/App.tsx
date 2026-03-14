import { startTransition, useEffect, useMemo, useState } from 'react'
import './App.css'
import { verifySignedSeedEnvelope, isPackCompatible } from '@seedling/seed-envelope'
import { DeviceSyncPanel } from './components/DeviceSyncPanel'
import { HistoryList } from './components/HistoryList'
import { LessonCard } from './components/LessonCard'
import { LessonFocusMode } from './components/LessonFocusMode'
import { QuizPanel } from './components/QuizPanel'
import { SeedInput } from './components/SeedInput'
import { VocabularyCards } from './components/VocabularyCards'
import {
  checkHealth,
  generateLesson,
  parseSeed,
  retryExplanation,
} from './lib/api'
import {
  getBridgeStatusCopy,
  getGenerationPhaseCopy,
  getLessonSource,
  getNextQuestionIndex,
  getResolvedQuestionIds,
} from './lib/lesson-state'
import {
  loadLessonRecords,
  loadLessonSnapshots,
  loadQuizAttempts,
  saveLessonSnapshot,
  saveQuizAttempt,
} from './lib/history'
import { pushLearnerSummaries, syncDevice } from './lib/control-plane'
import {
  loadDeviceSettings as readDeviceSettings,
  loadSummaryQueue as readSummaryQueue,
  loadSyncedAssignments as readSyncedAssignments,
  loadSyncedLearner as readSyncedLearner,
  loadSyncedPacks as readSyncedPacks,
  markSummariesSynced as persistMarkedSummariesSynced,
  saveDeviceSettings as persistDeviceSettings,
  saveSyncedAssignments as persistSyncedAssignments,
  saveSyncedLearner as persistSyncedLearner,
  saveSyncedPacks as persistSyncedPacks,
  upsertLearnerSummary as persistLearnerSummary,
} from './lib/device-sync-store'
import { deriveLessonInputFromContent } from './lib/seed-file'
import type {
  ApiSource,
  BridgeStatus,
  CurriculumPackManifest,
  DeviceSyncStatus,
  GenerationPhase,
  Lesson,
  LessonInputKind,
  LearnerRecord,
  LearnerSummary,
  PreparedLessonInput,
  QuizAttemptRecord,
  QuizFeedback,
  SeedAssignment,
  SeedGuidance,
  SeedPayload,
  StoredLessonRecord,
  StoredLessonSnapshot,
} from './lib/types'

const DEFAULT_SEED = 'G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual'

function App() {
  const [seedInput, setSeedInput] = useState(DEFAULT_SEED)
  const [parsedSeed, setParsedSeed] = useState<SeedPayload | null>(null)
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [lessonRecords, setLessonRecords] = useState<StoredLessonRecord[]>([])
  const [lessonSnapshots, setLessonSnapshots] = useState<StoredLessonSnapshot[]>(
    [],
  )
  const [quizAttempts, setQuizAttempts] = useState<QuizAttemptRecord[]>([])
  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatus>('checking')
  const [generationPhase, setGenerationPhase] =
    useState<GenerationPhase>('idle')
  const [activeSource, setActiveSource] = useState<ApiSource | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [resolvedQuestionIds, setResolvedQuestionIds] = useState<string[]>([])
  const [quizFeedback, setQuizFeedback] = useState<QuizFeedback | null>(null)
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false)
  const [deviceId, setDeviceId] = useState('device-demo-1')
  const [syncedLearner, setSyncedLearner] = useState<LearnerRecord | null>(null)
  const [syncedPacks, setSyncedPacks] = useState<CurriculumPackManifest[]>([])
  const [syncedAssignments, setSyncedAssignments] = useState<SeedAssignment[]>([])
  const [summaryQueue, setSummaryQueue] = useState<LearnerSummary[]>([])
  const [activeAssignment, setActiveAssignment] = useState<SeedAssignment | null>(null)
  const [attachedGuidance, setAttachedGuidance] = useState<SeedGuidance | null>(null)
  const [attachedInputKind, setAttachedInputKind] =
    useState<LessonInputKind>('canonical-seed')
  const [groundingHint, setGroundingHint] = useState<string | null>(null)
  const [syncStatus, setSyncStatus] = useState<DeviceSyncStatus>('idle')
  const [syncErrorMessage, setSyncErrorMessage] = useState<string | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [isFocusModeOpen, setIsFocusModeOpen] = useState(false)

  useEffect(() => {
    const snapshots = loadLessonSnapshots()
    const records = loadLessonRecords()
    const attempts = loadQuizAttempts()

    setLessonSnapshots(snapshots)
    setLessonRecords(records)
    setQuizAttempts(attempts)
    const settings = readDeviceSettings()
    setDeviceId(settings.deviceId)
    setLastSyncedAt(settings.lastSyncedAt)
    setSyncedLearner(readSyncedLearner())
    setSyncedPacks(readSyncedPacks())
    setSyncedAssignments(readSyncedAssignments())
    setSummaryQueue(readSummaryQueue())

    if (snapshots.length === 0) {
      return
    }

    const latestSnapshot = snapshots[0]
    const resolvedFromHistory = getResolvedQuestionIds(
      latestSnapshot.lesson.lesson_id,
      attempts,
    )

    setLesson(latestSnapshot.lesson)
    setParsedSeed(latestSnapshot.lesson.seed)
    setSeedInput(latestSnapshot.record.seed)
    setAttachedGuidance(latestSnapshot.lesson.source_guidance ?? null)
    setAttachedInputKind(
      latestSnapshot.lesson.source_guidance ? 'compiled-payload' : 'canonical-seed',
    )
    setResolvedQuestionIds(resolvedFromHistory)
    setCurrentQuestionIndex(
      getNextQuestionIndex(latestSnapshot.lesson, resolvedFromHistory),
    )
    setActiveSource(getLessonSource(latestSnapshot.lesson))
    setGroundingHint(
      latestSnapshot.lesson.source_guidance
        ? 'Stored lesson includes a syllabus grounding packet.'
        : 'Stored lesson was generated from a canonical seed without a grounding packet.',
    )
  }, [])

  useEffect(() => {
    let cancelled = false

    void (async () => {
      const isOnline = await checkHealth()

      if (!cancelled) {
        setBridgeStatus(isOnline ? 'online' : 'offline')
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  const phaseCopy = getGenerationPhaseCopy(generationPhase)
  const bridgeCopy = getBridgeStatusCopy(bridgeStatus)
  const activeLessonAttempts = useMemo(
    () =>
      lesson
        ? quizAttempts.filter((attempt) => attempt.lessonId === lesson.lesson_id)
        : [],
    [lesson, quizAttempts],
  )
  const unsyncedSummaryCount = summaryQueue.filter((summary) => !summary.syncedAt).length

  async function handleGenerateLesson({
    assignment = null,
    guidanceOverride,
    preparedInputOverride,
    seedOverride,
  }: {
    assignment?: SeedAssignment | null
    guidanceOverride?: SeedAssignment['envelope']['envelope']['guidance'] | null
    preparedInputOverride?: PreparedLessonInput
    seedOverride?: string
  } = {}) {
    const nextSeed = seedOverride ?? seedInput

    setErrorMessage(null)
    setGenerationPhase('parsing')
    setQuizFeedback(null)

    try {
      const preparedInput =
        preparedInputOverride ??
        (assignment
          ? {
              seed: assignment.envelope.envelope.seed.raw,
              guidance:
                guidanceOverride ?? assignment.envelope.envelope.guidance ?? null,
              kind: 'assignment',
              assignment,
            }
          : deriveLessonInputFromContent(nextSeed))
      const matchedAssignment =
        preparedInput.assignment ??
        findMatchingAssignment(syncedAssignments, preparedInput.seed)
      const resolvedGuidance =
        guidanceOverride ??
        preparedInput.guidance ??
        attachedGuidance ??
        matchedAssignment?.envelope.envelope.guidance ??
        null
      const resolvedAssignment = assignment ?? preparedInput.assignment ?? matchedAssignment
      const parsedResult = await parseSeed(preparedInput.seed)
      setParsedSeed(parsedResult.seed)

      setGenerationPhase('generating')
      const lessonResult = await generateLesson({
        seed: preparedInput.seed,
        guidance: resolvedGuidance,
      })
      const lessonSource = lessonResult.source
      const updatedHistory = saveLessonSnapshot(lessonResult.lesson)
      const resolvedFromHistory = getResolvedQuestionIds(
        lessonResult.lesson.lesson_id,
        quizAttempts,
      )

      startTransition(() => {
        setLesson(lessonResult.lesson)
        setLessonRecords(updatedHistory.records)
        setLessonSnapshots(updatedHistory.snapshots)
        setSeedInput(lessonResult.lesson.seed.raw)
        setParsedSeed(lessonResult.lesson.seed)
        setAttachedGuidance(resolvedGuidance)
        setAttachedInputKind(preparedInput.kind)
        setGroundingHint(
          buildGroundingHint({
            guidance: resolvedGuidance,
            kind: preparedInput.kind,
            matchedAssignment: resolvedAssignment,
          }),
        )
        setResolvedQuestionIds(resolvedFromHistory)
        setCurrentQuestionIndex(
          getNextQuestionIndex(lessonResult.lesson, resolvedFromHistory),
        )
        setActiveAssignment(resolvedAssignment)
        setActiveSource(lessonSource)
        setBridgeStatus(
          lessonSource === 'bridge' ? 'online' : bridgeStatus === 'checking'
            ? 'offline'
            : bridgeStatus,
        )
        setGenerationPhase('ready')
      })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Could not generate a lesson.'

      setGenerationPhase('error')
      setErrorMessage(message)
    }
  }

  async function handleSeedFileSelect(file: File | null) {
    if (!file) {
      return
    }

    setErrorMessage(null)

    try {
      const fileContent = await file.text()
      const preparedInput = deriveLessonInputFromContent(fileContent)

      setSeedInput(preparedInput.seed)
      setAttachedGuidance(preparedInput.guidance)
      setAttachedInputKind(preparedInput.kind)
      setGroundingHint(
        buildGroundingHint({
          guidance: preparedInput.guidance,
          kind: preparedInput.kind,
          matchedAssignment: preparedInput.assignment,
        }),
      )
      await handleGenerateLesson({
        assignment: preparedInput.assignment,
        guidanceOverride: preparedInput.guidance,
        preparedInputOverride: preparedInput,
        seedOverride: preparedInput.seed,
      })
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not derive a grounded lesson input from the uploaded file.'

      setGenerationPhase('error')
      setErrorMessage(message)
    }
  }

  async function handleAnswerQuestion(selectedAnswer: string) {
    if (!lesson || currentQuestionIndex >= lesson.quiz.length || isSubmittingAnswer) {
      return
    }

    const question = lesson.quiz[currentQuestionIndex]
    const correct = question.answer === selectedAnswer
    const attemptRecord: QuizAttemptRecord = {
      lessonId: lesson.lesson_id,
      questionId: question.id,
      selectedAnswer,
      correct,
      answeredAt: new Date().toISOString(),
    }

    const updatedAttempts = saveQuizAttempt(attemptRecord)
    setQuizAttempts(updatedAttempts)
    queueLearnerSummary(updatedAttempts)

    if (correct) {
      setResolvedQuestionIds((current) =>
        current.includes(question.id) ? current : [...current, question.id],
      )
      setQuizFeedback({
        questionId: question.id,
        selectedAnswer,
        correct: true,
        explanation: question.explanation,
        source: activeSource ?? 'bridge',
      })
      return
    }

    setIsSubmittingAnswer(true)

    try {
      const retryResult = await retryExplanation(
        {
          lessonId: lesson.lesson_id,
          questionId: question.id,
          selectedAnswer,
        },
        lesson,
      )

      setQuizFeedback({
        questionId: question.id,
        selectedAnswer,
        correct: false,
        explanation: question.explanation,
        retry: retryResult.response,
        source: retryResult.source,
      })
      if (retryResult.source === 'bridge') {
        setBridgeStatus('online')
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Retry help could not load.'

      setErrorMessage(message)
    } finally {
      setIsSubmittingAnswer(false)
    }
  }

  async function handleSyncDevice() {
    if (!deviceId.trim()) {
      setSyncErrorMessage('Enter a device ID before syncing.')
      setSyncStatus('error')
      return
    }

    setSyncStatus('syncing')
    setSyncErrorMessage(null)

    try {
      const syncResponse = await syncDevice(deviceId.trim())
      const verifiedAssignments = syncResponse.assignments.filter((assignment) =>
        verifySignedSeedEnvelope(assignment.envelope, syncResponse.publicKeys),
      )

      persistSyncedLearner(syncResponse.learner)
      persistSyncedPacks(syncResponse.packs)
      persistSyncedAssignments(verifiedAssignments)
      persistDeviceSettings({
        deviceId: deviceId.trim(),
        lastSyncedAt: new Date().toISOString(),
      })

      setSyncedLearner(syncResponse.learner)
      setSyncedPacks(syncResponse.packs)
      setSyncedAssignments(verifiedAssignments)
      setLastSyncedAt(new Date().toISOString())

      const pendingSummaries = summaryQueue.filter((summary) => !summary.syncedAt)

      if (pendingSummaries.length > 0) {
        await pushLearnerSummaries(deviceId.trim(), pendingSummaries)
        const summaryIds = pendingSummaries.map((summary) => summary.summaryId)
        const nextSummaries = persistMarkedSummariesSynced(summaryIds)
        setSummaryQueue(nextSummaries)
      }

      setSyncStatus('ready')
    } catch (error) {
      setSyncStatus('error')
      setSyncErrorMessage(
        error instanceof Error ? error.message : 'Device sync failed.',
      )
    }
  }

  async function handleOpenAssignment(assignment: SeedAssignment) {
    if (!isPackCompatible(assignment.envelope, syncedPacks)) {
      setErrorMessage(
        `Pack ${assignment.envelope.envelope.pack.packId}@${assignment.envelope.envelope.pack.version} is not synced on this device.`,
      )
      return
    }

    await handleGenerateLesson({
      assignment,
      guidanceOverride: assignment.envelope.envelope.guidance ?? null,
      preparedInputOverride: {
        seed: assignment.envelope.envelope.seed.raw,
        guidance: assignment.envelope.envelope.guidance ?? null,
        kind: 'assignment',
        assignment,
      },
      seedOverride: assignment.envelope.envelope.seed.raw,
    })
  }

  function handleAdvanceQuestion() {
    if (!lesson) {
      return
    }

    setQuizFeedback(null)
    setCurrentQuestionIndex((current) =>
      current >= lesson.quiz.length ? current : current + 1,
    )
  }

  function handleRetrySameQuestion() {
    setQuizFeedback(null)
  }

  function handleRestartQuiz() {
    setQuizFeedback(null)
    setCurrentQuestionIndex(0)
    setResolvedQuestionIds([])
  }

  function handleSelectLesson(snapshot: StoredLessonSnapshot) {
    const resolvedFromHistory = getResolvedQuestionIds(
      snapshot.lesson.lesson_id,
      quizAttempts,
    )

    setLesson(snapshot.lesson)
    setParsedSeed(snapshot.lesson.seed)
    setSeedInput(snapshot.record.seed)
    setAttachedGuidance(snapshot.lesson.source_guidance ?? null)
    setAttachedInputKind(
      snapshot.lesson.source_guidance ? 'compiled-payload' : 'canonical-seed',
    )
    setQuizFeedback(null)
    setResolvedQuestionIds(resolvedFromHistory)
    setCurrentQuestionIndex(
      getNextQuestionIndex(snapshot.lesson, resolvedFromHistory),
    )
    setGenerationPhase('ready')
    setActiveSource(getLessonSource(snapshot.lesson))
    setActiveAssignment(null)
    setErrorMessage(null)
    setGroundingHint(
      snapshot.lesson.source_guidance
        ? 'Stored lesson includes a syllabus grounding packet.'
        : 'Stored lesson was generated from a canonical seed without a grounding packet.',
    )
  }

  function handleSeedChange(nextSeed: string) {
    setSeedInput(nextSeed)
    setAttachedGuidance(null)
    setAttachedInputKind('canonical-seed')
    setActiveAssignment(null)
    setGroundingHint(null)
    if (errorMessage) {
      setErrorMessage(null)
    }
  }

  function queueLearnerSummary(updatedAttempts: QuizAttemptRecord[]) {
    if (!lesson || !deviceId.trim()) {
      return
    }

    const lessonAttempts = updatedAttempts.filter(
      (attempt) => attempt.lessonId === lesson.lesson_id,
    )
    const answeredQuestionIds = new Set(
      lessonAttempts.map((attempt) => attempt.questionId),
    )
    const correctQuestionIds = new Set(
      lessonAttempts
        .filter((attempt) => attempt.correct)
        .map((attempt) => attempt.questionId),
    )
    const summary: LearnerSummary = {
      summaryId:
        activeAssignment?.assignmentId ??
        `${deviceId.trim()}-${lesson.lesson_id}`,
      learnerId: activeAssignment?.learnerId ?? syncedLearner?.learnerId ?? 'local-only',
      deviceId: deviceId.trim(),
      lessonId: lesson.lesson_id,
      envelopeId: activeAssignment?.envelope.envelope.envelopeId,
      assignmentId: activeAssignment?.assignmentId,
      generatedAt: lesson.metadata.generated_at,
      answeredCount: answeredQuestionIds.size,
      correctCount: correctQuestionIds.size,
      questionCount: lesson.quiz.length,
      completedAt:
        correctQuestionIds.size >= lesson.quiz.length
          ? new Date().toISOString()
          : undefined,
      syncedAt: undefined,
    }
    const nextSummaries = persistLearnerSummary(summary)

    setSummaryQueue(nextSummaries)
  }

  return (
    <div className="app-shell">
      <header className="hero-panel">
        <div className="hero-copy">
          <p className="eyebrow">Seedling Device App</p>
          <h1>Receive signed seeds, then grow lessons locally on-device.</h1>
          <p className="hero-text">
            Sync the learner inbox from the control-plane, verify the seed
            envelope, call the local bridge, and move through the lesson,
            vocabulary, quiz, remediation, and local history in one offline-first
            flow.
          </p>
        </div>

        <div className="hero-metrics">
          <span className={`status-pill status-pill--${bridgeStatus}`}>
            Bridge: {bridgeCopy}
          </span>
          <span className={`status-pill status-pill--${generationPhase}`}>
            {phaseCopy.label}
          </span>
          <span
            className={`status-pill status-pill--source-${activeSource ?? 'pending'}`}
          >
            {activeSource === 'fixture'
              ? 'Fixture fallback active'
              : activeSource === 'bridge'
                ? 'Live bridge responses'
                : 'Waiting for first lesson'}
          </span>
        </div>

        <div className="seed-banner">
          <span className="seed-banner__label">Current demo seed</span>
          <code>{lesson?.seed.raw ?? seedInput}</code>
        </div>
      </header>

      <main className="app-layout">
        <section className="main-column">
          <SeedInput
            seed={seedInput}
            parsedSeed={parsedSeed}
            phaseCopy={phaseCopy.detail}
            generationPhase={generationPhase}
            bridgeStatus={bridgeStatus}
            errorMessage={errorMessage}
            groundingHint={groundingHint}
            inputKind={attachedInputKind}
            onGenerateLesson={() => {
              void handleGenerateLesson()
            }}
            onSeedFileSelect={handleSeedFileSelect}
            onSeedChange={handleSeedChange}
          />

          {lesson ? (
            <>
              <LessonCard
                lesson={lesson}
                source={activeSource}
                onOpenFocusMode={() => setIsFocusModeOpen(true)}
              />
              <VocabularyCards vocabulary={lesson.vocabulary} />
              <QuizPanel
                activeAttempts={activeLessonAttempts}
                currentQuestionIndex={currentQuestionIndex}
                feedback={quizFeedback}
                isSubmittingAnswer={isSubmittingAnswer}
                lesson={lesson}
                resolvedQuestionIds={resolvedQuestionIds}
                onAdvanceQuestion={handleAdvanceQuestion}
                onAnswerQuestion={handleAnswerQuestion}
                onRestartQuiz={handleRestartQuiz}
                onRetrySameQuestion={handleRetrySameQuestion}
              />
            </>
          ) : (
            <section className="panel empty-panel">
              <span className="section-kicker">Lesson preview</span>
              <h2>Generate a lesson to unlock the handout view.</h2>
              <p>
                The first successful run saves a local history record and keeps
                the lesson available after a refresh.
              </p>
            </section>
          )}
        </section>

        <aside className="history-column">
          <DeviceSyncPanel
            activeAssignmentId={activeAssignment?.assignmentId ?? null}
            assignments={syncedAssignments}
            deviceId={deviceId}
            lastSyncedAt={lastSyncedAt}
            learner={syncedLearner}
            packs={syncedPacks}
            syncErrorMessage={syncErrorMessage}
            syncStatus={syncStatus}
            unsyncedSummaryCount={unsyncedSummaryCount}
            onDeviceIdChange={setDeviceId}
            onOpenAssignment={(assignment) => {
              void handleOpenAssignment(assignment)
            }}
            onSync={() => {
              void handleSyncDevice()
            }}
          />
          <HistoryList
            activeLessonId={lesson?.lesson_id ?? null}
            attempts={quizAttempts}
            records={lessonRecords}
            snapshots={lessonSnapshots}
            onSelectLesson={handleSelectLesson}
          />
        </aside>
      </main>

      {lesson ? (
        <LessonFocusMode
          lesson={lesson}
          open={isFocusModeOpen}
          onClose={() => setIsFocusModeOpen(false)}
        />
      ) : null}
    </div>
  )
}

export default App

function findMatchingAssignment(assignments: SeedAssignment[], seed: string) {
  return (
    assignments.find((assignment) => assignment.envelope.envelope.seed.raw === seed) ??
    null
  )
}

function buildGroundingHint({
  guidance,
  kind,
  matchedAssignment,
}: {
  guidance: SeedGuidance | null
  kind: LessonInputKind
  matchedAssignment: SeedAssignment | null
}) {
  if (kind === 'assignment' || matchedAssignment) {
    return 'Syllabus grounding loaded from a signed assignment on this device.'
  }

  if (kind === 'signed-envelope') {
    return 'Syllabus grounding loaded from a signed envelope payload.'
  }

  if (kind === 'compiled-payload' && guidance) {
    return 'Syllabus grounding loaded from a compiled payload. The lesson will stay tied to the uploaded brief.'
  }

  return 'Canonical seed only. For syllabus-accurate lessons, sync or paste a grounded payload instead of a bare seed.'
}
