import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import type {
  CurriculumPackManifest,
  LearnerRecord,
  LearnerSummary,
  SeedAssignment,
  SigningKeyPair,
} from '@seedling/seed-envelope'
import { createSigningKeyPair } from '@seedling/seed-envelope'

type ControlPlaneState = {
  assignments: SeedAssignment[]
  keys: SigningKeyPair[]
  learners: LearnerRecord[]
  packs: CurriculumPackManifest[]
  summaries: LearnerSummary[]
}

const DEFAULT_DATA_PATH = resolve(process.cwd(), 'data/control-plane.json')

const DEFAULT_PACK: CurriculumPackManifest = {
  packId: 'g5-math-en-core',
  version: '1.0.0',
  grade: '5',
  subject: 'math',
  language: 'English',
  templateId: 'fractions_v1',
  description: 'Default Grade 5 math pack for fractions demos.',
  status: 'active',
  updatedAt: new Date('2026-03-14T00:00:00Z').toISOString(),
}

const DEFAULT_LEARNER: LearnerRecord = {
  learnerId: 'learner-demo-1',
  deviceId: 'device-demo-1',
  name: 'Demo Learner',
  grade: '5',
  preferredLanguage: 'English',
  createdAt: new Date('2026-03-14T00:00:00Z').toISOString(),
  updatedAt: new Date('2026-03-14T00:00:00Z').toISOString(),
}

function buildDefaultState(): ControlPlaneState {
  return {
    assignments: [],
    keys: [createSigningKeyPair()],
    learners: [DEFAULT_LEARNER],
    packs: [DEFAULT_PACK],
    summaries: [],
  }
}

export class ControlPlaneStore {
  private readonly filePath: string
  private mutationQueue: Promise<unknown> = Promise.resolve()

  constructor(filePath = DEFAULT_DATA_PATH) {
    this.filePath = filePath
  }

  async readState() {
    try {
      const raw = await readFile(this.filePath, 'utf8')
      const parsed = JSON.parse(raw) as ControlPlaneState

      return normalizeState(parsed)
    } catch (error) {
      if (!isMissingFileError(error)) {
        throw error
      }

      const nextState = buildDefaultState()
      await this.writeState(nextState)
      return nextState
    }
  }

  async writeState(state: ControlPlaneState) {
    await mkdir(dirname(this.filePath), { recursive: true })
    const tempFilePath = `${this.filePath}.${randomUUID()}.tmp`

    await writeFile(tempFilePath, JSON.stringify(state, null, 2))
    await rename(tempFilePath, this.filePath)
  }

  async mutate<T>(updater: (state: ControlPlaneState) => T | Promise<T>) {
    const nextTask = this.mutationQueue.then(async () => {
      const state = await this.readState()
      const result = await updater(state)

      await this.writeState(state)
      return result
    })

    this.mutationQueue = nextTask.catch(() => undefined)
    return nextTask
  }

  createId(prefix: string) {
    return `${prefix}_${randomUUID()}`
  }
}

function isMissingFileError(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'ENOENT'
  )
}

function normalizeState(state: Partial<ControlPlaneState>): ControlPlaneState {
  const nextState: ControlPlaneState = {
    assignments: state.assignments ?? [],
    keys: state.keys?.length ? state.keys : [createSigningKeyPair()],
    learners: state.learners?.length ? state.learners : [DEFAULT_LEARNER],
    packs: state.packs?.length ? state.packs : [DEFAULT_PACK],
    summaries: state.summaries ?? [],
  }

  return nextState
}
