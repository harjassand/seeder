export type Lesson =
  import('../../../../packages/contracts/src/types.ts').Lesson
export type RetryRequest =
  import('../../../../packages/contracts/src/types.ts').RetryRequest
export type RetryResponse =
  import('../../../../packages/contracts/src/types.ts').RetryResponse
export type SeedPayload =
  import('../../../../packages/contracts/src/types.ts').SeedPayload
export type SeedGuidance =
  import('../../../../packages/contracts/src/types.ts').SeedGuidance
export type QuizAttemptRecord =
  import('../../../../packages/storage/src/types.ts').QuizAttemptRecord
export type StoredLessonRecord =
  import('../../../../packages/storage/src/types.ts').StoredLessonRecord
export type CurriculumPackManifest =
  import('@seedling/seed-envelope').CurriculumPackManifest
export type DeviceSyncResponse =
  import('@seedling/seed-envelope').DeviceSyncResponse
export type IssuerPublicKey =
  import('@seedling/seed-envelope').IssuerPublicKey
export type LearnerRecord =
  import('@seedling/seed-envelope').LearnerRecord
export type LearnerSummary =
  import('@seedling/seed-envelope').LearnerSummary
export type SeedAssignment =
  import('@seedling/seed-envelope').SeedAssignment

export type LessonInputKind =
  | 'canonical-seed'
  | 'compiled-payload'
  | 'signed-envelope'
  | 'assignment'

export type StoredLessonSnapshot = {
  record: StoredLessonRecord
  lesson: Lesson
}

export type ApiSource = 'bridge' | 'fixture'

export type BridgeStatus = 'checking' | 'online' | 'offline'

export type GenerationPhase =
  | 'idle'
  | 'parsing'
  | 'generating'
  | 'ready'
  | 'error'

export type DeviceSyncStatus = 'idle' | 'syncing' | 'ready' | 'error'

export type QuizFeedback = {
  questionId: string
  selectedAnswer: string
  correct: boolean
  explanation: string
  retry?: RetryResponse
  source: ApiSource
}

export type PreparedLessonInput = {
  seed: string
  guidance: SeedGuidance | null
  kind: LessonInputKind
  assignment: SeedAssignment | null
}
