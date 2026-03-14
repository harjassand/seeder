import type { SeedGuidance, SeedPayload } from '@seedling/contracts'

export type CompileSeedInput = {
  seed?: string
  content?: string
  filename?: string
  overrides?: Partial<SeedPayload>
}

export type CompiledSeedResult = {
  seed: SeedPayload
  canonicalSeed: string
  guidance: SeedGuidance | null
  warnings: string[]
}

type SeedField = keyof Omit<SeedPayload, 'raw'>
type SeedDraft = Partial<Record<SeedField, string>>
const SUBJECT_PATTERN =
  /\b(math|mathematics|science|biology|chemistry|physics|english|history|geography)\b/i

const FIELD_ALIASES: Record<string, SeedField | 'seed'> = {
  class: 'grade',
  context: 'context',
  ctx: 'context',
  grade: 'grade',
  lang: 'language',
  language: 'language',
  mode: 'mode',
  seed: 'seed',
  subject: 'subject',
  topic: 'topic',
}

const CANONICAL_SEED_PATTERN =
  /^G(?<grade>\d+)\|(?<subject>[^|]+)\|(?<topic>[^|]+)\|Lang:(?<language>[^|]+)\|Ctx:(?<context>[^|]+)\|Mode:(?<mode>[^|]+)$/i

export function compileSeedInput(input: CompileSeedInput): CompiledSeedResult {
  const warnings: string[] = []

  if (input.seed?.trim()) {
    const seed = applyOverrides(parseCanonicalSeedString(input.seed), input.overrides)

    return {
      seed,
      canonicalSeed: formatCanonicalSeed(seed),
      guidance: null,
      warnings,
    }
  }

  const content = input.content?.trim() ?? ''

  if (!content) {
    throw new Error('Provide a canonical seed or upload a lesson brief.')
  }

  const directSeed = extractCanonicalSeed(content)

  if (directSeed) {
    const seed = applyOverrides(parseCanonicalSeedString(directSeed), input.overrides)
    const guidance =
      content.length > directSeed.length + 24
        ? deriveSeedGuidance(content, input.filename, seed, warnings)
        : null

    return {
      seed,
      canonicalSeed: formatCanonicalSeed(seed),
      guidance,
      warnings,
    }
  }

  const draft =
    extractJsonDraft(content) ??
    extractKeyValueDraft(content) ??
    inferDraftFromFreeform(content, input.filename, warnings)

  const mergedSeed = applyOverrides(buildSeedFromDraft(draft), input.overrides)

  return {
    seed: mergedSeed,
    canonicalSeed: formatCanonicalSeed(mergedSeed),
    guidance: deriveSeedGuidance(content, input.filename, mergedSeed, warnings),
    warnings,
  }
}

export function parseCanonicalSeedString(rawSeed: string): SeedPayload {
  const normalizedSeed = rawSeed.trim()
  const match = CANONICAL_SEED_PATTERN.exec(normalizedSeed)

  if (!match?.groups) {
    throw new Error(
      'Seed format must be G<grade>|<subject>|<topic>|Lang:<language>|Ctx:<context>|Mode:<mode>.',
    )
  }

  const { context, grade, language, mode, subject, topic } = match.groups

  if (!grade || !subject || !topic || !language || !context || !mode) {
    throw new Error(
      'Seed format must be G<grade>|<subject>|<topic>|Lang:<language>|Ctx:<context>|Mode:<mode>.',
    )
  }

  return {
    raw: normalizedSeed,
    grade: grade.trim(),
    subject: normalizeSubject(subject),
    topic: normalizeTopic(topic),
    language: toDisplayCase(language),
    context: toDisplayCase(context),
    mode: normalizeMode(mode),
  }
}

export function formatCanonicalSeed(seed: SeedPayload) {
  return [
    `G${normalizeGrade(seed.grade)}`,
    toDisplayCase(seed.subject),
    toDisplayCase(seed.topic),
    `Lang:${toDisplayCase(seed.language)}`,
    `Ctx:${toDisplayCase(seed.context)}`,
    `Mode:${toDisplayCase(seed.mode)}`,
  ].join('|')
}

function extractCanonicalSeed(content: string) {
  for (const line of content.split(/\r?\n/)) {
    const candidate = line.trim()

    if (!candidate) {
      continue
    }

    if (CANONICAL_SEED_PATTERN.test(candidate)) {
      return candidate
    }
  }

  return null
}

function extractJsonDraft(content: string) {
  if (!content.startsWith('{') && !content.startsWith('[')) {
    return null
  }

  try {
    const parsed = JSON.parse(content) as unknown
    const record = Array.isArray(parsed) ? parsed[0] : parsed

    if (!record || typeof record !== 'object') {
      return null
    }

    return normalizeDraftFromRecord(record as Record<string, unknown>)
  } catch {
    return null
  }
}

function extractKeyValueDraft(content: string) {
  const draft: SeedDraft = {}
  let matchedAnyField = false

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()

    if (!line) {
      continue
    }

    const match = /^[*-]?\s*([^:=]+?)\s*[:=]\s*(.+)$/.exec(line)

    if (!match) {
      continue
    }

    const rawKey = match[1]
    const rawValue = match[2]

    if (!rawKey || !rawValue) {
      continue
    }

    const normalizedKey = normalizeFieldKey(rawKey)
    const normalizedValue = rawValue.trim()

    if (!normalizedKey || !normalizedValue) {
      continue
    }

    if (normalizedKey === 'seed') {
      return normalizeDraftFromRecord({
        seed: normalizedValue,
      })
    }

    matchedAnyField = true
    draft[normalizedKey] = normalizedValue
  }

  return matchedAnyField ? draft : null
}

function normalizeDraftFromRecord(record: Record<string, unknown>) {
  const draft: SeedDraft = {}

  if (typeof record.seed === 'string' && record.seed.trim()) {
    return seedToDraft(parseCanonicalSeedString(record.seed.trim()))
  }

  for (const [key, value] of Object.entries(record)) {
    const normalizedKey = normalizeFieldKey(key)

    if (!normalizedKey || normalizedKey === 'seed' || value == null) {
      continue
    }

    draft[normalizedKey] = String(value).trim()
  }

  return draft
}

function inferDraftFromFreeform(
  content: string,
  filename: string | undefined,
  warnings: string[],
) {
  const draft: SeedDraft = {}
  const normalizedContent = content.replace(/\s+/g, ' ').trim()
  const meaningfulLines = extractMeaningfulLines(content)
  const earlyDocumentText = meaningfulLines.slice(0, 12).join(' ')
  const subjectMatch = SUBJECT_PATTERN.exec(normalizedContent)
  const explicitGradeMatch = /\b(?:grade|class)\s*(\d+)\b/i.exec(normalizedContent)
  const earlyYearMatch = /\byear\s*(\d+)\b/i.exec(earlyDocumentText)
  const languageMatch =
    /\b(english|hindi|spanish|french|swahili|arabic)\b/i.exec(normalizedContent)
  const modeMatch = /\b(visual|story|practice|quiz|audio)\b/i.exec(normalizedContent)
  const contextMatch = extractExplicitContext(meaningfulLines)

  if (explicitGradeMatch?.[1]) {
    draft.grade = explicitGradeMatch[1]
  } else if (/\bsenior\b/i.test(earlyDocumentText)) {
    draft.grade = '11'
    warnings.push(
      'Grade was not explicit, so Grade 11 was inferred from the senior syllabus language.',
    )
  } else if (earlyYearMatch?.[1]) {
    draft.grade = earlyYearMatch[1]
  }

  if (subjectMatch?.[1]) {
    draft.subject = subjectMatch[1]
  }

  if (languageMatch?.[1]) {
    draft.language = languageMatch[1]
  } else if (looksLikeEnglishDocument(normalizedContent)) {
    draft.language = 'English'
    warnings.push(
      'Language was not explicit, so English was inferred from the document text.',
    )
  }

  if (modeMatch?.[1]) {
    draft.mode = modeMatch[1]
  }

  if (contextMatch?.[1]) {
    draft.context = contextMatch[1]
  }

  const inferredTopic = inferTopicFromLines(meaningfulLines, draft.subject)

  if (inferredTopic) {
    draft.topic = sanitizeTopic(inferredTopic)
  }

  if (!draft.topic && filename) {
    draft.topic = sanitizeTopic(filename.replace(/\.[^.]+$/, ''))
  }

  if (draft.topic && draft.subject && normalizeTopic(draft.topic) === normalizeTopic(draft.subject)) {
    warnings.push(
      'Topic was inferred from the document title. Review it before assigning to learners.',
    )
  }

  if (!draft.context) {
    draft.context = inferDefaultContext(draft.subject)
    warnings.push('Context was not explicit, so a generic local context was used.')
  }

  if (!draft.mode) {
    draft.mode = inferDefaultMode(draft.subject)
    warnings.push('Mode was not explicit, so a default learning mode was used.')
  }

  return draft
}

function deriveSeedGuidance(
  content: string,
  filename: string | undefined,
  seed: SeedPayload,
  warnings: string[],
): SeedGuidance {
  const meaningfulLines = extractMeaningfulLines(content)
  const paragraphs = extractMeaningfulParagraphs(content)
  const sourceTitle = inferSourceTitle(meaningfulLines, filename, seed)
  const focusHeading = inferFocusHeading(content, seed, meaningfulLines)
  const focusSection = extractFocusSection(content, focusHeading)
  const focusIntroduction = extractFocusIntroduction(focusSection)
  const unitObjectives = extractUnitObjectivesSection(focusSection)
  const topicHeadings = extractTopicHeadings(focusSection)
  const focusSummary =
    summarizeText(
      focusIntroduction ||
        paragraphs.find((paragraph) => paragraph.toLowerCase().includes(seed.topic)) ||
        focusSection ||
        paragraphs.find((paragraph) => paragraph.length > 120) ||
        content,
      460,
    ) ||
    `${toDisplayCase(seed.topic)} is the focus of this lesson packet for grade ${seed.grade} ${toDisplayCase(seed.subject)}.`
  const learningGoals = deriveLearningGoals(
    [unitObjectives, focusIntroduction, focusSection].filter(Boolean).join('\n\n'),
    seed,
  )
  const referencePoints = deriveReferencePoints(
    [focusIntroduction, focusSection, unitObjectives].filter(Boolean).join('\n\n'),
    seed,
    topicHeadings,
  )
  const sourceExcerpt =
    summarizeText(
      buildSourceExcerpt({
        focusIntroduction,
        focusSection,
        topicHeadings,
        unitObjectives,
      }) || paragraphs.slice(0, 2).join(' '),
      900,
    ) || focusSummary

  if (!focusSection) {
    warnings.push(
      'Detailed source alignment was inferred from the extracted text, so review the focus summary before assigning.',
    )
  }

  return {
    source_title: sourceTitle,
    focus_heading: focusHeading,
    focus_summary: focusSummary,
    learning_goals: learningGoals,
    reference_points: referencePoints,
    source_excerpt: sourceExcerpt,
  }
}

function extractMeaningfulLines(content: string) {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => !/^\d[\d\s.-]*$/.test(line))
    .filter(
      (line) =>
        !/^(copyright|licence|license|attribution|phone|email|website|po box|page \d+)/i.test(
          line,
        ),
    )
}

function extractMeaningfulParagraphs(content: string) {
  return content
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter((paragraph) => paragraph.length > 40)
    .filter(
      (paragraph) =>
        !/^(contents|references|version history|queensland syllabuses for senior subjects)$/i.test(
          paragraph,
        ),
    )
    .filter(
      (paragraph) =>
        !/(creativecommons\.org|copyright notice|phone:|email:|website:|po box)/i.test(
          paragraph,
        ),
    )
}

function inferSourceTitle(
  lines: string[],
  filename: string | undefined,
  seed: SeedPayload,
) {
  for (let index = 0; index < Math.min(lines.length - 1, 10); index += 1) {
    const line = cleanGuidanceLine(lines[index] ?? '')
    const nextLine = cleanGuidanceLine(lines[index + 1] ?? '')

    if (
      /^(physics|mathematics|math|biology|chemistry|science|english|history|geography)\b/i.test(
        line,
      ) &&
      /syllabus/i.test(nextLine)
    ) {
      return `${line} ${nextLine}`.trim()
    }
  }

  for (const line of lines.slice(0, 12)) {
    if (line.length < 4 || /^\d+$/.test(line)) {
      continue
    }

    if (/^(physics|mathematics|math|biology|chemistry|science|english|history|geography)\b/i.test(line)) {
      return cleanGuidanceLine(line)
    }
  }

  if (filename) {
    return toDisplayCase(filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '))
  }

  return `${toDisplayCase(seed.subject)} lesson brief`
}

function inferFocusHeading(content: string, seed: SeedPayload, lines: string[]) {
  const unitMatches = Array.from(
    content.matchAll(
      /^Unit\s+\d+\s*:\s*([^\n]+)$/gim,
    ),
  )
    .map((match) => cleanHeading(match[1] ?? ''))
    .filter(Boolean)
  const normalizedSeedTopic = normalizeTopic(seed.topic)
  const matchingUnit =
    unitMatches.find((heading) => normalizeTopic(heading).includes(normalizedSeedTopic)) ??
    unitMatches.find((heading) => normalizedSeedTopic.includes(normalizeTopic(heading)))

  if (matchingUnit) {
    return matchingUnit
  }

  const genericUnitLine = lines.find((line) => /^Unit\s+\d+\s*:/i.test(line))

  if (genericUnitLine) {
    return cleanHeading(genericUnitLine.replace(/^Unit\s+\d+\s*:\s*/i, ''))
  }

  return toDisplayCase(seed.topic)
}

function extractFocusSection(content: string, focusHeading: string) {
  const candidates = [
    focusHeading,
    `Unit 1: ${focusHeading}`,
    `Unit 2: ${focusHeading}`,
    `Unit 3: ${focusHeading}`,
    `Unit 4: ${focusHeading}`,
  ]
  const lowerContent = content.toLowerCase()
  const scoredMatches: Array<{ index: number; score: number }> = []

  for (const candidate of candidates) {
    const normalizedCandidate = candidate.toLowerCase()
    let index = lowerContent.indexOf(normalizedCandidate)

    while (index !== -1) {
      const preview = content.slice(index, Math.min(content.length, index + 2400))
      scoredMatches.push({
        index,
        score: scoreFocusSectionCandidate(preview, index, content.length),
      })
      index = lowerContent.indexOf(normalizedCandidate, index + normalizedCandidate.length)
    }
  }

  const bestMatch = scoredMatches.sort((left, right) => right.score - left.score)[0]

  if (!bestMatch) {
    return null
  }

  const nearbyPrefix = content.slice(Math.max(0, bestMatch.index - 160), bestMatch.index + 24)
  const unitHeadingMatches = Array.from(nearbyPrefix.matchAll(/Unit\s+(\d+)\s*:\s*[^\n]+/gi))
  const nearestUnitHeading = unitHeadingMatches.at(-1)
  const sectionStart = nearestUnitHeading
    ? Math.max(0, bestMatch.index - 160) + (nearestUnitHeading.index ?? 0)
    : bestMatch.index
  const remainder = content.slice(sectionStart)
  const currentUnit = /^Unit\s+(\d+)\s*:/i.exec(remainder)?.[1]
  const nextUnitPattern = currentUnit
    ? String.raw`\nUnit\s+${Number(currentUnit) + 1}\s*:`
    : String.raw`\nUnit\s+\d+\s*:`
  const endPattern = new RegExp(
    `${nextUnitPattern}|\\nAssessment\\b|\\nInternal assessment\\b|\\nExternal assessment\\b`,
    'i',
  )
  const minSectionLength = currentUnit ? 240 : 400
  const nextHeadingMatch = endPattern.exec(remainder.slice(minSectionLength))
  const endIndex = nextHeadingMatch
    ? nextHeadingMatch.index + minSectionLength
    : Math.min(remainder.length, 8200)
  const section = normalizeFocusSection(remainder.slice(0, endIndex))

  return section.length > 180 ? section : null
}

function deriveLearningGoals(section: string, seed: SeedPayload): string[] {
  const objectiveMatches = extractNumberedItems(section)
    .map((item) => toLearningGoal(item))
    .filter(Boolean)

  if (objectiveMatches.length >= 3) {
    return ensureGuidanceList(objectiveMatches, [
      `Explain the core ideas in ${toDisplayCase(seed.topic)}.`,
      `Use ${seed.context} to connect the concept to a real setting.`,
      `Answer quiz questions using the key ideas from the lesson.`,
    ])
  }

  const clauses = collectGuidanceClauses(section)
  const goals = clauses
    .filter((clause) => /\b(investigate|apply|examine|analyse|design|interpret|develop|describe|explain|use)\b/i.test(clause))
    .map((clause) => toLearningGoal(clause))

  return ensureGuidanceList(goals, [
    `Explain the core ideas in ${toDisplayCase(seed.topic)}.`,
    `Use ${seed.context} to connect the concept to a real setting.`,
    `Answer quiz questions using the key ideas from the lesson.`,
  ])
}

function deriveReferencePoints(
  section: string,
  seed: SeedPayload,
  topicHeadings: string[] = [],
): string[] {
  const topicReference = topicHeadings.length
    ? `This unit covers ${toOxfordList(topicHeadings)}.`
    : ''
  const contextSentence = extractContextSentence(section)
  const clauses = collectGuidanceClauses(section)
  const references = clauses
    .filter((clause) => clause.length > 30)
    .map((clause) => cleanGuidanceLine(clause))

  return ensureGuidanceList([topicReference, contextSentence, ...references].filter(Boolean), [
    `${toDisplayCase(seed.topic)} is the focus topic.`,
    `${toDisplayCase(seed.subject)} is the subject area for this lesson.`,
    `${seed.context} is the local context chosen for examples.`,
  ])
}

function collectGuidanceClauses(section: string) {
  const normalizedSection = section
    .replace(//g, '\n')
    .replace(/\u2022/g, '\n')
    .replace(/\s+\n/g, '\n')

  const lineClauses = normalizedSection
    .split(/\n+/)
    .map((line) => cleanGuidanceLine(line))
    .filter((line) => line.length > 25)
  const sentences = normalizedSection
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 25)

  return dedupeStrings([
    ...lineClauses,
    ...sentences.flatMap((sentence) =>
      sentence
        .split(/;\s+|,\s+(?=[A-Z])/)
        .map((clause) => cleanGuidanceLine(clause))
        .filter((clause) => clause.length > 25),
    ),
  ])
}

function toLearningGoal(clause: string) {
  const cleanedClause = clause
    .replace(/^students\s+/i, '')
    .replace(/^through the investigation of these contexts, students may\s+/i, '')
    .replace(/^in unit \d+, students\s+/i, '')
    .replace(/\.$/, '')
    .trim()

  if (!cleanedClause) {
    return ''
  }

  const firstLetter = cleanedClause.charAt(0).toUpperCase()
  const body = cleanedClause.slice(1)

  return `${firstLetter}${body}.`
}

function ensureGuidanceList(candidates: string[], fallback: string[]) {
  const unique = dedupeStrings(candidates)
    .map((entry) => summarizeText(entry, 180))
    .filter((entry): entry is string => Boolean(entry))

  for (const item of fallback) {
    if (unique.length >= 3) {
      break
    }

    unique.push(item)
  }

  return unique.slice(0, 3)
}

function dedupeStrings(values: string[]) {
  const seen = new Set<string>()

  return values.filter((value) => {
    const normalized = value.toLowerCase()

    if (!value || seen.has(normalized)) {
      return false
    }

    seen.add(normalized)
    return true
  })
}

function summarizeText(value: string, maxLength: number) {
  const cleaned = cleanGuidanceLine(value)

  if (!cleaned) {
    return null
  }

  if (cleaned.length <= maxLength) {
    return cleaned
  }

  const truncated = cleaned.slice(0, maxLength)
  const lastSpace = truncated.lastIndexOf(' ')

  return `${(lastSpace > 40 ? truncated.slice(0, lastSpace) : truncated).trim()}.`
}

function cleanGuidanceLine(value: string) {
  return value
    .replace(/\s+/g, ' ')
    .replace(/\.{2,}.+$/g, '')
    .replace(/Scie\s+nce/gi, 'Science')
    .replace(/e\s+ndeavour/gi, 'endeavour')
    .replace(/i\s+nvestigation/gi, 'investigation')
    .replace(/Exami\s+nation/gi, 'Examination')
    .replace(/[_•]+/g, ' ')
    .replace(/\s+\d+$/g, '')
    .replace(/\s+\|.*$/g, '')
    .trim()
}

function cleanHeading(value: string) {
  return cleanGuidanceLine(value).replace(/\.+$/g, '').trim()
}

function scoreFocusSectionCandidate(snippet: string, index: number, totalLength: number) {
  let score = index > totalLength / 3 ? 10 : 0

  if (index < 6000) {
    score -= 18
  }

  if (/\bcontents\b/i.test(snippet)) {
    score -= 25
  }

  if (/\bIn Unit\b/i.test(snippet)) {
    score += 20
  }

  if (/\bstudents explore\b/i.test(snippet)) {
    score += 18
  }

  if (/\bUnit objectives\b/i.test(snippet)) {
    score += 14
  }

  if (/\bTopic\s+\d+:/i.test(snippet)) {
    score += 12
  }

  if (/\b(Science understanding|Scie nce understanding)\b/i.test(snippet)) {
    score += 8
  }

  if (/\benergy transfers|radioactivity|electrical circuits|heating processes\b/i.test(snippet)) {
    score += 10
  }

  return score
}

function normalizeFocusSection(value: string) {
  return value
    .replace(/\r/g, '')
    .replace(/\nPage\s+\d+\s+of\s+\d+\s*\n/gi, '\n')
    .replace(/\bScie\s+nce\b/g, 'Science')
    .replace(/\be\s+ndeavour\b/g, 'endeavour')
    .replace(/\bi\s+nvestigation\b/g, 'investigation')
    .replace(/\s+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function extractFocusIntroduction(section: string | null) {
  if (!section) {
    return ''
  }

  const beforeObjectives = section.split(/\nUnit objectives\b/i)[0] ?? section
  const beforeTopics = beforeObjectives.split(/\nTopic\s+\d+:/i)[0] ?? beforeObjectives

  return beforeTopics
    .split(/\n+/)
    .map((line) => cleanGuidanceLine(line))
    .filter((line) => !/^Units?$/i.test(line))
    .filter((line) => !/^Unit\s+\d+\s*:/i.test(line))
    .filter((line) => !/^Page\s+\d+\s+of\s+\d+$/i.test(line))
    .filter((line) => line.length > 20)
    .join(' ')
}

function extractUnitObjectivesSection(section: string | null) {
  if (!section) {
    return ''
  }

  const match = /Unit objectives\s*([\s\S]*?)(?:\n(?:Physics\b|Subject matter\b|Topic\s+\d+:))/i.exec(
    section,
  )

  return match?.[1]?.trim() ?? ''
}

function extractTopicHeadings(section: string | null) {
  if (!section) {
    return []
  }

  return dedupeStrings(
    Array.from(section.matchAll(/Topic\s+\d+\s*:\s*([^\n(]+?)(?:\s*\(\d+\s*hours\))?$/gim))
      .map((match) => cleanHeading(match[1] ?? ''))
      .filter(Boolean),
  )
}

function extractContextSentence(section: string) {
  const match =
    /Contexts that could be investigated in this unit include([\s\S]*?)(?:\.\s|Participation in a range|Unit objectives)/i.exec(
      section,
    )

  if (!match?.[1]) {
    return ''
  }

  return summarizeText(
    `Contexts include ${cleanGuidanceLine(match[1])}.`,
    180,
  ) ?? ''
}

function buildSourceExcerpt({
  focusIntroduction,
  focusSection,
  topicHeadings,
  unitObjectives,
}: {
  focusIntroduction: string
  focusSection: string | null
  topicHeadings: string[]
  unitObjectives: string
}) {
  const parts = [
    focusIntroduction,
    topicHeadings.length ? `Topic sequence: ${toOxfordList(topicHeadings)}.` : '',
    unitObjectives
      ? `Unit objectives: ${extractNumberedItems(unitObjectives)
          .slice(0, 3)
          .map((item) => cleanGuidanceLine(item))
          .join(' ')}`
      : '',
    focusSection && !focusIntroduction ? focusSection : '',
  ]

  return parts.filter(Boolean).join(' ')
}

function toOxfordList(values: string[]) {
  if (values.length === 0) {
    return ''
  }

  if (values.length === 1) {
    return values[0] ?? ''
  }

  if (values.length === 2) {
    return `${values[0]} and ${values[1]}`
  }

  return `${values.slice(0, -1).join(', ')}, and ${values[values.length - 1]}`
}

function extractNumberedItems(section: string) {
  return dedupeStrings(
    Array.from(
      section.matchAll(
        /^\s*\d+\.\s+([\s\S]*?)(?=^\s*\d+\.\s+|^\s*(?:Physics\b|Subject matter\b|Topic\s+\d+:)|$)/gim,
      ),
    )
      .map((match) => cleanGuidanceLine(match[1] ?? ''))
      .filter(Boolean),
  )
}

function inferTopicFromLines(lines: string[], subject: string | undefined) {
  const normalizedSubject = subject ? normalizeTopic(subject) : null
  const earlyLines = lines.slice(0, 20)

  for (const line of earlyLines) {
    const unitMatch = /^unit\s+\d+\s*:\s*(.+)$/i.exec(line)

    if (unitMatch?.[1]) {
      return unitMatch[1].replace(/\s+[\d.]+$/, '').trim()
    }
  }

  for (const line of earlyLines) {
    const cleanedLine = line
      .replace(/\b\d{4}\b/g, ' ')
      .replace(/\bv\d+(?:\.\d+)*\b/gi, ' ')
      .replace(/\bgeneral\b/gi, ' ')
      .replace(/\bsenior\b/gi, ' ')
      .replace(/\bsyllabus\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()

    if (!cleanedLine || cleanedLine.length < 3) {
      continue
    }

    const subjectMatch = SUBJECT_PATTERN.exec(cleanedLine)

    if (subjectMatch?.[1]) {
      return subjectMatch[1]
    }

    if (!normalizedSubject) {
      return cleanedLine
    }

    if (normalizeTopic(cleanedLine) !== normalizedSubject) {
      return cleanedLine
    }
  }

  return subject ?? null
}

function inferDefaultContext(subject: string | undefined) {
  switch (normalizeSubject(subject ?? '')) {
    case 'physics':
    case 'chemistry':
    case 'biology':
    case 'science':
      return 'Local science examples'
    case 'history':
    case 'geography':
      return 'Local community'
    default:
      return 'Local daily life'
  }
}

function inferDefaultMode(subject: string | undefined) {
  switch (normalizeSubject(subject ?? '')) {
    case 'english':
    case 'history':
      return 'story'
    default:
      return 'visual'
  }
}

function looksLikeEnglishDocument(content: string) {
  return /\b(the|and|course|overview|assessment|unit|general|syllabus)\b/i.test(
    content,
  )
}

function extractExplicitContext(lines: string[]) {
  for (const line of lines.slice(0, 20)) {
    const match = /^(?:context|using)\s*[:=]\s*(.+)$/i.exec(line)

    if (match?.[1]) {
      return match
    }
  }

  return null
}

function seedToDraft(seed: SeedPayload): SeedDraft {
  return {
    grade: seed.grade,
    subject: seed.subject,
    topic: seed.topic,
    language: seed.language,
    context: seed.context,
    mode: seed.mode,
  }
}

function buildSeedFromDraft(draft: SeedDraft): SeedPayload {
  const grade = draft.grade ? normalizeGrade(draft.grade) : null
  const subject = draft.subject ? normalizeSubject(draft.subject) : null
  const topic = draft.topic ? normalizeTopic(draft.topic) : null
  const language = draft.language ? toDisplayCase(draft.language) : null
  const context = draft.context ? toDisplayCase(draft.context) : null
  const mode = draft.mode ? normalizeMode(draft.mode) : null
  const missingFields = [
    !grade ? 'grade' : null,
    !subject ? 'subject' : null,
    !topic ? 'topic' : null,
    !language ? 'language' : null,
    !context ? 'context' : null,
    !mode ? 'mode' : null,
  ].filter(Boolean)

  if (missingFields.length > 0) {
    throw new Error(
      `Could not derive a complete seed. Missing fields: ${missingFields.join(', ')}.`,
    )
  }

  return {
    raw: '',
    grade: grade!,
    subject: subject!,
    topic: topic!,
    language: language!,
    context: context!,
    mode: mode!,
  }
}

function applyOverrides(seed: SeedPayload, overrides: Partial<SeedPayload> = {}) {
  const mergedSeed: SeedPayload = {
    raw: '',
    grade: overrides.grade ? normalizeGrade(overrides.grade) : seed.grade,
    subject: overrides.subject ? normalizeSubject(overrides.subject) : seed.subject,
    topic: overrides.topic ? normalizeTopic(overrides.topic) : seed.topic,
    language: overrides.language ? toDisplayCase(overrides.language) : seed.language,
    context: overrides.context ? toDisplayCase(overrides.context) : seed.context,
    mode: overrides.mode ? normalizeMode(overrides.mode) : seed.mode,
  }

  return {
    ...mergedSeed,
    raw: formatCanonicalSeed(mergedSeed),
  }
}

function normalizeFieldKey(value: string) {
  return FIELD_ALIASES[value.trim().toLowerCase()] ?? null
}

function normalizeGrade(value: string) {
  const normalized = value.trim().replace(/^g/i, '')

  if (!/^\d+$/.test(normalized)) {
    throw new Error('Grade must be digits or G<digits>.')
  }

  return normalized
}

function normalizeSubject(value: string) {
  return value.trim().toLowerCase()
}

function normalizeTopic(value: string) {
  return sanitizeTopic(value).toLowerCase()
}

function normalizeMode(value: string) {
  return value.trim().toLowerCase()
}

function sanitizeTopic(value: string) {
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}


function toDisplayCase(value: string) {
  return value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}
