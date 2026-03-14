import type { SeedGuidance, SeedPayload } from '@seedling/contracts'
import type {
  CurriculumPackManifest,
  LearnerRecord,
  LearnerSummary,
  SeedAssignment,
} from '@seedling/seed-envelope'

const API_BASE_URL = (import.meta.env.VITE_CONTROL_API_BASE_URL ?? '').replace(
  /\/$/,
  '',
)

type CompileSeedResponse = {
  canonicalSeed: string
  extractedTextPreview?: string
  fileTypeLabel?: string
  pack: CurriculumPackManifest | null
  seed: SeedPayload
  guidance: SeedGuidance | null
  warnings: string[]
}

async function requestJson<T>(path: string, init?: RequestInit) {
  const response = await fetch(`${API_BASE_URL}${path}`, init)

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { error?: string }
      | null
    throw new Error(body?.error ?? `Request failed with ${response.status}.`)
  }

  return (await response.json()) as T
}

export function listPacks() {
  return requestJson<{ packs: CurriculumPackManifest[] }>('/api/packs')
}

export function createPack(payload: Omit<CurriculumPackManifest, 'updatedAt'>) {
  return requestJson<{ pack: CurriculumPackManifest }>('/api/packs', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
  })
}

export function listLearners() {
  return requestJson<{ learners: LearnerRecord[] }>('/api/learners')
}

export function createLearner(
  payload: Pick<
    LearnerRecord,
    'deviceId' | 'grade' | 'learnerId' | 'name' | 'preferredLanguage'
  >,
) {
  return requestJson<{ learner: LearnerRecord }>('/api/learners', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
  })
}

export function compileSeed(payload: {
  seed?: string
  content?: string
  filename?: string
  overrides?: Partial<SeedPayload>
  packId?: string
}) {
  return requestJson<CompileSeedResponse>('/api/compile-seed', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
  })
}

export async function compileSeedFromFile(file: File, packId?: string) {
  const formData = new FormData()

  formData.append('file', file)

  if (packId) {
    formData.append('packId', packId)
  }

  const response = await fetch(`${API_BASE_URL}/api/compile-seed-file`, {
    body: formData,
    method: 'POST',
  })

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { error?: string }
      | null
    throw new Error(body?.error ?? `Request failed with ${response.status}.`)
  }

  return (await response.json()) as CompileSeedResponse
}

export function assignSeed(payload: {
  learnerId: string
  seed?: string
  content?: string
  filename?: string
  overrides?: Partial<SeedPayload>
  guidance?: SeedGuidance | null
  packId?: string
  channel?: string
}) {
  return requestJson<{
    assignment: SeedAssignment
    canonicalSeed: string
    warnings: string[]
  }>('/api/assignments', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
  })
}

export function listAssignments() {
  return requestJson<{ assignments: SeedAssignment[] }>('/api/assignments')
}

export function listSummaries() {
  return requestJson<{ summaries: LearnerSummary[] }>('/api/summaries')
}
