import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

import { buildFallbackLesson, createLessonEngine, DEFAULT_FALLBACK_LESSON_PATH, validateLesson } from "../dist/index.js";

const canonicalSeed = {
  raw: "G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual",
  grade: "5",
  subject: "math",
  topic: "fractions",
  language: "English",
  context: "Pizza",
  mode: "visual"
};

function mockJsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json"
    }
  });
}

test("fallback lesson path exists and fixture validates", () => {
  assert.match(DEFAULT_FALLBACK_LESSON_PATH, /fallback-fractions-lesson\.json$/);
  const lesson = buildFallbackLesson(canonicalSeed, "fallback-fixture");
  const validatedLesson = validateLesson(lesson);
  assert.equal(validatedLesson.lesson_id, "lesson_g5_fractions_pizza");
});

test("generateLesson falls back when Ollama is unavailable", async () => {
  const engine = createLessonEngine({
    fetchImpl: async () => {
      throw new TypeError("fetch failed");
    }
  });

  const lesson = await engine.generateLesson(canonicalSeed);
  assert.equal(lesson.schema_version, "1.0");
  assert.match(lesson.metadata.model, /grounded-fallback/);
});

test("generateLesson retries once after invalid model output", async () => {
  let calls = 0;
  const validLesson = buildFallbackLesson(canonicalSeed, "llama3.2:1b");

  const engine = createLessonEngine({
    enableFallback: false,
    fetchImpl: async () => {
      calls += 1;

      if (calls === 1) {
        return mockJsonResponse({
          response: "not json at all",
          total_duration: 100_000_000
        });
      }

      return mockJsonResponse({
        response: JSON.stringify(validLesson),
        total_duration: 120_000_000
      });
    }
  });

  const lesson = await engine.generateLesson(canonicalSeed);
  assert.equal(calls, 2);
  assert.equal(lesson.lesson_title, validLesson.lesson_title);
});

test("generateRetryExplanation falls back when Ollama is unavailable", async () => {
  const lesson = buildFallbackLesson(canonicalSeed, "fallback-fixture");
  const engine = createLessonEngine({
    fetchImpl: async () => {
      throw new TypeError("fetch failed");
    }
  });

  const response = await engine.generateRetryExplanation(
    {
      lessonId: lesson.lesson_id,
      questionId: "q1",
      selectedAnswer: "1/3"
    },
    lesson
  );

  assert.equal(response.lessonId, lesson.lesson_id);
  assert.ok(response.retry_explanation.length > 0);
  assert.ok(response.coaching_tip.length > 0);
});

test("bridge-facing src entrypoint caches generated lessons for retryExplanation", async () => {
  const childScript = `
    import { generateLesson, retryExplanation } from './src/index.js';

    const seed = ${JSON.stringify(canonicalSeed)};
    const lesson = await generateLesson({ seed });
    const retry = await retryExplanation({
      lessonId: lesson.lesson_id,
      questionId: 'q1',
      selectedAnswer: '1/3'
    });

    console.log(JSON.stringify({ lessonId: lesson.lesson_id, retry }));
  `;

  const result = spawnSync(process.execPath, ["--input-type=module", "-e", childScript], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      OLLAMA_BASE_URL: "http://127.0.0.1:1",
      LESSON_ENGINE_ENABLE_FALLBACK: "true"
    },
    encoding: "utf8"
  });

  assert.equal(result.status, 0, result.stderr);

  const parsed = JSON.parse(result.stdout.trim());
  assert.equal(parsed.retry.lessonId, parsed.lessonId);
  assert.equal(typeof parsed.retry.retry_explanation, "string");
  assert.equal(typeof parsed.retry.coaching_tip, "string");
});
