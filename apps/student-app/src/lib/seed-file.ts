import { compileSeedInput } from '@seedling/seed-compiler'
import type { PreparedLessonInput, SeedAssignment, SeedGuidance, SeedPayload } from './types'
import { parseSeedString } from './seed'

export function deriveLessonInputFromContent(content: string): PreparedLessonInput {
  const normalizedContent = content.trim()

  if (!normalizedContent) {
    throw new Error('The uploaded file is empty.')
  }

  const directPayload = tryParseGroundedPayload(normalizedContent)
  if (directPayload) {
    return directPayload
  }

  const compiled = compileSeedInput({ content: normalizedContent })

  return {
    seed: compiled.canonicalSeed,
    guidance: compiled.guidance ?? null,
    kind: compiled.guidance ? 'compiled-payload' : 'canonical-seed',
    assignment: null,
  }
}

export function deriveSeedFromFileContent(content: string) {
  return deriveLessonInputFromContent(content).seed
}

function tryParseGroundedPayload(content: string): PreparedLessonInput | null {
  if (!content.startsWith('{')) {
    return tryParseCanonicalSeed(content)
  }

  let parsed: unknown

  try {
    parsed = JSON.parse(content)
  } catch {
    return null
  }

  if (isRecord(parsed) && isSeedAssignment(parsed.assignment)) {
    return {
      seed: normalizeSeedString(parsed.assignment.envelope.envelope.seed.raw),
      guidance: readGuidance(parsed.assignment.envelope.envelope.guidance),
      kind: 'assignment',
      assignment: parsed.assignment,
    }
  }

  if (isSeedAssignment(parsed)) {
    return {
      seed: normalizeSeedString(parsed.envelope.envelope.seed.raw),
      guidance: readGuidance(parsed.envelope.envelope.guidance),
      kind: 'assignment',
      assignment: parsed,
    }
  }

  if (isSignedEnvelope(parsed)) {
    return {
      seed: normalizeSeedString(parsed.envelope.seed.raw),
      guidance: readGuidance(parsed.envelope.guidance),
      kind: 'signed-envelope',
      assignment: null,
    }
  }

  if (isRecord(parsed) && typeof parsed.canonicalSeed === 'string') {
    return {
      seed: normalizeSeedString(parsed.canonicalSeed),
      guidance: readGuidance(parsed.guidance),
      kind: 'compiled-payload',
      assignment: null,
    }
  }

  if (isRecord(parsed) && typeof parsed.seed === 'string') {
    return {
      seed: normalizeSeedString(parsed.seed),
      guidance: readGuidance(parsed.guidance),
      kind: readGuidance(parsed.guidance) ? 'compiled-payload' : 'canonical-seed',
      assignment: null,
    }
  }

  if (isRecord(parsed) && isSeedPayload(parsed.seed)) {
    return {
      seed: normalizeSeedString(parsed.seed.raw),
      guidance: readGuidance(parsed.guidance),
      kind: readGuidance(parsed.guidance) ? 'compiled-payload' : 'canonical-seed',
      assignment: null,
    }
  }

  return null
}

function tryParseCanonicalSeed(content: string): PreparedLessonInput | null {
  try {
    return {
      seed: normalizeSeedString(content),
      guidance: null,
      kind: 'canonical-seed',
      assignment: null,
    }
  } catch {
    return null
  }
}

function normalizeSeedString(seed: string) {
  return parseSeedString(seed).raw
}

function readGuidance(value: unknown): SeedGuidance | null {
  return isSeedGuidance(value) ? value : null
}

function isSeedGuidance(value: unknown): value is SeedGuidance {
  if (!isRecord(value)) {
    return false
  }

  return (
    typeof value.source_title === 'string' &&
    typeof value.focus_heading === 'string' &&
    typeof value.focus_summary === 'string' &&
    Array.isArray(value.learning_goals) &&
    Array.isArray(value.reference_points) &&
    typeof value.source_excerpt === 'string'
  )
}

function isSeedPayload(value: unknown): value is SeedPayload {
  if (!isRecord(value)) {
    return false
  }

  return (
    typeof value.raw === 'string' &&
    typeof value.grade === 'string' &&
    typeof value.subject === 'string' &&
    typeof value.topic === 'string' &&
    typeof value.language === 'string' &&
    typeof value.context === 'string' &&
    typeof value.mode === 'string'
  )
}

function isSeedAssignment(value: unknown): value is SeedAssignment {
  if (!isRecord(value) || typeof value.assignmentId !== 'string') {
    return false
  }

  return (
    isRecord(value.envelope) &&
    isRecord(value.envelope.envelope) &&
    isSeedPayload(value.envelope.envelope.seed)
  )
}

function isSignedEnvelope(value: unknown): value is {
  envelope: {
    seed: SeedPayload
    guidance?: SeedGuidance
  }
} {
  if (!isRecord(value) || !isRecord(value.envelope)) {
    return false
  }

  return isSeedPayload(value.envelope.seed)
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
