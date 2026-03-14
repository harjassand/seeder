import {
  fractionsLessonFixture,
  getLessonValidationErrors,
  isLesson,
  validateLesson,
} from "../../packages/contracts/src/index.js";

describe("lesson schema validation", () => {
  it("accepts the shared fractions fixture", () => {
    expect(validateLesson(fractionsLessonFixture)).toEqual(
      fractionsLessonFixture,
    );
    expect(isLesson(fractionsLessonFixture)).toBe(true);
    expect(getLessonValidationErrors(fractionsLessonFixture)).toEqual([]);
  });

  it("flags broken lesson payloads", () => {
    const brokenLesson = {
      ...fractionsLessonFixture,
      vocabulary: [
        ...fractionsLessonFixture.vocabulary,
        { word: "extra", definition: "Too many items." },
      ],
    };

    expect(isLesson(brokenLesson)).toBe(false);
    expect(getLessonValidationErrors(brokenLesson)[0]).toContain("/vocabulary");
  });
});
