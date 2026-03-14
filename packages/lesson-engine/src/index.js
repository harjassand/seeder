import { access } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

const runtimeModuleUrl = new URL("../dist/index.js", import.meta.url);
const runtimeModulePath = fileURLToPath(runtimeModuleUrl);
const lessonCache = new Map();

let runtimeModulePromise;

async function loadRuntimeModule() {
  if (!runtimeModulePromise) {
    runtimeModulePromise = (async () => {
      try {
        await access(runtimeModulePath);
      } catch {
        throw new Error(
          "Lesson engine build output is missing. Run `npm run build --workspace @seedling/lesson-engine` first."
        );
      }

      return import(pathToFileURL(runtimeModulePath).href);
    })();
  }

  return runtimeModulePromise;
}

function normalizeGenerationInput(input) {
  if (input && typeof input === "object" && "seed" in input) {
    return {
      seed: input.seed,
      guidance: input.guidance ?? null
    };
  }

  return {
    seed: input,
    guidance: null
  };
}

export async function generateLesson(input) {
  const runtimeModule = await loadRuntimeModule();
  const generationInput = normalizeGenerationInput(input);
  const lesson = await runtimeModule.generateLesson(generationInput);

  lessonCache.set(lesson.lesson_id, lesson);
  return lesson;
}

async function readLessonForRetry(input, runtimeModule) {
  const cachedLesson = lessonCache.get(input.lessonId);
  if (cachedLesson) {
    return cachedLesson;
  }

  if (input.seed) {
    const generatedLesson = await runtimeModule.generateLesson(input.seed);
    lessonCache.set(generatedLesson.lesson_id, generatedLesson);
    return generatedLesson;
  }

  throw new Error(
    `Lesson ${input.lessonId} is not in the runtime cache. Call generateLesson first or provide the parsed seed.`
  );
}

export async function generateRetryExplanation(input, lesson) {
  const runtimeModule = await loadRuntimeModule();
  const resolvedLesson = lesson ?? (await readLessonForRetry(input, runtimeModule));
  const response = await runtimeModule.generateRetryExplanation(
    {
      lessonId: input.lessonId,
      questionId: input.questionId,
      selectedAnswer: input.selectedAnswer
    },
    resolvedLesson
  );

  lessonCache.set(resolvedLesson.lesson_id, resolvedLesson);
  return response;
}

export async function retryExplanation(input) {
  return generateRetryExplanation(input);
}

export async function createLessonEngine(config) {
  const runtimeModule = await loadRuntimeModule();
  return runtimeModule.createLessonEngine(config);
}

export async function getCachedLesson(lessonId) {
  return lessonCache.get(lessonId) ?? null;
}
