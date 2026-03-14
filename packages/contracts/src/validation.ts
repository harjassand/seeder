import type { Lesson } from "./types.js";

export type LessonValidationIssue = {
  instancePath: string;
  keyword: string;
  message: string;
};

type PlainObject = Record<string, unknown>;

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
  "retry_explanation",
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
  "retry_explanation",
] as const;

const SEED_KEYS = [
  "raw",
  "grade",
  "subject",
  "topic",
  "language",
  "context",
  "mode",
] as const;
const METADATA_KEYS = [
  "generated_at",
  "runtime",
  "model",
  "language",
  "subject",
  "topic",
  "estimated_minutes",
] as const;
const VOCABULARY_KEYS = ["word", "definition"] as const;
const LESSON_SECTION_KEYS = ["title", "body"] as const;
const WORKED_EXAMPLE_KEYS = [
  "title",
  "walkthrough",
  "check_question",
  "answer",
] as const;
const GUIDED_PRACTICE_KEYS = [
  "id",
  "prompt",
  "hint",
  "expected_answer",
] as const;
const QUIZ_KEYS = [
  "id",
  "question",
  "options",
  "answer",
  "explanation",
] as const;

const pushIssue = (
  issues: LessonValidationIssue[],
  instancePath: string,
  keyword: string,
  message: string,
): void => {
  issues.push({
    instancePath: instancePath || "/",
    keyword,
    message,
  });
};

const isPlainObject = (value: unknown): value is PlainObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const expectObject = (
  value: unknown,
  instancePath: string,
  expectedKeys: readonly string[],
  issues: LessonValidationIssue[],
  requiredKeys: readonly string[] = expectedKeys,
): PlainObject | null => {
  if (!isPlainObject(value)) {
    pushIssue(issues, instancePath, "type", "must be an object.");
    return null;
  }

  for (const key of requiredKeys) {
    if (!(key in value)) {
      pushIssue(issues, `${instancePath}/${key}`, "required", "is required.");
    }
  }

  for (const key of Object.keys(value)) {
    if (!expectedKeys.includes(key)) {
      pushIssue(
        issues,
        `${instancePath}/${key}`,
        "additionalProperties",
        "is not allowed.",
      );
    }
  }

  return value;
};

const expectNonEmptyString = (
  value: unknown,
  instancePath: string,
  issues: LessonValidationIssue[],
  options?: {
    maxLength?: number;
    exactValue?: string;
  },
): void => {
  if (typeof value !== "string") {
    pushIssue(issues, instancePath, "type", "must be a string.");
    return;
  }

  if (value.length === 0) {
    pushIssue(issues, instancePath, "minLength", "must not be empty.");
  }

  if (options?.maxLength !== undefined && value.length > options.maxLength) {
    pushIssue(
      issues,
      instancePath,
      "maxLength",
      `must be at most ${options.maxLength} characters.`,
    );
  }

  if (options?.exactValue !== undefined && value !== options.exactValue) {
    pushIssue(
      issues,
      instancePath,
      "const",
      `must equal "${options.exactValue}".`,
    );
  }
};

const expectDateTimeString = (
  value: unknown,
  instancePath: string,
  issues: LessonValidationIssue[],
): void => {
  expectNonEmptyString(value, instancePath, issues);

  if (typeof value === "string" && Number.isNaN(Date.parse(value))) {
    pushIssue(
      issues,
      instancePath,
      "format",
      "must be a valid date-time string.",
    );
  }
};

const expectIntegerInRange = (
  value: unknown,
  instancePath: string,
  issues: LessonValidationIssue[],
  minimum: number,
  maximum: number,
): void => {
  if (!Number.isInteger(value)) {
    pushIssue(issues, instancePath, "type", "must be an integer.");
    return;
  }

  const numericValue = value as number;

  if (numericValue < minimum) {
    pushIssue(issues, instancePath, "minimum", `must be at least ${minimum}.`);
  }

  if (numericValue > maximum) {
    pushIssue(issues, instancePath, "maximum", `must be at most ${maximum}.`);
  }
};

const expectStringArray = (
  value: unknown,
  instancePath: string,
  issues: LessonValidationIssue[],
  options: {
    length: number;
    itemMaxLength: number;
  },
): void => {
  if (!Array.isArray(value)) {
    pushIssue(issues, instancePath, "type", "must be an array.");
    return;
  }

  if (value.length !== options.length) {
    pushIssue(
      issues,
      instancePath,
      "length",
      `must contain exactly ${options.length} items.`,
    );
  }

  value.forEach((item, index) => {
    expectNonEmptyString(item, `${instancePath}/${index}`, issues, {
      maxLength: options.itemMaxLength,
    });
  });
};

const validateSeed = (
  value: unknown,
  instancePath: string,
  issues: LessonValidationIssue[],
): void => {
  const seed = expectObject(value, instancePath, SEED_KEYS, issues);

  if (!seed) {
    return;
  }

  for (const key of SEED_KEYS) {
    expectNonEmptyString(seed[key], `${instancePath}/${key}`, issues);
  }
};

const validateMetadata = (
  value: unknown,
  instancePath: string,
  issues: LessonValidationIssue[],
): void => {
  const metadata = expectObject(value, instancePath, METADATA_KEYS, issues);

  if (!metadata) {
    return;
  }

  expectDateTimeString(
    metadata.generated_at,
    `${instancePath}/generated_at`,
    issues,
  );
  expectNonEmptyString(metadata.runtime, `${instancePath}/runtime`, issues, {
    exactValue: "ollama",
  });
  expectNonEmptyString(metadata.model, `${instancePath}/model`, issues);
  expectNonEmptyString(metadata.language, `${instancePath}/language`, issues);
  expectNonEmptyString(metadata.subject, `${instancePath}/subject`, issues);
  expectNonEmptyString(metadata.topic, `${instancePath}/topic`, issues);
  expectIntegerInRange(
    metadata.estimated_minutes,
    `${instancePath}/estimated_minutes`,
    issues,
    3,
    20,
  );
};

const validateVocabulary = (
  value: unknown,
  instancePath: string,
  issues: LessonValidationIssue[],
): void => {
  if (!Array.isArray(value)) {
    pushIssue(issues, instancePath, "type", "must be an array.");
    return;
  }

  if (value.length !== 3) {
    pushIssue(issues, instancePath, "length", "must contain exactly 3 items.");
  }

  value.forEach((item, index) => {
    const entry = expectObject(
      item,
      `${instancePath}/${index}`,
      VOCABULARY_KEYS,
      issues,
    );

    if (!entry) {
      return;
    }

    expectNonEmptyString(entry.word, `${instancePath}/${index}/word`, issues);
    expectNonEmptyString(
      entry.definition,
      `${instancePath}/${index}/definition`,
      issues,
      {
        maxLength: 160,
      },
    );
  });
};

const validateLessonSections = (
  value: unknown,
  instancePath: string,
  issues: LessonValidationIssue[],
): void => {
  if (!Array.isArray(value)) {
    pushIssue(issues, instancePath, "type", "must be an array.");
    return;
  }

  if (value.length !== 3) {
    pushIssue(issues, instancePath, "length", "must contain exactly 3 items.");
  }

  value.forEach((item, index) => {
    const section = expectObject(
      item,
      `${instancePath}/${index}`,
      LESSON_SECTION_KEYS,
      issues,
    );

    if (!section) {
      return;
    }

    expectNonEmptyString(section.title, `${instancePath}/${index}/title`, issues, {
      maxLength: 120,
    });
    expectNonEmptyString(section.body, `${instancePath}/${index}/body`, issues, {
      maxLength: 520,
    });
  });
};

const validateWorkedExamples = (
  value: unknown,
  instancePath: string,
  issues: LessonValidationIssue[],
): void => {
  if (!Array.isArray(value)) {
    pushIssue(issues, instancePath, "type", "must be an array.");
    return;
  }

  if (value.length !== 2) {
    pushIssue(issues, instancePath, "length", "must contain exactly 2 items.");
  }

  value.forEach((item, index) => {
    const example = expectObject(
      item,
      `${instancePath}/${index}`,
      WORKED_EXAMPLE_KEYS,
      issues,
    );

    if (!example) {
      return;
    }

    expectNonEmptyString(example.title, `${instancePath}/${index}/title`, issues, {
      maxLength: 120,
    });
    expectNonEmptyString(
      example.walkthrough,
      `${instancePath}/${index}/walkthrough`,
      issues,
      {
        maxLength: 520,
      },
    );
    expectNonEmptyString(
      example.check_question,
      `${instancePath}/${index}/check_question`,
      issues,
      {
        maxLength: 200,
      },
    );
    expectNonEmptyString(example.answer, `${instancePath}/${index}/answer`, issues, {
      maxLength: 260,
    });
  });
};

const validateGuidedPractice = (
  value: unknown,
  instancePath: string,
  issues: LessonValidationIssue[],
): void => {
  if (!Array.isArray(value)) {
    pushIssue(issues, instancePath, "type", "must be an array.");
    return;
  }

  if (value.length !== 3) {
    pushIssue(issues, instancePath, "length", "must contain exactly 3 items.");
  }

  value.forEach((item, index) => {
    const practice = expectObject(
      item,
      `${instancePath}/${index}`,
      GUIDED_PRACTICE_KEYS,
      issues,
    );

    if (!practice) {
      return;
    }

    expectNonEmptyString(practice.id, `${instancePath}/${index}/id`, issues, {
      maxLength: 12,
    });
    expectNonEmptyString(practice.prompt, `${instancePath}/${index}/prompt`, issues, {
      maxLength: 240,
    });
    expectNonEmptyString(practice.hint, `${instancePath}/${index}/hint`, issues, {
      maxLength: 180,
    });
    expectNonEmptyString(
      practice.expected_answer,
      `${instancePath}/${index}/expected_answer`,
      issues,
      {
        maxLength: 260,
      },
    );
  });
};

const validateSourceGuidance = (
  value: unknown,
  instancePath: string,
  issues: LessonValidationIssue[],
): void => {
  const guidance = expectObject(
    value,
    instancePath,
    [
      "source_title",
      "focus_heading",
      "focus_summary",
      "learning_goals",
      "reference_points",
      "source_excerpt",
    ],
    issues,
  );

  if (!guidance) {
    return;
  }

  expectNonEmptyString(guidance.source_title, `${instancePath}/source_title`, issues, {
    maxLength: 160,
  });
  expectNonEmptyString(guidance.focus_heading, `${instancePath}/focus_heading`, issues, {
    maxLength: 160,
  });
  expectNonEmptyString(guidance.focus_summary, `${instancePath}/focus_summary`, issues, {
    maxLength: 520,
  });
  expectStringArray(guidance.learning_goals, `${instancePath}/learning_goals`, issues, {
    length: 3,
    itemMaxLength: 180,
  });
  expectStringArray(
    guidance.reference_points,
    `${instancePath}/reference_points`,
    issues,
    {
      length: 3,
      itemMaxLength: 180,
    },
  );
  expectNonEmptyString(guidance.source_excerpt, `${instancePath}/source_excerpt`, issues, {
    maxLength: 1200,
  });
};

const validateQuiz = (
  value: unknown,
  instancePath: string,
  issues: LessonValidationIssue[],
): void => {
  if (!Array.isArray(value)) {
    pushIssue(issues, instancePath, "type", "must be an array.");
    return;
  }

  if (value.length !== 5) {
    pushIssue(issues, instancePath, "length", "must contain exactly 5 items.");
  }

  value.forEach((item, index) => {
    const question = expectObject(
      item,
      `${instancePath}/${index}`,
      QUIZ_KEYS,
      issues,
    );

    if (!question) {
      return;
    }

    expectNonEmptyString(question.id, `${instancePath}/${index}/id`, issues);
    expectNonEmptyString(
      question.question,
      `${instancePath}/${index}/question`,
      issues,
      {
        maxLength: 240,
      },
    );
    expectStringArray(
      question.options,
      `${instancePath}/${index}/options`,
      issues,
      {
        length: 4,
        itemMaxLength: 80,
      },
    );
    expectNonEmptyString(
      question.answer,
      `${instancePath}/${index}/answer`,
      issues,
    );
    expectNonEmptyString(
      question.explanation,
      `${instancePath}/${index}/explanation`,
      issues,
      {
        maxLength: 260,
      },
    );
  });
};

export const getLessonValidationIssues = (
  value: unknown,
): LessonValidationIssue[] => {
  const issues: LessonValidationIssue[] = [];
  const lesson = expectObject(value, "", ROOT_KEYS, issues, ROOT_REQUIRED_KEYS);

  if (!lesson) {
    return issues;
  }

  expectNonEmptyString(lesson.schema_version, "/schema_version", issues, {
    exactValue: "1.0",
  });
  expectNonEmptyString(lesson.lesson_id, "/lesson_id", issues);
  validateSeed(lesson.seed, "/seed", issues);
  validateMetadata(lesson.metadata, "/metadata", issues);
  expectNonEmptyString(lesson.lesson_title, "/lesson_title", issues);
  expectNonEmptyString(lesson.hook, "/hook", issues, {
    maxLength: 240,
  });
  expectNonEmptyString(lesson.explanation, "/explanation", issues, {
    maxLength: 2200,
  });
  if (lesson.lesson_sections !== undefined) {
    validateLessonSections(lesson.lesson_sections, "/lesson_sections", issues);
  }
  if (lesson.key_takeaways !== undefined) {
    expectStringArray(lesson.key_takeaways, "/key_takeaways", issues, {
      length: 3,
      itemMaxLength: 180,
    });
  }
  if (lesson.worked_examples !== undefined) {
    validateWorkedExamples(lesson.worked_examples, "/worked_examples", issues);
  }
  if (lesson.guided_practice !== undefined) {
    validateGuidedPractice(lesson.guided_practice, "/guided_practice", issues);
  }
  if (lesson.source_guidance !== undefined) {
    validateSourceGuidance(lesson.source_guidance, "/source_guidance", issues);
  }
  validateVocabulary(lesson.vocabulary, "/vocabulary", issues);
  expectStringArray(lesson.examples, "/examples", issues, {
    length: 3,
    itemMaxLength: 200,
  });
  validateQuiz(lesson.quiz, "/quiz", issues);
  expectNonEmptyString(lesson.retry_explanation, "/retry_explanation", issues, {
    maxLength: 500,
  });

  return issues;
};

export const getLessonValidationErrors = (value: unknown): string[] =>
  getLessonValidationIssues(value).map(
    (issue) => `${issue.instancePath} ${issue.message}`,
  );

export const isLesson = (value: unknown): value is Lesson =>
  getLessonValidationIssues(value).length === 0;

export const assertValidLesson: (value: unknown) => asserts value is Lesson = (
  value,
) => {
  const errors = getLessonValidationErrors(value);

  if (errors.length > 0) {
    throw new Error(`Lesson validation failed: ${errors.join("; ")}`);
  }
};

export const validateLesson = (value: unknown): Lesson => {
  assertValidLesson(value);

  return value as Lesson;
};
