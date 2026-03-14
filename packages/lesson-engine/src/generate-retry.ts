import { buildFallbackRetryResponse } from "./fallback.js";
import { OllamaClient, OllamaUnavailableError } from "./ollama-client.js";
import { buildRetryPrompt, buildRetryRepairPrompt, RETRY_RESPONSE_SCHEMA } from "./prompts.js";
import type { Lesson, LessonEngineConfig, RetryDraft, RetryRequest, RetryResponse, ValidationIssue } from "./types.js";
import { extractJsonObject, normalizeRetryDraft, tryValidateRetryDraft } from "./validate.js";

export class RetryGenerationError extends Error {
  readonly issues: ValidationIssue[];
  readonly rawText: string;

  constructor(message: string, issues: ValidationIssue[] = [], rawText = "") {
    super(message);
    this.name = "RetryGenerationError";
    this.issues = issues;
    this.rawText = rawText;
  }
}

function validateRetryDraft(candidate: unknown): RetryDraft {
  const normalizedCandidate = normalizeRetryDraft(candidate);
  const result = tryValidateRetryDraft(normalizedCandidate);

  if (!result.ok) {
    throw new RetryGenerationError("Model output did not match the retry schema.", result.issues);
  }

  return result.value;
}

async function callForRetry(
  input: RetryRequest,
  lesson: Lesson,
  client: OllamaClient,
  config: LessonEngineConfig,
  prompt: string
): Promise<RetryResponse> {
  const response = await client.generateText({
    prompt,
    format: RETRY_RESPONSE_SCHEMA,
    numPredict: config.retryMaxTokens
  });

  try {
    const parsed = extractJsonObject(response.text);
    const draft = validateRetryDraft(parsed);

    return {
      lessonId: input.lessonId,
      retry_explanation: draft.retry_explanation,
      coaching_tip: draft.coaching_tip
    };
  } catch (error) {
    if (error instanceof RetryGenerationError) {
      throw new RetryGenerationError(error.message, error.issues, response.text);
    }

    throw new RetryGenerationError(
      error instanceof Error ? error.message : "Model output was not valid JSON.",
      [],
      response.text
    );
  }
}

export async function generateRetryExplanationWithClient(
  input: RetryRequest,
  lesson: Lesson,
  client: OllamaClient,
  config: LessonEngineConfig
): Promise<RetryResponse> {
  if (!lesson.quiz.some((question) => question.id === input.questionId)) {
    throw new Error(`Question ${input.questionId} was not found in lesson ${lesson.lesson_id}`);
  }

  const initialPrompt = buildRetryPrompt(input, lesson);

  try {
    return await callForRetry(input, lesson, client, config, initialPrompt);
  } catch (error) {
    if (error instanceof OllamaUnavailableError) {
      if (config.enableFallback) {
        return buildFallbackRetryResponse(input, lesson);
      }

      throw error;
    }

    if (!(error instanceof RetryGenerationError)) {
      throw error;
    }

    try {
      const repairPrompt = buildRetryRepairPrompt(input, lesson, error.rawText, error.issues);
      return await callForRetry(input, lesson, client, config, repairPrompt);
    } catch (retryError) {
      if (config.enableFallback) {
        return buildFallbackRetryResponse(input, lesson);
      }

      throw retryError;
    }
  }
}
