import type {
  CurriculumPackManifest,
  LearnerRecord,
  LearnerSummary,
  SeedAssignment,
} from './types'

type DeviceSettings = {
  deviceId: string
  lastSyncedAt: string | null
}

const KEYS = {
  assignments: 'seedling.device.assignments.v1',
  learner: 'seedling.device.learner.v1',
  packs: 'seedling.device.packs.v1',
  settings: 'seedling.device.settings.v1',
  summaries: 'seedling.device.summaries.v1',
} as const

const DEFAULT_SETTINGS: DeviceSettings = {
  deviceId: 'device-demo-1',
  lastSyncedAt: null,
}

export function loadDeviceSettings() {
  return readStorage<DeviceSettings>(KEYS.settings, DEFAULT_SETTINGS)
}

export function saveDeviceSettings(settings: DeviceSettings) {
  writeStorage(KEYS.settings, settings)
}

export function loadSyncedAssignments() {
  return readStorage<SeedAssignment[]>(KEYS.assignments, [])
}

export function saveSyncedAssignments(assignments: SeedAssignment[]) {
  writeStorage(KEYS.assignments, dedupeById(assignments, (item) => item.assignmentId))
}

export function loadSyncedPacks() {
  return readStorage<CurriculumPackManifest[]>(KEYS.packs, [])
}

export function saveSyncedPacks(packs: CurriculumPackManifest[]) {
  writeStorage(KEYS.packs, dedupeById(packs, (item) => `${item.packId}:${item.version}`))
}

export function loadSyncedLearner() {
  return readStorage<LearnerRecord | null>(KEYS.learner, null)
}

export function saveSyncedLearner(learner: LearnerRecord | null) {
  writeStorage(KEYS.learner, learner)
}

export function loadSummaryQueue() {
  return readStorage<LearnerSummary[]>(KEYS.summaries, [])
}

export function upsertLearnerSummary(summary: LearnerSummary) {
  const summaries = dedupeById(
    [summary, ...loadSummaryQueue()],
    (item) => item.summaryId,
  )

  writeStorage(KEYS.summaries, summaries)
  return summaries
}

export function markSummariesSynced(summaryIds: string[]) {
  const ids = new Set(summaryIds)
  const nextSummaries = loadSummaryQueue().map((summary) =>
    ids.has(summary.summaryId)
      ? {
          ...summary,
          syncedAt: new Date().toISOString(),
        }
      : summary,
  )

  writeStorage(KEYS.summaries, nextSummaries)
  return nextSummaries
}

function readStorage<T>(key: string, fallback: T) {
  if (typeof window === 'undefined') {
    return fallback
  }

  try {
    const rawValue = window.localStorage.getItem(key)

    return rawValue ? (JSON.parse(rawValue) as T) : fallback
  } catch {
    return fallback
  }
}

function writeStorage<T>(key: string, value: T) {
  if (typeof window === 'undefined') {
    return
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Device sync persistence is best effort for the MVP.
  }
}

function dedupeById<T>(entries: T[], getId: (entry: T) => string) {
  const seen = new Set<string>()

  return entries.filter((entry) => {
    const id = getId(entry)

    if (seen.has(id)) {
      return false
    }

    seen.add(id)
    return true
  })
}
