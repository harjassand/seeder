import type { SeedPayload } from './types'

const SEED_PATTERN =
  /^G(?<grade>\d+)\|(?<subject>[^|]+)\|(?<topic>[^|]+)\|Lang:(?<language>[^|]+)\|Ctx:(?<context>[^|]+)\|Mode:(?<mode>[^|]+)$/i

export function parseSeedString(rawSeed: string): SeedPayload {
  const normalizedSeed = rawSeed.trim()
  const match = SEED_PATTERN.exec(normalizedSeed)

  if (!match?.groups) {
    throw new Error(
      'Seed format must be G<grade>|<subject>|<topic>|Lang:<language>|Ctx:<context>|Mode:<mode>.',
    )
  }

  const { context, grade, language, mode, subject, topic } = match.groups

  if (
    !grade ||
    !subject ||
    !topic ||
    !language ||
    !context ||
    !mode
  ) {
    throw new Error(
      'Seed format must be G<grade>|<subject>|<topic>|Lang:<language>|Ctx:<context>|Mode:<mode>.',
    )
  }

  return {
    raw: normalizedSeed,
    grade: grade.trim(),
    subject: subject.trim().toLowerCase(),
    topic: topic.trim().toLowerCase(),
    language: toDisplayCase(language),
    context: context.trim(),
    mode: mode.trim().toLowerCase(),
  }
}

function toDisplayCase(value: string) {
  return value
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}
