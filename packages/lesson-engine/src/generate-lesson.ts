import { buildFallbackLesson } from "./fallback.js";
import { OllamaClient, OllamaUnavailableError } from "./ollama-client.js";
import {
  buildGroundedLessonCorePrompt,
  buildGroundedLessonPracticePrompt,
  buildGroundedLessonQuizPrompt,
  buildGroundedStageRepairPrompt,
  buildLessonPrompt,
  buildLessonRepairPrompt
} from "./prompts.js";
import type {
  GuidedPracticeItem,
  Lesson,
  LessonSection,
  LessonEngineConfig,
  LessonGenerationInput,
  SeedGuidance,
  SeedPayload,
  ValidationIssue,
  VocabularyItem,
  WorkedExample
} from "./types.js";
import { extractJsonObject, normalizeLessonCandidate, tryValidateLesson } from "./validate.js";
import { isRecord, normalizeText, normalizeTextList } from "./utils.js";

export class LessonGenerationError extends Error {
  readonly issues: ValidationIssue[];
  readonly rawText: string;

  constructor(message: string, issues: ValidationIssue[] = [], rawText = "") {
    super(message);
    this.name = "LessonGenerationError";
    this.issues = issues;
    this.rawText = rawText;
  }
}

function debugLessonEngine(...parts: unknown[]) {
  if (process.env.LESSON_ENGINE_DEBUG !== "true") {
    return;
  }

  console.log("[lesson-engine]", ...parts);
}

function fallbackModelName(config: LessonEngineConfig): string {
  return `${config.model} (${config.fallbackModelLabel})`;
}

type LessonCoreDraft = {
  lesson_title?: string;
  hook?: string;
  explanation?: string;
  lesson_sections?: Lesson["lesson_sections"];
  key_takeaways?: Lesson["key_takeaways"];
  vocabulary?: VocabularyItem[];
  examples?: string[];
  retry_explanation?: string;
};

type LessonPracticeDraft = {
  worked_examples?: WorkedExample[];
  guided_practice?: GuidedPracticeItem[];
};

type LessonQuizDraft = {
  quiz?: Lesson["quiz"];
};

function validateModelLesson(
  candidate: unknown,
  seed: SeedPayload,
  modelName: string,
  guidance?: SeedGuidance | null,
): Lesson {
  const normalizedCandidate = normalizeLessonCandidate(
    candidate,
    seed,
    modelName,
    guidance ?? undefined,
  );
  const result = tryValidateLesson(normalizedCandidate);

  if (!result.ok) {
    throw new LessonGenerationError("Model output did not match the lesson schema.", result.issues);
  }

  const groundingIssues = guidance ? collectGroundingIssues(result.value, guidance) : [];

  if (groundingIssues.length > 0) {
    throw new LessonGenerationError("Model output was too generic or drifted from the grounding packet.", groundingIssues);
  }

  return result.value;
}

async function callForLesson(
  client: OllamaClient,
  input: LessonGenerationInput,
  config: LessonEngineConfig,
  prompt: string
): Promise<{ lesson: Lesson; rawText: string }> {
  const response = await client.generateText({
    prompt,
    numPredict: config.lessonMaxTokens
  });

  try {
    const parsed = extractJsonObject(response.text);

    return {
      lesson: validateModelLesson(parsed, input.seed, config.model, input.guidance),
      rawText: response.text
    };
  } catch (error) {
    if (error instanceof LessonGenerationError) {
      throw new LessonGenerationError(error.message, error.issues, response.text);
    }

    throw new LessonGenerationError(
      error instanceof Error ? error.message : "Model output was not valid JSON.",
      [],
      response.text
    );
  }
}

function collectStageIssues(
  candidate: unknown,
  requiredKeys: string[],
  keyValidators: Array<(record: Record<string, unknown>) => ValidationIssue[]>
): ValidationIssue[] {
  if (!isRecord(candidate)) {
    return [
      {
        path: "/",
        message: "must be an object"
      }
    ];
  }

  const issues: ValidationIssue[] = [];

  for (const key of requiredKeys) {
    if (!(key in candidate)) {
      issues.push({
        path: `/${key}`,
        message: "is required"
      });
    }
  }

  for (const validator of keyValidators) {
    issues.push(...validator(candidate));
  }

  return issues;
}

function extractCoreDraft(candidate: unknown): LessonCoreDraft {
  if (!isRecord(candidate)) {
    return {};
  }

  const draft: LessonCoreDraft = {};
  const explanationParagraphs = normalizeTextList(candidate.explanation_paragraphs).filter(Boolean);

  if (typeof candidate.lesson_title === "string") {
    draft.lesson_title = normalizeText(candidate.lesson_title);
  }

  if (typeof candidate.hook === "string") {
    draft.hook = normalizeText(candidate.hook);
  }

  if (typeof candidate.explanation === "string") {
    draft.explanation = normalizeText(candidate.explanation);
  } else if (explanationParagraphs.length > 0) {
    draft.explanation = explanationParagraphs.join("\n\n");
  }

  if (Array.isArray(candidate.lesson_sections)) {
    draft.lesson_sections = candidate.lesson_sections
      .filter((entry) => isRecord(entry))
      .map((entry) => ({
        title: normalizeText(entry.title ?? entry.section_title ?? entry.heading),
        body: normalizeText(entry.body ?? entry.content ?? entry.explanation)
      }))
      .filter((entry) => entry.title || entry.body);
  }

  if (Array.isArray(candidate.key_takeaways)) {
    draft.key_takeaways = normalizeTextList(candidate.key_takeaways).filter(Boolean);
  }

  if (Array.isArray(candidate.vocabulary)) {
    draft.vocabulary = candidate.vocabulary
      .filter((entry) => isRecord(entry))
      .map((entry) => ({
        word: normalizeText(entry.word ?? entry.term),
        definition: normalizeText(entry.definition ?? entry.meaning)
      }))
      .filter((entry) => entry.word || entry.definition);
  }

  if (Array.isArray(candidate.examples)) {
    draft.examples = normalizeTextList(candidate.examples).filter(Boolean);
  }

  if (typeof candidate.retry_explanation === "string") {
    draft.retry_explanation = normalizeText(candidate.retry_explanation);
  }

  return draft;
}

function extractPracticeDraft(candidate: unknown): LessonPracticeDraft {
  if (!isRecord(candidate)) {
    return {};
  }

  const draft: LessonPracticeDraft = {};

  if (Array.isArray(candidate.worked_examples)) {
    draft.worked_examples = candidate.worked_examples
      .filter((entry) => isRecord(entry))
      .map((entry, index) => ({
        title: normalizeText(entry.title) || `Worked example ${index + 1}`,
        walkthrough: normalizeText(entry.walkthrough ?? entry.explanation),
        check_question: normalizeText(entry.check_question ?? entry.checkQuestion ?? entry.question),
        answer: normalizeText(entry.answer ?? entry.sample_answer ?? entry.expected_answer)
      }))
      .filter((entry) => entry.title || entry.walkthrough || entry.check_question || entry.answer);
  }

  if (Array.isArray(candidate.guided_practice)) {
    draft.guided_practice = candidate.guided_practice
      .filter((entry) => isRecord(entry))
      .map((entry, index) => ({
        id: normalizeText(entry.id) || `gp${index + 1}`,
        prompt: normalizeText(entry.prompt ?? entry.question),
        hint: normalizeText(entry.hint ?? entry.coaching_tip),
        expected_answer: normalizeText(entry.expected_answer ?? entry.answer ?? entry.sample_answer)
      }))
      .filter((entry) => entry.prompt || entry.hint || entry.expected_answer);
  }

  return draft;
}

function extractQuizDraft(candidate: unknown): LessonQuizDraft {
  if (!isRecord(candidate)) {
    return {};
  }

  const draft: LessonQuizDraft = {};

  if (Array.isArray(candidate.quiz)) {
    draft.quiz = candidate.quiz
      .filter((entry) => isRecord(entry))
      .map((entry, index) => ({
        id: normalizeText(entry.id ?? entry.qid) || `q${index + 1}`,
        question: normalizeText(entry.question),
        options: normalizeTextList(entry.options).filter(Boolean),
        answer: normalizeText(entry.answer),
        explanation: normalizeText(entry.explanation)
      }))
      .filter((entry) => entry.question || entry.options.length > 0 || entry.answer || entry.explanation);
  }

  return draft;
}

function buildStageModelName(config: LessonEngineConfig, usedStages: string[]): string {
  if (usedStages.length === 0) {
    return fallbackModelName(config);
  }

  if (usedStages.length === 3) {
    return `${config.model} (staged)`;
  }

  return `${config.model} (staged+grounded)`;
}

function validateCoreDraft(candidate: unknown): ValidationIssue[] {
  const draft = extractCoreDraft(candidate);

  return collectStageIssues(candidate, [
    "lesson_title",
    "hook",
    "lesson_sections",
    "key_takeaways",
    "vocabulary",
    "examples",
    "retry_explanation"
  ], [
    (record) =>
      typeof record.lesson_title === "string" &&
      typeof record.hook === "string" &&
      (typeof record.explanation === "string" || Array.isArray(record.explanation_paragraphs))
        ? []
        : [
            {
              path: "/lesson_title",
              message: "core draft is missing required narrative fields"
            }
          ],
    () =>
      draft.explanation &&
      (draft.lesson_sections?.length ?? 0) >= 3 &&
      (draft.key_takeaways?.length ?? 0) >= 3 &&
      (draft.vocabulary?.length ?? 0) >= 3 &&
      (draft.examples?.length ?? 0) >= 3
        ? []
        : [
            {
              path: "/lesson_sections",
              message: "core draft is missing required teaching arrays"
            }
          ]
  ]);
}

function validatePracticeDraft(candidate: unknown): ValidationIssue[] {
  const draft = extractPracticeDraft(candidate);

  return collectStageIssues(candidate, ["worked_examples", "guided_practice"], [
    () =>
      (draft.worked_examples?.length ?? 0) >= 2 && (draft.guided_practice?.length ?? 0) >= 3
        ? []
        : [
            {
              path: "/worked_examples",
              message: "practice draft is missing worked_examples or guided_practice"
            }
          ]
  ]);
}

function validateQuizDraft(candidate: unknown): ValidationIssue[] {
  const draft = extractQuizDraft(candidate);

  return collectStageIssues(candidate, ["quiz"], [
    () =>
      (draft.quiz?.length ?? 0) >= 5
        ? []
        : [
            {
              path: "/quiz",
              message: "quiz draft is missing quiz items"
            }
          ]
  ]);
}

function scoreTextAgainstGuidance(value: string, guidance: SeedGuidance, seed: SeedPayload): number {
  const keywordSet = buildKeywordSet(seed, guidance);
  return countKeywordHits(value, keywordSet);
}

function shouldUseCoreDraft(draft: LessonCoreDraft | null, seed: SeedPayload, guidance: SeedGuidance): boolean {
  if (!draft?.lesson_title || !draft.explanation || !draft.lesson_sections?.length) {
    return false;
  }

  const text = [
    draft.lesson_title,
    draft.hook,
    draft.explanation,
    ...(draft.lesson_sections ?? []).flatMap((section) => [section.title, section.body]),
    ...(draft.examples ?? [])
  ].join(" ");

  return (
    !/\b(syllabus packet|source document|grounding packet|source guidance)\b/i.test(text) &&
    scoreTextAgainstGuidance(text, guidance, seed) >= 4
  );
}

function buildCoreContextFromLesson(lesson: Lesson): {
  lesson_title: string;
  explanation: string;
  lesson_sections: LessonSection[];
  examples: string[];
  key_takeaways: string[];
} {
  const context: {
    lesson_title: string;
    explanation: string;
    lesson_sections: LessonSection[];
    examples: string[];
    key_takeaways: string[];
  } = {
    lesson_title: lesson.lesson_title,
    explanation: lesson.explanation,
    lesson_sections: lesson.lesson_sections ?? [],
    examples: lesson.examples,
    key_takeaways: lesson.key_takeaways ?? []
  };

  return context;
}

function buildCoreContextFromDraft(
  draft: LessonCoreDraft,
  baselineLesson: Lesson
): {
  lesson_title: string;
  explanation: string;
  lesson_sections: LessonSection[];
  examples: string[];
  key_takeaways: string[];
} {
  const context: {
    lesson_title: string;
    explanation: string;
    lesson_sections: LessonSection[];
    examples: string[];
    key_takeaways: string[];
  } = {
    lesson_title: draft.lesson_title ?? baselineLesson.lesson_title,
    explanation: draft.explanation ?? baselineLesson.explanation,
    lesson_sections: draft.lesson_sections ?? baselineLesson.lesson_sections ?? [],
    examples: draft.examples ?? baselineLesson.examples,
    key_takeaways: draft.key_takeaways ?? baselineLesson.key_takeaways ?? []
  };

  return context;
}

function buildGroundedAssembledCandidate(
  baselineLesson: Lesson,
  coreDraft: LessonCoreDraft | null,
  practiceDraft: LessonPracticeDraft | null,
  quizDraft: LessonQuizDraft | null,
  seed: SeedPayload,
  guidance: SeedGuidance
) {
  const useCoreExamples =
    (coreDraft?.examples?.length ?? 0) >= 3 &&
    scoreTextAgainstGuidance(coreDraft?.examples?.join(" ") ?? "", guidance, seed) >= 3;

  return {
    ...baselineLesson,
    ...(coreDraft?.lesson_title ? { lesson_title: coreDraft.lesson_title } : {}),
    ...(coreDraft?.hook ? { hook: coreDraft.hook } : {}),
    ...(coreDraft?.explanation ? { explanation: coreDraft.explanation } : {}),
    ...(coreDraft?.lesson_sections?.length ? { lesson_sections: coreDraft.lesson_sections } : {}),
    ...(coreDraft?.key_takeaways?.length ? { key_takeaways: coreDraft.key_takeaways } : {}),
    ...(coreDraft?.vocabulary?.length ? { vocabulary: coreDraft.vocabulary } : {}),
    ...(useCoreExamples && coreDraft?.examples ? { examples: coreDraft.examples } : {}),
    ...(coreDraft?.retry_explanation ? { retry_explanation: coreDraft.retry_explanation } : {}),
    ...(practiceDraft?.worked_examples?.length ? { worked_examples: practiceDraft.worked_examples } : {}),
    ...(practiceDraft?.guided_practice?.length ? { guided_practice: practiceDraft.guided_practice } : {}),
    ...(quizDraft?.quiz?.length ? { quiz: quizDraft.quiz } : {})
  };
}

function shouldUsePracticeDraft(
  draft: LessonPracticeDraft | null,
  seed: SeedPayload,
  guidance: SeedGuidance
): boolean {
  if (!draft?.worked_examples?.length || !draft.guided_practice?.length) {
    return false;
  }

  const text = [
    ...draft.worked_examples.flatMap((example) => [
      example.title,
      example.walkthrough,
      example.check_question,
      example.answer
    ]),
    ...draft.guided_practice.flatMap((item) => [
      item.prompt,
      item.hint,
      item.expected_answer
    ])
  ].join(" ");

  return scoreTextAgainstGuidance(text, guidance, seed) >= 3;
}

function shouldUseQuizDraft(
  draft: LessonQuizDraft | null,
  seed: SeedPayload,
  guidance: SeedGuidance
): boolean {
  if (!draft?.quiz?.length) {
    return false;
  }

  return draft.quiz.every((question) =>
    scoreTextAgainstGuidance(
      [question.question, ...question.options, question.answer, question.explanation].join(" "),
      guidance,
      seed
    ) >= 2
  );
}

async function callStageDraft<T>(
  client: OllamaClient,
  prompt: string,
  numPredict: number,
  timeoutMs: number,
  extractDraft: (candidate: unknown) => T,
  validateDraft: (candidate: unknown) => ValidationIssue[],
  stageName: string
): Promise<T> {
  const response = await client.generateText({
    prompt,
    numPredict,
    timeoutMs
  });

  let parsed: unknown;
  let issues: ValidationIssue[];

  try {
    parsed = extractJsonObject(response.text);
    issues = validateDraft(parsed);
  } catch (error) {
    issues = [
      {
        path: "/",
        message:
          error instanceof Error ? error.message : `${stageName} output was not valid JSON.`
      }
    ];
  }

  if (issues.length === 0) {
    return extractDraft(parsed);
  }

  try {
    const repairResponse = await client.generateText({
      prompt: buildGroundedStageRepairPrompt(stageName, prompt, response.text, issues),
      numPredict,
      timeoutMs
    });
    const repairedParsed = extractJsonObject(repairResponse.text);
    const repairIssues = validateDraft(repairedParsed);

    if (repairIssues.length > 0) {
      throw new LessonGenerationError(
        `${stageName} output did not match the expected shape.`,
        repairIssues,
        repairResponse.text
      );
    }

    return extractDraft(repairedParsed);
  } catch (error) {
    if (error instanceof LessonGenerationError) {
      throw error;
    }

    throw new LessonGenerationError(
      error instanceof Error ? error.message : `${stageName} output was not valid JSON.`,
      issues,
      response.text
    );
  }
}

async function generateGroundedLessonWithStages(
  input: LessonGenerationInput,
  client: OllamaClient,
  config: LessonEngineConfig
): Promise<Lesson> {
  const baselineLesson = buildFallbackLesson(input, fallbackModelName(config), config.fallbackLessonPath);
  const stageTimeoutMs = Math.min(config.requestTimeoutMs, 60_000);
  const usedStages: string[] = [];
  let coreDraft: LessonCoreDraft | null = null;
  let practiceDraft: LessonPracticeDraft | null = null;
  let quizDraft: LessonQuizDraft | null = null;

  try {
    const candidate = await callStageDraft(
      client,
      buildGroundedLessonCorePrompt(input.seed, input.guidance!),
      Math.max(700, Math.floor(config.lessonMaxTokens * 0.42)),
      stageTimeoutMs,
      extractCoreDraft,
      validateCoreDraft,
      "grounded core lesson"
    );

    if (shouldUseCoreDraft(candidate, input.seed, input.guidance!)) {
      coreDraft = candidate;
      usedStages.push("core");
      debugLessonEngine("accepted core stage", {
        lessonTitle: candidate.lesson_title,
        exampleCount: candidate.examples?.length ?? 0
      });
    } else {
      debugLessonEngine("rejected core stage", {
        lessonTitle: candidate.lesson_title,
        sectionCount: candidate.lesson_sections?.length ?? 0,
        exampleCount: candidate.examples?.length ?? 0
      });
    }
  } catch (error) {
    debugLessonEngine("core stage failed", error instanceof Error ? error.message : error);
    coreDraft = null;
  }

  try {
    const candidate = await callStageDraft(
      client,
      buildGroundedLessonPracticePrompt(
        input.seed,
        input.guidance!,
        coreDraft ? buildCoreContextFromDraft(coreDraft, baselineLesson) : buildCoreContextFromLesson(baselineLesson)
      ),
      Math.max(500, Math.floor(config.lessonMaxTokens * 0.22)),
      stageTimeoutMs,
      extractPracticeDraft,
      validatePracticeDraft,
      "grounded lesson practice"
    );

    if (shouldUsePracticeDraft(candidate, input.seed, input.guidance!)) {
      practiceDraft = candidate;
      usedStages.push("practice");
      debugLessonEngine("accepted practice stage", {
        workedExamples: candidate.worked_examples?.length ?? 0,
        guidedPractice: candidate.guided_practice?.length ?? 0
      });
    } else {
      debugLessonEngine("rejected practice stage", {
        workedExamples: candidate.worked_examples?.length ?? 0,
        guidedPractice: candidate.guided_practice?.length ?? 0
      });
    }
  } catch (error) {
    debugLessonEngine("practice stage failed", error instanceof Error ? error.message : error);
    practiceDraft = null;
  }

  try {
    const candidate = await callStageDraft(
      client,
      buildGroundedLessonQuizPrompt(
        input.seed,
        input.guidance!,
        coreDraft ? buildCoreContextFromDraft(coreDraft, baselineLesson) : buildCoreContextFromLesson(baselineLesson)
      ),
      Math.max(650, Math.floor(config.lessonMaxTokens * 0.28)),
      stageTimeoutMs,
      extractQuizDraft,
      validateQuizDraft,
      "grounded lesson quiz"
    );

    if (shouldUseQuizDraft(candidate, input.seed, input.guidance!)) {
      quizDraft = candidate;
      usedStages.push("quiz");
      debugLessonEngine("accepted quiz stage", {
        quizCount: candidate.quiz?.length ?? 0
      });
    } else {
      debugLessonEngine("rejected quiz stage", {
        quizCount: candidate.quiz?.length ?? 0
      });
    }
  } catch (error) {
    debugLessonEngine("quiz stage failed", error instanceof Error ? error.message : error);
    quizDraft = null;
  }

  if (usedStages.length === 0) {
    debugLessonEngine("no model stages accepted; returning grounded baseline");
    return baselineLesson;
  }

  const assembledCandidate = buildGroundedAssembledCandidate(
    baselineLesson,
    coreDraft,
    practiceDraft,
    quizDraft,
    input.seed,
    input.guidance!
  );

  const modelName = buildStageModelName(config, usedStages);
  debugLessonEngine("assembled staged lesson", {
    modelName,
    usedStages,
    lessonTitle: assembledCandidate.lesson_title
  });

  try {
    return validateModelLesson(assembledCandidate, input.seed, modelName, input.guidance);
  } catch (error) {
    if (error instanceof LessonGenerationError) {
      debugLessonEngine("assembled staged lesson rejected", error.issues);
    } else {
      debugLessonEngine("assembled staged lesson rejected", error);
    }
    return baselineLesson;
  }
}

export async function generateLessonWithClient(
  input: LessonGenerationInput,
  client: OllamaClient,
  config: LessonEngineConfig
): Promise<Lesson> {
  if (input.guidance) {
    try {
      return await generateGroundedLessonWithStages(input, client, config);
    } catch (error) {
      if (error instanceof OllamaUnavailableError) {
        if (config.enableFallback) {
          return buildFallbackLesson(input, fallbackModelName(config), config.fallbackLessonPath);
        }

        throw error;
      }

      if (config.enableFallback) {
        return buildFallbackLesson(input, fallbackModelName(config), config.fallbackLessonPath);
      }

      throw error;
    }
  }

  const initialPrompt = buildLessonPrompt(input.seed, config.model, input.guidance);

  try {
    const firstAttempt = await callForLesson(client, input, config, initialPrompt);
    return firstAttempt.lesson;
  } catch (error) {
    if (error instanceof OllamaUnavailableError) {
      if (config.enableFallback) {
        return buildFallbackLesson(input, fallbackModelName(config), config.fallbackLessonPath);
      }

      throw error;
    }

    if (!(error instanceof LessonGenerationError)) {
      throw error;
    }

    try {
      const repairPrompt = buildLessonRepairPrompt(
        input.seed,
        config.model,
        error.rawText,
        error.issues,
        input.guidance,
      );
      const secondAttempt = await callForLesson(client, input, config, repairPrompt);
      return secondAttempt.lesson;
    } catch (retryError) {
      if (config.enableFallback) {
        return buildFallbackLesson(input, fallbackModelName(config), config.fallbackLessonPath);
      }

      throw retryError;
    }
  }
}

function collectGroundingIssues(lesson: Lesson, guidance: SeedGuidance): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const keywordSet = buildKeywordSet(lesson.seed, guidance);
  const exampleTexts = lesson.examples.join(" ");
  const workedExampleTexts = (lesson.worked_examples ?? [])
    .flatMap((example) => [example.title, example.walkthrough, example.check_question, example.answer])
    .join(" ");
  const guidedPracticeTexts = (lesson.guided_practice ?? [])
    .flatMap((item) => [item.prompt, item.hint, item.expected_answer])
    .join(" ");
  const explanationText = [
    lesson.lesson_title,
    lesson.hook,
    lesson.explanation,
    ...(lesson.lesson_sections ?? []).flatMap((section) => [section.title, section.body]),
  ].join(" ");
  const metaLanguagePattern = /\b(syllabus packet|grounding packet|source packet|source guidance)\b/i;

  if (countKeywordHits(explanationText, keywordSet) < 4) {
    issues.push({
      path: "/explanation",
      message: "Explanation is not grounded strongly enough in the focus topic."
    });
  }

  if (countKeywordHits(exampleTexts, keywordSet) < 3) {
    issues.push({
      path: "/examples",
      message: "Examples are too generic for the source guidance."
    });
  }

  if ((lesson.worked_examples?.length ?? 0) > 0 && countKeywordHits(workedExampleTexts, keywordSet) < 3) {
    issues.push({
      path: "/worked_examples",
      message: "Worked examples are too generic for the source guidance."
    });
  }

  if ((lesson.guided_practice?.length ?? 0) > 0 && countKeywordHits(guidedPracticeTexts, keywordSet) < 3) {
    issues.push({
      path: "/guided_practice",
      message: "Guided practice does not stay grounded in the source packet."
    });
  }

  if (metaLanguagePattern.test([explanationText, workedExampleTexts, guidedPracticeTexts].join(" "))) {
    issues.push({
      path: "/explanation",
      message: "Lesson talks about the syllabus packet instead of teaching the concept."
    });
  }

  lesson.quiz.forEach((question, index) => {
    const questionText = [
      question.question,
      ...question.options,
      question.answer,
      question.explanation,
    ].join(" ");

    if (countKeywordHits(questionText, keywordSet) < 2) {
      issues.push({
        path: `/quiz/${index}`,
        message: "Quiz item is too generic or drifts away from the grounded topic."
      });
    }
  });

  return issues;
}

function buildKeywordSet(seed: SeedPayload, guidance: SeedGuidance) {
  const stopWords = new Set([
    "about",
    "after",
    "again",
    "also",
    "because",
    "could",
    "their",
    "there",
    "these",
    "those",
    "through",
    "using",
    "which",
    "would",
    "local",
    "examples",
    "lesson",
    "students",
    "student",
    "focus",
    "summary",
    "topic",
    "grade",
    "subject",
    "context",
  ]);

  return new Set(
    [
      seed.topic,
      seed.subject,
      guidance.focus_heading,
      guidance.focus_summary,
      guidance.source_excerpt,
      ...guidance.learning_goals,
      ...guidance.reference_points,
    ]
      .join(" ")
      .toLowerCase()
      .split(/[^a-z0-9]+/i)
      .filter((token) => token.length >= 4)
      .filter((token) => !stopWords.has(token)),
  );
}

function countKeywordHits(value: string, keywordSet: Set<string>) {
  const tokens = new Set(
    value
      .toLowerCase()
      .split(/[^a-z0-9]+/i)
      .filter((token) => token.length >= 4),
  );

  let matches = 0;

  for (const keyword of keywordSet) {
    if (tokens.has(keyword)) {
      matches += 1;
    }
  }

  return matches;
}
