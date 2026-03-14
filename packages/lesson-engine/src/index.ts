import { buildFallbackLesson, buildFallbackRetryResponse, DEFAULT_FALLBACK_LESSON_PATH } from "./fallback.js";
import { generateLessonWithClient } from "./generate-lesson.js";
import { generateRetryExplanationWithClient } from "./generate-retry.js";
import { OllamaClient } from "./ollama-client.js";
import type {
  Lesson,
  LessonEngine,
  LessonEngineConfig,
  LessonGenerationInput,
  PublicLessonEngineConfig,
  RetryRequest,
  SeedPayload,
} from "./types.js";
import { loadLessonSchema, validateLesson } from "./validate.js";

function readNumberEnv(name: string, fallback: number): number {
  const rawValue = process.env[name];
  if (!rawValue) {
    return fallback;
  }

  const parsed = Number(rawValue);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function resolveConfig(overrides: Partial<LessonEngineConfig> = {}): LessonEngineConfig {
  return {
    ollamaBaseUrl: overrides.ollamaBaseUrl ?? process.env.OLLAMA_BASE_URL?.trim() ?? "http://127.0.0.1:11434",
    model: overrides.model ?? process.env.OLLAMA_MODEL?.trim() ?? "gemma3:4b",
    temperature: overrides.temperature ?? readNumberEnv("OLLAMA_TEMPERATURE", 0.15),
    lessonMaxTokens: overrides.lessonMaxTokens ?? readNumberEnv("OLLAMA_LESSON_MAX_TOKENS", 2600),
    retryMaxTokens: overrides.retryMaxTokens ?? readNumberEnv("OLLAMA_RETRY_MAX_TOKENS", 220),
    requestTimeoutMs: overrides.requestTimeoutMs ?? readNumberEnv("OLLAMA_REQUEST_TIMEOUT_MS", 120_000),
    fallbackLessonPath: overrides.fallbackLessonPath ?? DEFAULT_FALLBACK_LESSON_PATH,
    fallbackModelLabel: overrides.fallbackModelLabel ?? "grounded-fallback",
    enableFallback: overrides.enableFallback ?? process.env.LESSON_ENGINE_ENABLE_FALLBACK !== "false",
    fetchImpl: overrides.fetchImpl ?? fetch
  };
}

function toPublicConfig(config: LessonEngineConfig): PublicLessonEngineConfig {
  return {
    ollamaBaseUrl: config.ollamaBaseUrl,
    model: config.model,
    temperature: config.temperature,
    lessonMaxTokens: config.lessonMaxTokens,
    retryMaxTokens: config.retryMaxTokens,
    requestTimeoutMs: config.requestTimeoutMs,
    fallbackLessonPath: config.fallbackLessonPath,
    fallbackModelLabel: config.fallbackModelLabel,
    enableFallback: config.enableFallback
  };
}

export function createLessonEngine(overrides: Partial<LessonEngineConfig> = {}): LessonEngine {
  const config = resolveConfig(overrides);
  const client = new OllamaClient(config);
  const normalizeGenerationInput = (
    input: LessonGenerationInput | SeedPayload
  ): LessonGenerationInput => ("seed" in input ? input : { seed: input, guidance: null });

  return {
    config: Object.freeze(toPublicConfig(config)),
    generateLesson: async (input) =>
      generateLessonWithClient(normalizeGenerationInput(input), client, config),
    generateRetryExplanation: async (input: RetryRequest, lesson) =>
      generateRetryExplanationWithClient(input, lesson, client, config)
  };
}

const defaultEngine = createLessonEngine();

export const generateLesson = (input: LessonGenerationInput | SeedPayload) =>
  defaultEngine.generateLesson(input);
export const generateRetryExplanation = (input: RetryRequest, lesson: Lesson) =>
  defaultEngine.generateRetryExplanation(input, lesson);

export type {
  JsonRecord,
  Lesson,
  LessonEngine,
  LessonEngineConfig,
  PublicLessonEngineConfig,
  QuizQuestion,
  RetryDraft,
  RetryRequest,
  RetryResponse,
  SeedPayload,
  ValidationIssue,
  VocabularyItem
} from "./types.js";

export { buildFallbackLesson, buildFallbackRetryResponse, DEFAULT_FALLBACK_LESSON_PATH, loadLessonSchema, validateLesson };
