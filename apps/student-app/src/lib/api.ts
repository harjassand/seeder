import { buildFixtureLesson, buildFixtureRetryResponse } from './fixture'
import { parseSeedString } from './seed'
import type {
  ApiSource,
  Lesson,
  RetryRequest,
  RetryResponse,
  SeedGuidance,
  SeedPayload,
} from './types'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')
const ENABLE_FIXTURE_FALLBACK =
  import.meta.env.VITE_ENABLE_FIXTURE_FALLBACK !== 'false'

type ApiResult<T> = {
  source: ApiSource
  response: T
}

type HealthResponse = {
  ok: boolean
}

type ParseSeedResponse = {
  seed: SeedPayload
}

type GenerateLessonResponse = {
  lesson: Lesson
}

export async function checkHealth() {
  try {
    const { response } = await requestJson<HealthResponse>('/api/health')

    return response.ok === true
  } catch {
    return false
  }
}

export async function parseSeed(seed: string) {
  try {
    const { response } = await requestJson<ParseSeedResponse>('/api/parse-seed', {
      body: JSON.stringify({ seed }),
      headers: {
        'Content-Type': 'application/json',
      },
      method: 'POST',
    })

    return {
      seed: response.seed,
      source: 'bridge' as const,
    }
  } catch (error) {
    if (!ENABLE_FIXTURE_FALLBACK) {
      throw toError(error, 'Bridge parsing failed.')
    }

    return {
      seed: parseSeedString(seed),
      source: 'fixture' as const,
    }
  }
}

export async function generateLesson({
  seed,
  guidance,
}: {
  seed: string
  guidance?: SeedGuidance | null
}) {
  try {
    const { response } = await requestJson<GenerateLessonResponse>(
      '/api/generate-lesson',
      {
        body: JSON.stringify({
          seed,
          ...(guidance ? { guidance } : {}),
        }),
        headers: {
          'Content-Type': 'application/json',
        },
        method: 'POST',
      },
    )

    return {
      lesson: validateLessonShape(response.lesson),
      source: 'bridge' as const,
    }
  } catch (error) {
    if (!ENABLE_FIXTURE_FALLBACK) {
      throw toError(error, 'Lesson generation failed.')
    }

    return {
      lesson: buildFixtureLesson(seed, guidance),
      source: 'fixture' as const,
    }
  }
}

export async function retryExplanation(request: RetryRequest, lesson: Lesson) {
  try {
    const { response } = await requestJson<RetryResponse>(
      '/api/retry-explanation',
      {
        body: JSON.stringify(request),
        headers: {
          'Content-Type': 'application/json',
        },
        method: 'POST',
      },
    )

    return {
      response,
      source: 'bridge' as const,
    }
  } catch (error) {
    if (!ENABLE_FIXTURE_FALLBACK) {
      throw toError(error, 'Retry explanation failed.')
    }

    return {
      response: buildFixtureRetryResponse(request, lesson),
      source: 'fixture' as const,
    }
  }
}

async function requestJson<T>(
  path: string,
  init?: RequestInit,
): Promise<ApiResult<T>> {
  const response = await fetch(`${API_BASE_URL}${path}`, init)

  if (!response.ok) {
    const message = await getResponseMessage(response)
    throw new Error(message)
  }

  return {
    response: (await response.json()) as T,
    source: 'bridge',
  }
}

async function getResponseMessage(response: Response) {
  try {
    const body = (await response.json()) as {
      error?: string | { message?: string }
      message?: string
    }

    if (typeof body.error === 'string') {
      return body.error
    }

    if (body.error && typeof body.error === 'object' && typeof body.error.message === 'string') {
      return body.error.message
    }

    return body.message ?? `Request failed with ${response.status}.`
  } catch {
    return `Request failed with ${response.status}.`
  }
}

function toError(error: unknown, fallbackMessage: string) {
  return error instanceof Error ? error : new Error(fallbackMessage)
}

function validateLessonShape(lesson: Lesson) {
  if (lesson.schema_version !== '1.0') {
    throw new Error('Bridge returned an unsupported lesson schema version.')
  }

  if (
    lesson.lesson_sections?.length !== 3 ||
    lesson.key_takeaways?.length !== 3 ||
    lesson.worked_examples?.length !== 2 ||
    lesson.guided_practice?.length !== 3 ||
    lesson.vocabulary.length !== 3 ||
    lesson.examples.length !== 3 ||
    lesson.quiz.length !== 5 ||
    lesson.quiz.some((item) => item.options.length !== 4)
  ) {
    throw new Error('Bridge returned a lesson that does not match the frozen contract.')
  }

  return lesson
}
