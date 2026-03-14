import { readFileSync } from "node:fs";

import type { JsonRecord, Lesson, RetryDraft, SeedPayload, ValidationIssue } from "./types.js";
import {
  clampInteger,
  createLessonId,
  findUpwardsPath,
  isIsoDateTime,
  isRecord,
  normalizeText,
  normalizeTextList,
  nowIsoString,
  titleCase
} from "./utils.js";

const ROOT_KEYS = [
  "schema_version",
  "lesson_id",
  "seed",
  "metadata",
  "lesson_title",
  "hook",
  "explanation",
  "lesson_sections",
  "key_takeaways",
  "worked_examples",
  "guided_practice",
  "source_guidance",
  "vocabulary",
  "examples",
  "quiz",
  "retry_explanation"
] as const;
const ROOT_REQUIRED_KEYS = [
  "schema_version",
  "lesson_id",
  "seed",
  "metadata",
  "lesson_title",
  "hook",
  "explanation",
  "lesson_sections",
  "key_takeaways",
  "worked_examples",
  "guided_practice",
  "vocabulary",
  "examples",
  "quiz",
  "retry_explanation"
] as const;

const SEED_KEYS = ["raw", "grade", "subject", "topic", "language", "context", "mode"] as const;
const METADATA_KEYS = [
  "generated_at",
  "runtime",
  "model",
  "language",
  "subject",
  "topic",
  "estimated_minutes"
] as const;
const LESSON_SECTION_KEYS = ["title", "body"] as const;
const WORKED_EXAMPLE_KEYS = ["title", "walkthrough", "check_question", "answer"] as const;
const GUIDED_PRACTICE_KEYS = ["id", "prompt", "hint", "expected_answer"] as const;
const VOCABULARY_KEYS = ["word", "definition"] as const;
const QUIZ_KEYS = ["id", "question", "options", "answer", "explanation"] as const;
const RETRY_KEYS = ["retry_explanation", "coaching_tip"] as const;

let cachedLessonSchema: JsonRecord | undefined;

function loadJsonFile(relativePath: string): JsonRecord {
  const filePath = findUpwardsPath(relativePath);
  return JSON.parse(readFileSync(filePath, "utf8")) as JsonRecord;
}

export function loadLessonSchema(): JsonRecord {
  if (!cachedLessonSchema) {
    cachedLessonSchema = loadJsonFile("docs/contracts/lesson.schema.json");
  }

  return cachedLessonSchema;
}

function pushIssue(issues: ValidationIssue[], path: string, message: string): void {
  issues.push({
    path,
    message
  });
}

function joinPath(basePath: string, key: string | number): string {
  return `${basePath}/${key}`.replace(/\/+/g, "/");
}

function validateExactKeys(
  value: JsonRecord,
  keys: readonly string[],
  basePath: string,
  issues: ValidationIssue[],
  requiredKeys: readonly string[] = keys
): void {
  for (const key of requiredKeys) {
    if (!(key in value)) {
      pushIssue(issues, joinPath(basePath, key), "is required");
    }
  }

  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) {
      pushIssue(issues, joinPath(basePath, key), "must NOT have additional properties");
    }
  }
}

function validateString(
  value: unknown,
  basePath: string,
  issues: ValidationIssue[],
  options?: {
    min?: number;
    max?: number;
    exact?: string;
  }
): void {
  if (typeof value !== "string") {
    pushIssue(issues, basePath, "must be a string");
    return;
  }

  if (value.length < (options?.min ?? 1)) {
    pushIssue(
      issues,
      basePath,
      `must NOT have fewer than ${options?.min ?? 1} characters`
    );
  }

  if (typeof options?.max === "number" && value.length > options.max) {
    pushIssue(
      issues,
      basePath,
      `must NOT have more than ${options.max} characters`
    );
  }

  if (options?.exact !== undefined && value !== options.exact) {
    pushIssue(issues, basePath, `must equal ${JSON.stringify(options.exact)}`);
  }
}

function validateStringArray(
  value: unknown,
  basePath: string,
  issues: ValidationIssue[],
  options: {
    exactLength: number;
    itemMaxLength: number;
  }
): void {
  if (!Array.isArray(value)) {
    pushIssue(issues, basePath, "must be an array");
    return;
  }

  if (value.length !== options.exactLength) {
    pushIssue(issues, basePath, `must contain exactly ${options.exactLength} items`);
  }

  value.forEach((item, index) => {
    validateString(item, joinPath(basePath, index), issues, {
      max: options.itemMaxLength
    });
  });
}

function validateSeed(seed: unknown, basePath: string, issues: ValidationIssue[]): void {
  if (!isRecord(seed)) {
    pushIssue(issues, basePath, "must be an object");
    return;
  }

  validateExactKeys(seed, SEED_KEYS, basePath, issues);

  for (const key of SEED_KEYS) {
    if (key in seed) {
      validateString(seed[key], joinPath(basePath, key), issues);
    }
  }
}

function validateMetadata(
  metadata: unknown,
  basePath: string,
  issues: ValidationIssue[]
): void {
  if (!isRecord(metadata)) {
    pushIssue(issues, basePath, "must be an object");
    return;
  }

  validateExactKeys(metadata, METADATA_KEYS, basePath, issues);

  if ("generated_at" in metadata) {
    validateString(metadata.generated_at, joinPath(basePath, "generated_at"), issues);

    if (
      typeof metadata.generated_at === "string" &&
      !isIsoDateTime(metadata.generated_at)
    ) {
      pushIssue(
        issues,
        joinPath(basePath, "generated_at"),
        "must be a valid date-time string"
      );
    }
  }

  if ("runtime" in metadata) {
    validateString(metadata.runtime, joinPath(basePath, "runtime"), issues, {
      exact: "ollama"
    });
  }

  for (const key of ["model", "language", "subject", "topic"] as const) {
    if (key in metadata) {
      validateString(metadata[key], joinPath(basePath, key), issues);
    }
  }

  if ("estimated_minutes" in metadata) {
    if (!Number.isInteger(metadata.estimated_minutes)) {
      pushIssue(
        issues,
        joinPath(basePath, "estimated_minutes"),
        "must be an integer"
      );
    } else {
      const estimatedMinutes = metadata.estimated_minutes as number;

      if (estimatedMinutes < 3 || estimatedMinutes > 20) {
        pushIssue(
          issues,
          joinPath(basePath, "estimated_minutes"),
          "must be between 3 and 20"
        );
      }
    }
  }
}

function validateVocabulary(
  vocabulary: unknown,
  basePath: string,
  issues: ValidationIssue[]
): void {
  if (!Array.isArray(vocabulary)) {
    pushIssue(issues, basePath, "must be an array");
    return;
  }

  if (vocabulary.length !== 3) {
    pushIssue(issues, basePath, "must contain exactly 3 items");
  }

  vocabulary.forEach((item, index) => {
    const itemPath = joinPath(basePath, index);

    if (!isRecord(item)) {
      pushIssue(issues, itemPath, "must be an object");
      return;
    }

    validateExactKeys(item, VOCABULARY_KEYS, itemPath, issues);

    if ("word" in item) {
      validateString(item.word, joinPath(itemPath, "word"), issues);
    }

    if ("definition" in item) {
      validateString(item.definition, joinPath(itemPath, "definition"), issues, {
        max: 160
      });
    }
  });
}

function validateLessonSections(
  input: unknown,
  basePath: string,
  issues: ValidationIssue[]
): void {
  if (!Array.isArray(input)) {
    pushIssue(issues, basePath, "must be an array");
    return;
  }

  if (input.length !== 3) {
    pushIssue(issues, basePath, "must contain exactly 3 items");
  }

  input.forEach((item, index) => {
    const itemPath = joinPath(basePath, index);

    if (!isRecord(item)) {
      pushIssue(issues, itemPath, "must be an object");
      return;
    }

    validateExactKeys(item, LESSON_SECTION_KEYS, itemPath, issues);

    if ("title" in item) {
      validateString(item.title, joinPath(itemPath, "title"), issues, {
        max: 120
      });
    }

    if ("body" in item) {
      validateString(item.body, joinPath(itemPath, "body"), issues, {
        max: 520
      });
    }
  });
}

function validateWorkedExamples(
  input: unknown,
  basePath: string,
  issues: ValidationIssue[]
): void {
  if (!Array.isArray(input)) {
    pushIssue(issues, basePath, "must be an array");
    return;
  }

  if (input.length !== 2) {
    pushIssue(issues, basePath, "must contain exactly 2 items");
  }

  input.forEach((item, index) => {
    const itemPath = joinPath(basePath, index);

    if (!isRecord(item)) {
      pushIssue(issues, itemPath, "must be an object");
      return;
    }

    validateExactKeys(item, WORKED_EXAMPLE_KEYS, itemPath, issues);

    if ("title" in item) {
      validateString(item.title, joinPath(itemPath, "title"), issues, {
        max: 120
      });
    }

    if ("walkthrough" in item) {
      validateString(item.walkthrough, joinPath(itemPath, "walkthrough"), issues, {
        max: 520
      });
    }

    if ("check_question" in item) {
      validateString(item.check_question, joinPath(itemPath, "check_question"), issues, {
        max: 200
      });
    }

    if ("answer" in item) {
      validateString(item.answer, joinPath(itemPath, "answer"), issues, {
        max: 260
      });
    }
  });
}

function validateGuidedPractice(
  input: unknown,
  basePath: string,
  issues: ValidationIssue[]
): void {
  if (!Array.isArray(input)) {
    pushIssue(issues, basePath, "must be an array");
    return;
  }

  if (input.length !== 3) {
    pushIssue(issues, basePath, "must contain exactly 3 items");
  }

  input.forEach((item, index) => {
    const itemPath = joinPath(basePath, index);

    if (!isRecord(item)) {
      pushIssue(issues, itemPath, "must be an object");
      return;
    }

    validateExactKeys(item, GUIDED_PRACTICE_KEYS, itemPath, issues);

    if ("id" in item) {
      validateString(item.id, joinPath(itemPath, "id"), issues, {
        max: 12
      });
    }

    if ("prompt" in item) {
      validateString(item.prompt, joinPath(itemPath, "prompt"), issues, {
        max: 240
      });
    }

    if ("hint" in item) {
      validateString(item.hint, joinPath(itemPath, "hint"), issues, {
        max: 180
      });
    }

    if ("expected_answer" in item) {
      validateString(item.expected_answer, joinPath(itemPath, "expected_answer"), issues, {
        max: 260
      });
    }
  });
}

function validateSourceGuidance(
  input: unknown,
  basePath: string,
  issues: ValidationIssue[]
): void {
  if (!isRecord(input)) {
    pushIssue(issues, basePath, "must be an object");
    return;
  }

  validateExactKeys(
    input,
    [
      "source_title",
      "focus_heading",
      "focus_summary",
      "learning_goals",
      "reference_points",
      "source_excerpt"
    ],
    basePath,
    issues
  );

  if ("source_title" in input) {
    validateString(input.source_title, joinPath(basePath, "source_title"), issues, {
      max: 160
    });
  }

  if ("focus_heading" in input) {
    validateString(input.focus_heading, joinPath(basePath, "focus_heading"), issues, {
      max: 160
    });
  }

  if ("focus_summary" in input) {
    validateString(input.focus_summary, joinPath(basePath, "focus_summary"), issues, {
      max: 520
    });
  }

  if ("learning_goals" in input) {
    validateStringArray(input.learning_goals, joinPath(basePath, "learning_goals"), issues, {
      exactLength: 3,
      itemMaxLength: 180
    });
  }

  if ("reference_points" in input) {
    validateStringArray(
      input.reference_points,
      joinPath(basePath, "reference_points"),
      issues,
      {
        exactLength: 3,
        itemMaxLength: 180
      }
    );
  }

  if ("source_excerpt" in input) {
    validateString(input.source_excerpt, joinPath(basePath, "source_excerpt"), issues, {
      max: 1200
    });
  }
}

function validateQuiz(quiz: unknown, basePath: string, issues: ValidationIssue[]): void {
  if (!Array.isArray(quiz)) {
    pushIssue(issues, basePath, "must be an array");
    return;
  }

  if (quiz.length !== 5) {
    pushIssue(issues, basePath, "must contain exactly 5 items");
  }

  quiz.forEach((item, index) => {
    const itemPath = joinPath(basePath, index);

    if (!isRecord(item)) {
      pushIssue(issues, itemPath, "must be an object");
      return;
    }

    validateExactKeys(item, QUIZ_KEYS, itemPath, issues);

    if ("id" in item) {
      validateString(item.id, joinPath(itemPath, "id"), issues);
    }

    if ("question" in item) {
      validateString(item.question, joinPath(itemPath, "question"), issues, {
        max: 240
      });
    }

    if ("options" in item) {
      validateStringArray(item.options, joinPath(itemPath, "options"), issues, {
        exactLength: 4,
        itemMaxLength: 80
      });
    }

    if ("answer" in item) {
      validateString(item.answer, joinPath(itemPath, "answer"), issues);
    }

    if ("explanation" in item) {
      validateString(item.explanation, joinPath(itemPath, "explanation"), issues, {
        max: 260
      });
    }
  });
}

function collectLessonShapeIssues(candidate: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!isRecord(candidate)) {
    pushIssue(issues, "/", "must be an object");
    return issues;
  }

  validateExactKeys(candidate, ROOT_KEYS, "", issues, ROOT_REQUIRED_KEYS);

  if ("schema_version" in candidate) {
    validateString(candidate.schema_version, "/schema_version", issues, {
      exact: "1.0"
    });
  }

  if ("lesson_id" in candidate) {
    validateString(candidate.lesson_id, "/lesson_id", issues);
  }

  if ("seed" in candidate) {
    validateSeed(candidate.seed, "/seed", issues);
  }

  if ("metadata" in candidate) {
    validateMetadata(candidate.metadata, "/metadata", issues);
  }

  if ("lesson_title" in candidate) {
    validateString(candidate.lesson_title, "/lesson_title", issues);
  }

  if ("hook" in candidate) {
    validateString(candidate.hook, "/hook", issues, {
      max: 240
    });
  }

  if ("explanation" in candidate) {
    validateString(candidate.explanation, "/explanation", issues, {
      max: 2200
    });
  }

  if ("lesson_sections" in candidate) {
    validateLessonSections(candidate.lesson_sections, "/lesson_sections", issues);
  }

  if ("key_takeaways" in candidate) {
    validateStringArray(candidate.key_takeaways, "/key_takeaways", issues, {
      exactLength: 3,
      itemMaxLength: 180
    });
  }

  if ("worked_examples" in candidate) {
    validateWorkedExamples(candidate.worked_examples, "/worked_examples", issues);
  }

  if ("guided_practice" in candidate) {
    validateGuidedPractice(candidate.guided_practice, "/guided_practice", issues);
  }

  if ("source_guidance" in candidate) {
    validateSourceGuidance(candidate.source_guidance, "/source_guidance", issues);
  }

  if ("vocabulary" in candidate) {
    validateVocabulary(candidate.vocabulary, "/vocabulary", issues);
  }

  if ("examples" in candidate) {
    validateStringArray(candidate.examples, "/examples", issues, {
      exactLength: 3,
      itemMaxLength: 200
    });
  }

  if ("quiz" in candidate) {
    validateQuiz(candidate.quiz, "/quiz", issues);
  }

  if ("retry_explanation" in candidate) {
    validateString(candidate.retry_explanation, "/retry_explanation", issues, {
      max: 500
    });
  }

  return issues;
}

function collectRetryShapeIssues(candidate: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!isRecord(candidate)) {
    pushIssue(issues, "/", "must be an object");
    return issues;
  }

  validateExactKeys(candidate, RETRY_KEYS, "", issues);

  if ("retry_explanation" in candidate) {
    validateString(candidate.retry_explanation, "/retry_explanation", issues, {
      max: 320
    });
  }

  if ("coaching_tip" in candidate) {
    validateString(candidate.coaching_tip, "/coaching_tip", issues, {
      max: 160
    });
  }

  return issues;
}

function normalizeVocabulary(input: unknown): Lesson["vocabulary"] {
  if (!Array.isArray(input)) {
    return [];
  }

  return input.slice(0, 3).map((entry) => {
    if (!isRecord(entry)) {
      return { word: "", definition: "" };
    }

    return {
      word: normalizeText(entry.word ?? entry.term),
      definition: normalizeText(entry.definition ?? entry.meaning)
    };
  });
}

function normalizeLessonSections(input: unknown): Lesson["lesson_sections"] {
  if (!Array.isArray(input)) {
    return undefined;
  }

  return input.slice(0, 3).map((entry) => {
    if (!isRecord(entry)) {
      return { title: "", body: "" };
    }

    return {
      title: normalizeText(entry.title ?? entry.section_title ?? entry.heading),
      body: normalizeText(entry.body ?? entry.content ?? entry.explanation)
    };
  });
}

function truncateText(value: string, maximumLength: number): string {
  if (value.length <= maximumLength) {
    return value;
  }

  const truncated = value.slice(0, maximumLength);
  const lastSentence = truncated.lastIndexOf(". ");
  const lastSpace = truncated.lastIndexOf(" ");
  const safeIndex = lastSentence > 60 ? lastSentence + 1 : lastSpace > 40 ? lastSpace : maximumLength;

  return `${truncated.slice(0, safeIndex).trim()}.`;
}

function deriveTeachingFocus(seed: SeedPayload, guidance?: Lesson["source_guidance"]): string {
  if (!guidance) {
    return titleCase(seed.topic);
  }

  const coveredTopicsLine = guidance.reference_points.find((point) =>
    /^This unit covers /i.test(point)
  );

  if (coveredTopicsLine) {
    const coveredTopics = coveredTopicsLine
      .replace(/^This unit covers /i, "")
      .replace(/\.$/, "")
      .split(/,\s+| and /)
      .map((entry) => entry.trim())
      .filter(Boolean);

    if (coveredTopics.length > 0) {
      return coveredTopics[0] ?? titleCase(seed.topic);
    }
  }

  return guidance.focus_heading || titleCase(seed.topic);
}

function buildWorkedExampleFallbacks(
  seed: SeedPayload,
  guidance: Lesson["source_guidance"] | undefined,
  lessonSections: Lesson["lesson_sections"],
  examples: string[]
): Lesson["worked_examples"] {
  const teachingFocus = deriveTeachingFocus(seed, guidance);
  const firstSection = lessonSections?.[0];
  const secondSection = lessonSections?.[1] ?? lessonSections?.[0];

  return [
    {
      title: `${teachingFocus}: first worked example`,
      walkthrough: truncateText(
        firstSection?.body ||
          examples[0] ||
          `Start with the main idea in ${teachingFocus}, then connect it to ${seed.context} in one clear chain of reasoning.`,
        520
      ),
      check_question: truncateText(
        `What is the main idea you should notice first when explaining ${teachingFocus.toLowerCase()}?`,
        200
      ),
      answer: truncateText(
        examples[0] ||
          `The first step is to identify the core idea in ${teachingFocus.toLowerCase()} before applying it to the ${seed.context.toLowerCase()} context.`,
        260
      )
    },
    {
      title: `${teachingFocus}: apply it in context`,
      walkthrough: truncateText(
        secondSection?.body ||
          examples[1] ||
          `Now apply ${teachingFocus.toLowerCase()} in ${seed.context.toLowerCase()} and explain why each step follows from the concept.`,
        520
      ),
      check_question: truncateText(
        `How does the ${seed.context.toLowerCase()} example show ${teachingFocus.toLowerCase()} in action?`,
        200
      ),
      answer: truncateText(
        examples[1] ||
          `${seed.context} makes ${teachingFocus.toLowerCase()} concrete because it shows the concept working in a familiar system rather than as an abstract definition.`,
        260
      )
    }
  ];
}

function normalizeWorkedExamples(
  input: unknown,
  seed: SeedPayload,
  guidance: Lesson["source_guidance"] | undefined,
  lessonSections: Lesson["lesson_sections"],
  examples: string[]
): Lesson["worked_examples"] {
  if (!Array.isArray(input)) {
    return buildWorkedExampleFallbacks(seed, guidance, lessonSections, examples);
  }

  const normalized = input.map((entry, index) => {
    if (!isRecord(entry)) {
      return {
        title: "",
        walkthrough: "",
        check_question: "",
        answer: ""
      };
    }

    return {
      title: truncateText(normalizeText(entry.title) || `Worked example ${index + 1}`, 120),
      walkthrough: truncateText(normalizeText(entry.walkthrough), 520),
      check_question: truncateText(normalizeText(entry.check_question), 200),
      answer: truncateText(normalizeText(entry.answer), 260)
    };
  });

  if (normalized.length >= 2) {
    return normalized.slice(0, 2);
  }

  return buildWorkedExampleFallbacks(seed, guidance, lessonSections, examples);
}

function buildGuidedPracticeFallbacks(
  seed: SeedPayload,
  guidance: Lesson["source_guidance"] | undefined,
  lessonSections: Lesson["lesson_sections"],
  quiz: Lesson["quiz"]
): Lesson["guided_practice"] {
  const teachingFocus = deriveTeachingFocus(seed, guidance);
  const firstSection = lessonSections?.[0]?.body || `Explain the main idea in ${teachingFocus.toLowerCase()}.`;
  const secondSection =
    lessonSections?.[1]?.body || `Apply ${teachingFocus.toLowerCase()} to the ${seed.context.toLowerCase()} context.`;

  return [
    {
      id: "gp1",
      prompt: truncateText(`In one sentence, explain the main idea behind ${teachingFocus.toLowerCase()}.`, 240),
      hint: truncateText(firstSection, 180),
      expected_answer: truncateText(
        quiz[0]?.explanation ||
          `A strong answer names the core idea in ${teachingFocus.toLowerCase()} and explains it clearly.`,
        260
      )
    },
    {
      id: "gp2",
      prompt: truncateText(`Use ${seed.context.toLowerCase()} to show how ${teachingFocus.toLowerCase()} works in practice.`, 240),
      hint: truncateText(secondSection, 180),
      expected_answer: truncateText(
        quiz[1]?.explanation ||
          `${seed.context} should be used as a concrete example that shows the concept step by step.`,
        260
      )
    },
    {
      id: "gp3",
      prompt: truncateText(`What mistake should a learner avoid when reasoning about ${teachingFocus.toLowerCase()}?`, 240),
      hint: truncateText(
        quiz[2]?.question ||
          `Compare the concept with a tempting wrong answer and explain why the wrong answer does not fit.`,
        180
      ),
      expected_answer: truncateText(
        quiz[2]?.explanation ||
          `A strong answer identifies a tempting confusion and then explains why the correct reasoning fits the concept better.`,
        260
      )
    }
  ];
}

function normalizeGuidedPractice(
  input: unknown,
  seed: SeedPayload,
  guidance: Lesson["source_guidance"] | undefined,
  lessonSections: Lesson["lesson_sections"],
  quiz: Lesson["quiz"]
): Lesson["guided_practice"] {
  if (!Array.isArray(input)) {
    return buildGuidedPracticeFallbacks(seed, guidance, lessonSections, quiz);
  }

  const normalized = input.map((entry, index) => {
    if (!isRecord(entry)) {
      return {
        id: `gp${index + 1}`,
        prompt: "",
        hint: "",
        expected_answer: ""
      };
    }

    return {
      id: truncateText(normalizeText(entry.id) || `gp${index + 1}`, 12),
      prompt: truncateText(normalizeText(entry.prompt), 240),
      hint: truncateText(normalizeText(entry.hint), 180),
      expected_answer: truncateText(normalizeText(entry.expected_answer), 260)
    };
  });

  if (normalized.length >= 3) {
    return normalized.slice(0, 3);
  }

  return buildGuidedPracticeFallbacks(seed, guidance, lessonSections, quiz);
}

function normalizeSourceGuidance(
  input: unknown,
  guidance: Lesson["source_guidance"]
): Lesson["source_guidance"] {
  const record = isRecord(input) ? input : null;

  if (record) {
    return {
      source_title: normalizeText(record.source_title) || guidance?.source_title || "",
      focus_heading: normalizeText(record.focus_heading) || guidance?.focus_heading || "",
      focus_summary: normalizeText(record.focus_summary) || guidance?.focus_summary || "",
      learning_goals: normalizeTextList(record.learning_goals).slice(0, 3),
      reference_points: normalizeTextList(record.reference_points).slice(0, 3),
      source_excerpt: normalizeText(record.source_excerpt) || guidance?.source_excerpt || ""
    };
  }

  return guidance ?? undefined;
}

function normalizeQuiz(input: unknown): Lesson["quiz"] {
  if (!Array.isArray(input)) {
    return [];
  }

  return input.slice(0, 5).map((entry, index) => {
    if (!isRecord(entry)) {
      return {
        id: `q${index + 1}`,
        question: "",
        options: [],
        answer: "",
        explanation: ""
      };
    }

    const options = normalizeTextList(entry.options);
    const rawAnswer = normalizeText(entry.answer);
    const matchingOption =
      options.find(
        (option) => option.toLowerCase() === rawAnswer.toLowerCase()
      ) ?? rawAnswer;

    return {
      id: normalizeText(entry.id ?? entry.qid) || `q${index + 1}`,
      question: normalizeText(entry.question),
      options,
      answer: matchingOption,
      explanation: normalizeText(entry.explanation)
    };
  });
}

export function normalizeLessonCandidate(
  candidate: unknown,
  seed: SeedPayload,
  modelName: string,
  guidance?: Lesson["source_guidance"]
): Lesson | JsonRecord | unknown {
  if (!isRecord(candidate)) {
    return candidate;
  }

  const metadata = isRecord(candidate.metadata) ? candidate.metadata : {};

  const normalizedSourceGuidance = normalizeSourceGuidance(candidate.source_guidance, guidance);
  const normalizedLessonSections = normalizeLessonSections(candidate.lesson_sections);
  const normalizedExamples = normalizeTextList(candidate.examples).slice(0, 3);
  const normalizedQuiz = normalizeQuiz(candidate.quiz);

  return {
    ...candidate,
    schema_version: "1.0",
    lesson_id: normalizeText(candidate.lesson_id) || createLessonId(seed),
    seed: structuredClone(seed),
    metadata: {
      generated_at: isIsoDateTime(metadata.generated_at) ? metadata.generated_at : nowIsoString(),
      runtime: "ollama",
      model: modelName,
      language: seed.language,
      subject: seed.subject,
      topic: seed.topic,
      estimated_minutes: clampInteger(metadata.estimated_minutes, 3, 20, 8)
    },
    lesson_title: normalizeText(candidate.lesson_title),
    hook: normalizeText(candidate.hook),
    explanation: normalizeText(candidate.explanation),
    lesson_sections: normalizedLessonSections,
    key_takeaways: normalizeTextList(candidate.key_takeaways).slice(0, 3),
    worked_examples: normalizeWorkedExamples(
      candidate.worked_examples,
      seed,
      normalizedSourceGuidance,
      normalizedLessonSections,
      normalizedExamples
    ),
    guided_practice: normalizeGuidedPractice(
      candidate.guided_practice,
      seed,
      normalizedSourceGuidance,
      normalizedLessonSections,
      normalizedQuiz
    ),
    vocabulary: normalizeVocabulary(candidate.vocabulary),
    examples: normalizedExamples,
    quiz: normalizedQuiz,
    retry_explanation: normalizeText(candidate.retry_explanation),
    ...(normalizedSourceGuidance ? { source_guidance: normalizedSourceGuidance } : {})
  };
}

export function normalizeRetryDraft(candidate: unknown): RetryDraft | JsonRecord | unknown {
  if (!isRecord(candidate)) {
    return candidate;
  }

  return {
    retry_explanation: normalizeText(candidate.retry_explanation),
    coaching_tip: normalizeText(candidate.coaching_tip)
  };
}

function collectLessonSemanticIssues(lesson: Lesson): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const seenIds = new Set<string>();
  const seenPracticeIds = new Set<string>();
  const metaLanguagePattern = /\b(syllabus packet|grounding packet|source packet|source guidance|these instructions)\b/i;

  lesson.quiz.forEach((question, index) => {
    const path = `/quiz/${index}`;

    if (!question.options.includes(question.answer)) {
      issues.push({
        path: `${path}/answer`,
        message: "Answer must match one of the options exactly"
      });
    }

    if (seenIds.has(question.id)) {
      issues.push({
        path: `${path}/id`,
        message: "Question ids must be unique"
      });
    }

    seenIds.add(question.id);
  });

  lesson.guided_practice?.forEach((item, index) => {
    const path = `/guided_practice/${index}`;

    if (seenPracticeIds.has(item.id)) {
      issues.push({
        path: `${path}/id`,
        message: "Guided practice ids must be unique"
      });
    }

    seenPracticeIds.add(item.id);
  });

  const instructionalText = [
    lesson.lesson_title,
    lesson.hook,
    lesson.explanation,
    ...(lesson.lesson_sections ?? []).flatMap((section) => [section.title, section.body]),
    ...(lesson.worked_examples ?? []).flatMap((example) => [
      example.title,
      example.walkthrough,
      example.check_question,
      example.answer
    ]),
    ...(lesson.guided_practice ?? []).flatMap((item) => [
      item.prompt,
      item.hint,
      item.expected_answer
    ])
  ].join(" ");

  if (metaLanguagePattern.test(instructionalText)) {
    issues.push({
      path: "/explanation",
      message: "Lesson should teach the concept directly instead of talking about the syllabus packet."
    });
  }

  return issues;
}

function collectRetrySemanticIssues(retry: RetryDraft): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (retry.retry_explanation === retry.coaching_tip) {
    issues.push({
      path: "/coaching_tip",
      message: "Coaching tip should add something beyond the retry explanation"
    });
  }

  return issues;
}

export function tryValidateLesson(
  candidate: unknown
): { ok: true; value: Lesson } | { ok: false; issues: ValidationIssue[] } {
  const shapeIssues = collectLessonShapeIssues(candidate);

  if (shapeIssues.length > 0) {
    return {
      ok: false,
      issues: shapeIssues
    };
  }

  const lesson = candidate as Lesson;
  const semanticIssues = collectLessonSemanticIssues(lesson);
  if (semanticIssues.length > 0) {
    return {
      ok: false,
      issues: semanticIssues
    };
  }

  return {
    ok: true,
    value: lesson
  };
}

export function validateLesson(candidate: unknown): Lesson {
  const result = tryValidateLesson(candidate);
  if (!result.ok) {
    throw new Error(result.issues.map((issue) => `${issue.path}: ${issue.message}`).join("; "));
  }

  return result.value;
}

export function tryValidateRetryDraft(
  candidate: unknown
): { ok: true; value: RetryDraft } | { ok: false; issues: ValidationIssue[] } {
  const shapeIssues = collectRetryShapeIssues(candidate);

  if (shapeIssues.length > 0) {
    return {
      ok: false,
      issues: shapeIssues
    };
  }

  const retryDraft = candidate as RetryDraft;
  const semanticIssues = collectRetrySemanticIssues(retryDraft);
  if (semanticIssues.length > 0) {
    return {
      ok: false,
      issues: semanticIssues
    };
  }

  return {
    ok: true,
    value: retryDraft
  };
}

export function extractJsonObject(rawText: string): unknown {
  const trimmed = rawText.replace(/^\uFEFF/, "").trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const text = fencedMatch?.[1]?.trim() ?? trimmed;
  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace >= firstBrace) {
    return JSON.parse(text.slice(firstBrace, lastBrace + 1));
  }

  return JSON.parse(text);
}
