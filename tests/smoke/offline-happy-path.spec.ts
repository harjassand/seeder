import {
  canonicalSeedString,
  fractionsLessonFixture,
  fractionsRetryRequest,
  fractionsRetryResponse,
  validateLesson,
} from "../../packages/contracts/src/index.js";
import { parseSeed } from "../../packages/seed-core/src/index.js";
import {
  createMemoryStorage,
  createSeedlingStorage,
} from "../../packages/storage/src/index.js";

describe("offline happy path smoke", () => {
  it("walks the canonical fixture from parsed seed through local history persistence", () => {
    const parsedSeed = parseSeed(canonicalSeedString);
    const lesson = validateLesson(fractionsLessonFixture);
    const storage = createSeedlingStorage({
      storage: createMemoryStorage(),
      namespace: "smoke",
    });

    storage.saveLesson({
      lessonId: lesson.lesson_id,
      seed: lesson.seed.raw,
      generatedAt: lesson.metadata.generated_at,
      lessonTitle: lesson.lesson_title,
    });

    storage.saveQuizAttempt({
      lessonId: lesson.lesson_id,
      questionId: fractionsRetryRequest.questionId,
      selectedAnswer: fractionsRetryRequest.selectedAnswer,
      correct: false,
      answeredAt: "2026-03-14T00:05:00.000Z",
    });

    expect(lesson.seed).toEqual(parsedSeed);
    expect(fractionsRetryResponse.lessonId).toBe(lesson.lesson_id);
    expect(fractionsRetryResponse.retry_explanation).toBe(
      lesson.retry_explanation,
    );
    expect(storage.listLessons()).toEqual([
      {
        lessonId: lesson.lesson_id,
        seed: canonicalSeedString,
        generatedAt: lesson.metadata.generated_at,
        lessonTitle: lesson.lesson_title,
      },
    ]);
    expect(storage.listQuizAttempts(lesson.lesson_id)).toEqual([
      {
        lessonId: lesson.lesson_id,
        questionId: "q1",
        selectedAnswer: "1/2",
        correct: false,
        answeredAt: "2026-03-14T00:05:00.000Z",
      },
    ]);
  });
});
