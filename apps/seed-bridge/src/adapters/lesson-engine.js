import { access } from "node:fs/promises";
import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { HttpError } from "../errors.js";
import { validateLesson } from "../contracts.js";
import { buildFixtureLesson, buildFixtureRetryResponse } from "./fixture-lesson.js";

const currentDirectory = dirname(fileURLToPath(import.meta.url));
const defaultRuntimeModulePath = resolve(
  currentDirectory,
  "../../../../packages/lesson-engine/src/index.js",
);

async function loadRuntimeModule(runtimeModulePath) {
  try {
    await access(runtimeModulePath);
  } catch {
    return null;
  }

  const runtimeModule = await import(pathToFileURL(runtimeModulePath).href);

  if (
    typeof runtimeModule.generateLesson !== "function" ||
    typeof runtimeModule.retryExplanation !== "function"
  ) {
    return null;
  }

  return runtimeModule;
}

function assertValidLesson(lesson) {
  const validation = validateLesson(lesson);

  if (!validation.valid) {
    throw new HttpError(
      502,
      "INVALID_LESSON_RESPONSE",
      "Lesson engine returned invalid lesson JSON.",
      validation.errors,
    );
  }
}

export function createLessonEngineAdapter({
  env = process.env,
  runtimeModulePath = env.SEED_BRIDGE_LESSON_ENGINE_PATH
    ? isAbsolute(env.SEED_BRIDGE_LESSON_ENGINE_PATH)
      ? env.SEED_BRIDGE_LESSON_ENGINE_PATH
      : resolve(process.cwd(), env.SEED_BRIDGE_LESSON_ENGINE_PATH)
    : defaultRuntimeModulePath,
  useFixture = env.SEED_BRIDGE_FIXTURE_MODE !== "false",
  now = () => new Date(),
} = {}) {
  let runtimeModulePromise = null;

  async function getRuntimeModule() {
    if (!runtimeModulePromise) {
      runtimeModulePromise = loadRuntimeModule(runtimeModulePath);
    }

    return runtimeModulePromise;
  }

  return {
    async generateLesson({ seed, guidance }) {
      const runtimeModule = await getRuntimeModule();

      if (runtimeModule) {
        const lesson = await runtimeModule.generateLesson({ seed, guidance });
        assertValidLesson(lesson);
        return lesson;
      }

      if (!useFixture) {
        throw new HttpError(
          503,
          "LESSON_RUNTIME_UNAVAILABLE",
          "Lesson runtime is unavailable and fixture mode is disabled.",
        );
      }

      const lesson = buildFixtureLesson(seed, now());
      if (guidance) {
        lesson.source_guidance = guidance;
      }
      assertValidLesson(lesson);
      return lesson;
    },

    async retryExplanation({ lessonId, questionId, selectedAnswer, seed }) {
      const runtimeModule = await getRuntimeModule();

      if (runtimeModule) {
        return runtimeModule.retryExplanation({
          lessonId,
          questionId,
          selectedAnswer,
          seed,
        });
      }

      return buildFixtureRetryResponse({
        lessonId,
        questionId,
        selectedAnswer,
        seed,
      });
    },
  };
}
