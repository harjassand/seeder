import type {
  Lesson,
  RetryRequest,
  SeedGuidance,
  SeedPayload,
  ValidationIssue,
} from "./types.js";
import { createLessonId } from "./utils.js";

export const RETRY_RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["retry_explanation", "coaching_tip"],
  properties: {
    retry_explanation: {
      type: "string",
      minLength: 1,
      maxLength: 320
    },
    coaching_tip: {
      type: "string",
      minLength: 1,
      maxLength: 160
    }
  }
} as const;

function deriveTeachingFocus(seed: SeedPayload, guidance?: SeedGuidance | null): string {
  if (!guidance) {
    return seed.topic;
  }

  const coveredTopicsLine = guidance.reference_points.find((point) =>
    /^This unit covers /i.test(point),
  );

  if (coveredTopicsLine) {
    const coveredTopics = coveredTopicsLine
      .replace(/^This unit covers /i, "")
      .replace(/\.$/, "")
      .split(/,\s+| and /)
      .map((entry) => entry.trim())
      .filter(Boolean);

    if (coveredTopics.length > 0) {
      return coveredTopics[0] ?? seed.topic;
    }
  }

  return guidance.focus_heading || seed.topic;
}

function buildGuidancePrompt(guidance: SeedGuidance | null | undefined): string[] {
  if (!guidance) {
    return [];
  }

  return [
    "",
    "Curriculum grounding packet:",
    `- source title: ${guidance.source_title}`,
    `- focus heading: ${guidance.focus_heading}`,
    `- focus summary: ${guidance.focus_summary}`,
    `- learning goals: ${guidance.learning_goals.join(" | ")}`,
    `- reference points: ${guidance.reference_points.join(" | ")}`,
  ];
}

function buildTeachingContext(
  seed: SeedPayload,
  guidance: SeedGuidance | null | undefined
): string[] {
  const teachingFocus = deriveTeachingFocus(seed, guidance);

  return [
    "Teaching objective:",
    `- Today's teaching focus is "${teachingFocus}"`,
    guidance
      ? `- The broader unit is "${guidance.focus_heading}". Teach the focus in depth instead of summarizing the syllabus document.`
      : `- Teach "${seed.topic}" directly and concretely, not as a dictionary definition.`,
  ];
}

export function buildLessonPrompt(
  seed: SeedPayload,
  modelName: string,
  guidance?: SeedGuidance | null,
): string {
  return [
    "Create exactly one lesson JSON object for the seed below.",
    "Return JSON only. No markdown. No code fences. No commentary.",
    "",
    "Seed details:",
    `- raw seed: ${seed.raw}`,
    `- grade: ${seed.grade}`,
    `- subject: ${seed.subject}`,
    `- topic: ${seed.topic}`,
    `- language: ${seed.language}`,
    `- local context: ${seed.context}`,
    `- mode: ${seed.mode}`,
    ...buildGuidancePrompt(guidance),
    "",
    "Return exactly one JSON object with these top-level keys in this order:",
    '- "schema_version", "lesson_id", "seed", "metadata", "lesson_title", "hook", "explanation", "lesson_sections", "key_takeaways", "worked_examples", "guided_practice", "vocabulary", "examples", "quiz", "retry_explanation"',
    '- do not output "source_guidance"; the runtime will attach the grounding packet separately',
    "",
    ...buildTeachingContext(seed, guidance),
    "",
    "Required rules:",
    `- Use age-appropriate language for grade ${seed.grade}`,
    `- Write in ${seed.language}`,
    `- Make ${seed.context} feel local and concrete`,
    '- schema_version must be "1.0"',
    `- lesson_id should be "${createLessonId(seed)}"`,
    '- metadata.runtime must be "ollama"',
    `- metadata.model should be "${modelName}"`,
    `- metadata.language must be "${seed.language}"`,
    `- metadata.subject must be "${seed.subject}"`,
    `- metadata.topic must be "${seed.topic}"`,
    "- metadata.estimated_minutes must be an integer from 10 to 20",
    "- explanation should be a real teaching explanation with 4 to 6 short paragraphs separated by blank lines",
    "- do not write about the syllabus packet, the source document, or the instructions inside the explanation",
    "- lesson_title should name the concrete lesson focus, not just repeat a broad syllabus unit unless it is already narrow",
    "- lesson_sections must contain exactly 3 objects with a short title and a detailed body",
    "- each lesson section should explain, not merely list coverage areas",
    "- key_takeaways must contain exactly 3 strings",
    "- worked_examples must contain exactly 2 objects",
    "- each worked example walkthrough must teach step by step and end with a clear answer",
    "- guided_practice must contain exactly 3 objects",
    "- guided practice should move from easier to harder and each expected_answer must be complete enough for self-checking",
    "- vocabulary must contain exactly 3 objects",
    "- examples must contain exactly 3 strings and each example must illustrate the concept, not describe the syllabus",
    "- quiz must contain exactly 5 objects",
    '- quiz ids must be "q1", "q2", "q3", "q4", "q5"',
    "- each quiz question must have exactly 4 options",
    "- each quiz answer must match one option exactly",
    "- each quiz explanation must explain why the correct answer fits the taught concept",
    "- retry_explanation must be one short paragraph",
    "- do not include source_guidance in the model output",
    "- every explanation, worked example, guided practice item, and quiz item must stay inside the teaching focus",
    "- avoid generic elementary filler unless the grounding packet explicitly supports it",
    "- make wrong options plausible within the same subject area, not random unrelated ideas",
    "- if the grounding packet names multiple strands, choose one foundational strand as today's lesson focus and teach it in depth",
    "- use the broader unit only to frame why this lesson matters",
    "- do not mention that you are following instructions or a schema",
    guidance
      ? "- use the curriculum grounding packet as the source of truth for scope, terminology, and contexts while still teaching real content"
      : "- keep every section tightly aligned to the seed topic",
    "- Do not include markdown or extra commentary"
  ].join("\n");
}

export function buildGroundedLessonCorePrompt(
  seed: SeedPayload,
  guidance: SeedGuidance
): string {
  return [
    "Create the core teaching narrative for one grounded lesson.",
    "Return JSON only. No markdown. No code fences. No commentary.",
    "",
    "Seed details:",
    `- raw seed: ${seed.raw}`,
    `- grade: ${seed.grade}`,
    `- subject: ${seed.subject}`,
    `- topic: ${seed.topic}`,
    `- language: ${seed.language}`,
    `- local context: ${seed.context}`,
    `- mode: ${seed.mode}`,
    ...buildGuidancePrompt(guidance),
    "",
    ...buildTeachingContext(seed, guidance),
    "",
    "Return exactly one JSON object with these top-level keys in this order:",
    '- "lesson_title", "hook", "explanation_paragraphs", "lesson_sections", "key_takeaways", "vocabulary", "examples", "retry_explanation"',
    "",
    "Rules:",
    `- Use age-appropriate language for grade ${seed.grade}`,
    `- Write in ${seed.language}`,
    "- lesson_title must name the specific concept being taught",
    "- hook must be concrete and vivid",
    "- explanation_paragraphs must contain exactly 4 to 6 strings",
    "- each explanation_paragraphs item must be one paragraph with no embedded newline characters",
    '- lesson_sections must contain exactly 3 objects and each object must use the keys "title" and "body"',
    "- key_takeaways must contain exactly 3 strings",
    '- vocabulary must contain exactly 3 objects and each object must use the keys "word" and "definition"',
    "- examples must contain exactly 3 strings",
    "- retry_explanation must be one short paragraph",
    "- teach the concept directly and do not talk about the syllabus packet or source document",
    "- use the grounding packet as the source of truth for terminology, contexts, and scope",
    "- use only plain ASCII quote characters in the JSON output",
    "- do not wrap the JSON in code fences",
    "- do not output metadata, seed, quiz, worked_examples, guided_practice, source_guidance, or explanation"
  ].join("\n");
}

export function buildGroundedLessonPracticePrompt(
  seed: SeedPayload,
  guidance: SeedGuidance,
  coreDraft: {
    lesson_title: string;
    explanation: string;
    lesson_sections: Array<{ title: string; body: string }>;
    examples: string[];
  }
): string {
  return [
    "Create worked examples and guided practice for one grounded lesson.",
    "Return JSON only. No markdown. No code fences. No commentary.",
    "",
    "Seed details:",
    `- raw seed: ${seed.raw}`,
    `- grade: ${seed.grade}`,
    `- subject: ${seed.subject}`,
    `- topic: ${seed.topic}`,
    `- language: ${seed.language}`,
    `- local context: ${seed.context}`,
    ...buildGuidancePrompt(guidance),
    "",
    "Already-written lesson context:",
    `- lesson title: ${coreDraft.lesson_title}`,
    `- explanation summary: ${coreDraft.explanation.slice(0, 900)}`,
    `- lesson sections: ${coreDraft.lesson_sections
      .map((section) => `${section.title ?? ""}: ${section.body ?? ""}`)
      .join(" | ")}`,
    `- examples: ${coreDraft.examples.join(" | ")}`,
    "",
    "Return exactly one JSON object with these top-level keys in this order:",
    '- "worked_examples", "guided_practice"',
    "",
    "Rules:",
    "- worked_examples must contain exactly 2 objects",
    '- each worked_examples object must use the keys "title", "walkthrough", "check_question", and "answer"',
    "- walkthroughs should teach step by step, not just state the result",
    "- guided_practice must contain exactly 3 objects",
    '- each guided_practice object must use the keys "id", "prompt", "hint", and "expected_answer"',
    '- guided practice ids should be "gp1", "gp2", "gp3"',
    "- prompts should move from easier to harder",
    "- hints should guide without giving away the whole answer",
    "- expected answers should be complete enough for self-checking",
    "- keep all content tightly grounded in the concept already established",
    "- use only plain ASCII quote characters in the JSON output",
    "- do not wrap the JSON in code fences",
    "- do not output lesson_title, explanation, quiz, metadata, seed, or source_guidance"
  ].join("\n");
}

export function buildGroundedLessonQuizPrompt(
  seed: SeedPayload,
  guidance: SeedGuidance,
  coreDraft: {
    lesson_title: string;
    explanation: string;
    lesson_sections: Array<{ title: string; body: string }>;
    examples: string[];
    key_takeaways: string[];
  }
): string {
  return [
    "Create the quiz for one grounded lesson.",
    "Return JSON only. No markdown. No code fences. No commentary.",
    "",
    "Seed details:",
    `- raw seed: ${seed.raw}`,
    `- grade: ${seed.grade}`,
    `- subject: ${seed.subject}`,
    `- topic: ${seed.topic}`,
    `- language: ${seed.language}`,
    `- local context: ${seed.context}`,
    ...buildGuidancePrompt(guidance),
    "",
    "Already-written lesson context:",
    `- lesson title: ${coreDraft.lesson_title}`,
    `- explanation summary: ${coreDraft.explanation.slice(0, 900)}`,
    `- lesson sections: ${coreDraft.lesson_sections
      .map((section) => `${section.title ?? ""}: ${section.body ?? ""}`)
      .join(" | ")}`,
    `- examples: ${coreDraft.examples.join(" | ")}`,
    `- key takeaways: ${coreDraft.key_takeaways.join(" | ")}`,
    "",
    "Return exactly one JSON object with this top-level key:",
    '- "quiz"',
    "",
    "Rules:",
    "- quiz must contain exactly 5 objects",
    '- each quiz object must use the keys "id", "question", "options", "answer", and "explanation"',
    '- quiz ids must be "q1", "q2", "q3", "q4", "q5"',
    "- each question must have exactly 4 options",
    "- each answer must match one option exactly",
    "- options and answers must be plain text without decorative quote marks around them",
    "- each explanation must explain why the correct answer fits the taught concept",
    "- wrong answers must be plausible within the same subject area",
    "- quiz questions should test understanding of the taught concept, not memory of document structure",
    "- use only plain ASCII quote characters in the JSON output",
    "- do not wrap the JSON in code fences",
    "- do not output lesson_title, explanation, metadata, seed, or source_guidance"
  ].join("\n");
}

export function buildGroundedStageRepairPrompt(
  stageName: string,
  originalPrompt: string,
  failedOutput: string,
  issues: ValidationIssue[]
): string {
  const issueLines = issues.map((issue) => `- ${issue.path}: ${issue.message}`).join("\n");

  return [
    `Repair the ${stageName} JSON. Return JSON only.`,
    "",
    "Original requirements:",
    originalPrompt,
    "",
    "Problems to fix:",
    issueLines || "- The response was not valid JSON.",
    "",
    "Broken output:",
    failedOutput.slice(0, 5_000)
  ].join("\n");
}

export function buildLessonRepairPrompt(
  seed: SeedPayload,
  modelName: string,
  failedOutput: string,
  issues: ValidationIssue[],
  guidance?: SeedGuidance | null,
): string {
  const issueLines = issues.map((issue) => `- ${issue.path}: ${issue.message}`).join("\n");
  const trimmedFailedOutput = failedOutput.slice(0, 6_000);

  return [
    "Repair the lesson JSON. Return JSON only.",
    "",
    "Original requirements:",
    buildLessonPrompt(seed, modelName, guidance),
    "",
    "Problems to fix:",
    issueLines || "- The response was not valid JSON.",
    "",
    "Broken output:",
    trimmedFailedOutput
  ].join("\n");
}

export function buildRetryPrompt(input: RetryRequest, lesson: Lesson): string {
  const question = lesson.quiz.find((entry) => entry.id === input.questionId);

  if (!question) {
    throw new Error(`Question ${input.questionId} was not found in lesson ${lesson.lesson_id}`);
  }

  return [
    "Create one short retry response JSON object.",
    "Return JSON only. No markdown. No commentary.",
    "",
    "Student context:",
    `- grade: ${lesson.seed.grade}`,
    `- language: ${lesson.seed.language}`,
    `- subject: ${lesson.seed.subject}`,
    `- topic: ${lesson.seed.topic}`,
    `- local context: ${lesson.seed.context}`,
    "",
    "Question context:",
    `- lesson id: ${lesson.lesson_id}`,
    `- question id: ${question.id}`,
    `- question: ${question.question}`,
    `- options: ${question.options.join(" | ")}`,
    `- correct answer: ${question.answer}`,
    `- selected wrong answer: ${input.selectedAnswer}`,
    `- original explanation: ${question.explanation}`,
    "",
    "Rules:",
    "- retry_explanation must be short, gentle, and simpler than the original explanation",
    "- coaching_tip must be one short action-focused sentence",
    `- keep the language appropriate for grade ${lesson.seed.grade}`,
    `- write in ${lesson.seed.language}`,
    "- do not include lessonId in the model response",
    "- do not include markdown or extra commentary"
  ].join("\n");
}

export function buildRetryRepairPrompt(
  input: RetryRequest,
  lesson: Lesson,
  failedOutput: string,
  issues: ValidationIssue[]
): string {
  const issueLines = issues.map((issue) => `- ${issue.path}: ${issue.message}`).join("\n");

  return [
    "Repair the retry JSON. Return JSON only.",
    "",
    "Original requirements:",
    buildRetryPrompt(input, lesson),
    "",
    "Problems to fix:",
    issueLines || "- The response was not valid JSON.",
    "",
    "Broken output:",
    failedOutput.slice(0, 2_000)
  ].join("\n");
}
