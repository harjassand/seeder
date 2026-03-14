function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function joinPath(basePath, key) {
  return `${basePath}/${key}`.replace(/\/+/g, "/");
}

function pushError(errors, instancePath, message, keyword) {
  errors.push({
    instancePath,
    message,
    keyword,
  });
}

function validateExactKeys(value, keys, basePath, errors) {
  validateExactKeysWithRequired(value, keys, keys, basePath, errors);
}

function validateExactKeysWithRequired(value, keys, requiredKeys, basePath, errors) {
  for (const key of requiredKeys) {
    if (!(key in value)) {
      pushError(errors, joinPath(basePath, key), "is required", "required");
    }
  }

  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) {
      pushError(
        errors,
        joinPath(basePath, key),
        "must NOT have additional properties",
        "additionalProperties",
      );
    }
  }
}

function validateString(value, basePath, errors, { min = 1, max, exact } = {}) {
  if (typeof value !== "string") {
    pushError(errors, basePath, "must be a string", "type");
    return;
  }

  if (value.length < min) {
    pushError(errors, basePath, `must NOT have fewer than ${min} characters`, "minLength");
  }

  if (typeof max === "number" && value.length > max) {
    pushError(errors, basePath, `must NOT have more than ${max} characters`, "maxLength");
  }

  if (exact !== undefined && value !== exact) {
    pushError(errors, basePath, `must equal ${JSON.stringify(exact)}`, "const");
  }
}

function validateSeed(seed, basePath, errors) {
  const keys = ["raw", "grade", "subject", "topic", "language", "context", "mode"];

  if (!isPlainObject(seed)) {
    pushError(errors, basePath, "must be an object", "type");
    return;
  }

  validateExactKeys(seed, keys, basePath, errors);

  for (const key of keys) {
    if (key in seed) {
      validateString(seed[key], joinPath(basePath, key), errors);
    }
  }
}

function validateMetadata(metadata, basePath, errors) {
  const keys = [
    "generated_at",
    "runtime",
    "model",
    "language",
    "subject",
    "topic",
    "estimated_minutes",
  ];

  if (!isPlainObject(metadata)) {
    pushError(errors, basePath, "must be an object", "type");
    return;
  }

  validateExactKeys(metadata, keys, basePath, errors);

  if ("generated_at" in metadata) {
    validateString(metadata.generated_at, joinPath(basePath, "generated_at"), errors);

    if (Number.isNaN(Date.parse(metadata.generated_at))) {
      pushError(
        errors,
        joinPath(basePath, "generated_at"),
        "must be a valid date-time string",
        "format",
      );
    }
  }

  if ("runtime" in metadata) {
    validateString(metadata.runtime, joinPath(basePath, "runtime"), errors, {
      exact: "ollama",
    });
  }

  for (const key of ["model", "language", "subject", "topic"]) {
    if (key in metadata) {
      validateString(metadata[key], joinPath(basePath, key), errors);
    }
  }

  if ("estimated_minutes" in metadata) {
    if (!Number.isInteger(metadata.estimated_minutes)) {
      pushError(
        errors,
        joinPath(basePath, "estimated_minutes"),
        "must be an integer",
        "type",
      );
    } else if (metadata.estimated_minutes < 3 || metadata.estimated_minutes > 20) {
      pushError(
        errors,
        joinPath(basePath, "estimated_minutes"),
        "must be between 3 and 20",
        "range",
      );
    }
  }
}

function validateVocabulary(vocabulary, basePath, errors) {
  if (!Array.isArray(vocabulary)) {
    pushError(errors, basePath, "must be an array", "type");
    return;
  }

  if (vocabulary.length !== 3) {
    pushError(errors, basePath, "must contain exactly 3 items", "length");
  }

  vocabulary.forEach((item, index) => {
    const itemPath = joinPath(basePath, index);

    if (!isPlainObject(item)) {
      pushError(errors, itemPath, "must be an object", "type");
      return;
    }

    validateExactKeys(item, ["word", "definition"], itemPath, errors);

    if ("word" in item) {
      validateString(item.word, joinPath(itemPath, "word"), errors);
    }

    if ("definition" in item) {
      validateString(item.definition, joinPath(itemPath, "definition"), errors, { max: 160 });
    }
  });
}

function validateLessonSections(lessonSections, basePath, errors) {
  if (!Array.isArray(lessonSections)) {
    pushError(errors, basePath, "must be an array", "type");
    return;
  }

  if (lessonSections.length !== 3) {
    pushError(errors, basePath, "must contain exactly 3 items", "length");
  }

  lessonSections.forEach((item, index) => {
    const itemPath = joinPath(basePath, index);

    if (!isPlainObject(item)) {
      pushError(errors, itemPath, "must be an object", "type");
      return;
    }

    validateExactKeys(item, ["title", "body"], itemPath, errors);

    if ("title" in item) {
      validateString(item.title, joinPath(itemPath, "title"), errors, { max: 120 });
    }

    if ("body" in item) {
      validateString(item.body, joinPath(itemPath, "body"), errors, { max: 520 });
    }
  });
}

function validateKeyTakeaways(keyTakeaways, basePath, errors) {
  if (!Array.isArray(keyTakeaways)) {
    pushError(errors, basePath, "must be an array", "type");
    return;
  }

  if (keyTakeaways.length !== 3) {
    pushError(errors, basePath, "must contain exactly 3 items", "length");
  }

  keyTakeaways.forEach((item, index) => {
    validateString(item, joinPath(basePath, index), errors, { max: 180 });
  });
}

function validateWorkedExamples(workedExamples, basePath, errors) {
  if (!Array.isArray(workedExamples)) {
    pushError(errors, basePath, "must be an array", "type");
    return;
  }

  if (workedExamples.length !== 2) {
    pushError(errors, basePath, "must contain exactly 2 items", "length");
  }

  workedExamples.forEach((item, index) => {
    const itemPath = joinPath(basePath, index);

    if (!isPlainObject(item)) {
      pushError(errors, itemPath, "must be an object", "type");
      return;
    }

    validateExactKeys(item, ["title", "walkthrough", "check_question", "answer"], itemPath, errors);

    if ("title" in item) {
      validateString(item.title, joinPath(itemPath, "title"), errors, { max: 120 });
    }

    if ("walkthrough" in item) {
      validateString(item.walkthrough, joinPath(itemPath, "walkthrough"), errors, { max: 520 });
    }

    if ("check_question" in item) {
      validateString(item.check_question, joinPath(itemPath, "check_question"), errors, { max: 200 });
    }

    if ("answer" in item) {
      validateString(item.answer, joinPath(itemPath, "answer"), errors, { max: 260 });
    }
  });
}

function validateGuidedPractice(guidedPractice, basePath, errors) {
  if (!Array.isArray(guidedPractice)) {
    pushError(errors, basePath, "must be an array", "type");
    return;
  }

  if (guidedPractice.length !== 3) {
    pushError(errors, basePath, "must contain exactly 3 items", "length");
  }

  guidedPractice.forEach((item, index) => {
    const itemPath = joinPath(basePath, index);

    if (!isPlainObject(item)) {
      pushError(errors, itemPath, "must be an object", "type");
      return;
    }

    validateExactKeys(item, ["id", "prompt", "hint", "expected_answer"], itemPath, errors);

    if ("id" in item) {
      validateString(item.id, joinPath(itemPath, "id"), errors, { max: 12 });
    }

    if ("prompt" in item) {
      validateString(item.prompt, joinPath(itemPath, "prompt"), errors, { max: 240 });
    }

    if ("hint" in item) {
      validateString(item.hint, joinPath(itemPath, "hint"), errors, { max: 180 });
    }

    if ("expected_answer" in item) {
      validateString(item.expected_answer, joinPath(itemPath, "expected_answer"), errors, { max: 260 });
    }
  });
}

function validateSourceGuidance(sourceGuidance, basePath, errors) {
  const keys = [
    "source_title",
    "focus_heading",
    "focus_summary",
    "learning_goals",
    "reference_points",
    "source_excerpt",
  ];

  if (!isPlainObject(sourceGuidance)) {
    pushError(errors, basePath, "must be an object", "type");
    return;
  }

  validateExactKeys(sourceGuidance, keys, basePath, errors);

  if ("source_title" in sourceGuidance) {
    validateString(sourceGuidance.source_title, joinPath(basePath, "source_title"), errors, { max: 160 });
  }

  if ("focus_heading" in sourceGuidance) {
    validateString(sourceGuidance.focus_heading, joinPath(basePath, "focus_heading"), errors, { max: 160 });
  }

  if ("focus_summary" in sourceGuidance) {
    validateString(sourceGuidance.focus_summary, joinPath(basePath, "focus_summary"), errors, { max: 520 });
  }

  if ("learning_goals" in sourceGuidance) {
    if (!Array.isArray(sourceGuidance.learning_goals)) {
      pushError(errors, joinPath(basePath, "learning_goals"), "must be an array", "type");
    } else {
      if (sourceGuidance.learning_goals.length < 3 || sourceGuidance.learning_goals.length > 5) {
        pushError(errors, joinPath(basePath, "learning_goals"), "must contain between 3 and 5 items", "length");
      }

      sourceGuidance.learning_goals.forEach((item, index) => {
        validateString(item, joinPath(joinPath(basePath, "learning_goals"), index), errors, { max: 180 });
      });
    }
  }

  if ("reference_points" in sourceGuidance) {
    if (!Array.isArray(sourceGuidance.reference_points)) {
      pushError(errors, joinPath(basePath, "reference_points"), "must be an array", "type");
    } else {
      if (sourceGuidance.reference_points.length < 3 || sourceGuidance.reference_points.length > 5) {
        pushError(errors, joinPath(basePath, "reference_points"), "must contain between 3 and 5 items", "length");
      }

      sourceGuidance.reference_points.forEach((item, index) => {
        validateString(item, joinPath(joinPath(basePath, "reference_points"), index), errors, { max: 180 });
      });
    }
  }

  if ("source_excerpt" in sourceGuidance) {
    validateString(sourceGuidance.source_excerpt, joinPath(basePath, "source_excerpt"), errors, { max: 1200 });
  }
}

function validateExamples(examples, basePath, errors) {
  if (!Array.isArray(examples)) {
    pushError(errors, basePath, "must be an array", "type");
    return;
  }

  if (examples.length !== 3) {
    pushError(errors, basePath, "must contain exactly 3 items", "length");
  }

  examples.forEach((item, index) => {
    validateString(item, joinPath(basePath, index), errors, { max: 200 });
  });
}

function validateQuiz(quiz, basePath, errors) {
  if (!Array.isArray(quiz)) {
    pushError(errors, basePath, "must be an array", "type");
    return;
  }

  if (quiz.length !== 5) {
    pushError(errors, basePath, "must contain exactly 5 items", "length");
  }

  quiz.forEach((item, index) => {
    const itemPath = joinPath(basePath, index);

    if (!isPlainObject(item)) {
      pushError(errors, itemPath, "must be an object", "type");
      return;
    }

    validateExactKeys(item, ["id", "question", "options", "answer", "explanation"], itemPath, errors);

    if ("id" in item) {
      validateString(item.id, joinPath(itemPath, "id"), errors);
    }

    if ("question" in item) {
      validateString(item.question, joinPath(itemPath, "question"), errors, { max: 240 });
    }

    if ("options" in item) {
      if (!Array.isArray(item.options)) {
        pushError(errors, joinPath(itemPath, "options"), "must be an array", "type");
      } else {
        if (item.options.length !== 4) {
          pushError(
            errors,
            joinPath(itemPath, "options"),
            "must contain exactly 4 items",
            "length",
          );
        }

        item.options.forEach((option, optionIndex) => {
          validateString(option, joinPath(joinPath(itemPath, "options"), optionIndex), errors, {
            max: 80,
          });
        });
      }
    }

    if ("answer" in item) {
      validateString(item.answer, joinPath(itemPath, "answer"), errors);
    }

    if ("explanation" in item) {
      validateString(item.explanation, joinPath(itemPath, "explanation"), errors, { max: 260 });
    }
  });
}

export function validateLesson(lesson) {
  const errors = [];
  const keys = [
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
  ];
  const requiredKeys = keys.filter((key) => key !== "source_guidance");

  if (!isPlainObject(lesson)) {
    pushError(errors, "/", "must be an object", "type");
    return {
      valid: false,
      errors,
    };
  }

  validateExactKeysWithRequired(lesson, keys, requiredKeys, "", errors);

  if ("schema_version" in lesson) {
    validateString(lesson.schema_version, "/schema_version", errors, { exact: "1.0" });
  }

  if ("lesson_id" in lesson) {
    validateString(lesson.lesson_id, "/lesson_id", errors);
  }

  if ("seed" in lesson) {
    validateSeed(lesson.seed, "/seed", errors);
  }

  if ("metadata" in lesson) {
    validateMetadata(lesson.metadata, "/metadata", errors);
  }

  if ("lesson_title" in lesson) {
    validateString(lesson.lesson_title, "/lesson_title", errors);
  }

  if ("hook" in lesson) {
    validateString(lesson.hook, "/hook", errors, { max: 240 });
  }

  if ("explanation" in lesson) {
    validateString(lesson.explanation, "/explanation", errors, { max: 2200 });
  }

  if ("lesson_sections" in lesson) {
    validateLessonSections(lesson.lesson_sections, "/lesson_sections", errors);
  }

  if ("key_takeaways" in lesson) {
    validateKeyTakeaways(lesson.key_takeaways, "/key_takeaways", errors);
  }

  if ("worked_examples" in lesson) {
    validateWorkedExamples(lesson.worked_examples, "/worked_examples", errors);
  }

  if ("guided_practice" in lesson) {
    validateGuidedPractice(lesson.guided_practice, "/guided_practice", errors);
  }

  if ("source_guidance" in lesson) {
    validateSourceGuidance(lesson.source_guidance, "/source_guidance", errors);
  }

  if ("vocabulary" in lesson) {
    validateVocabulary(lesson.vocabulary, "/vocabulary", errors);
  }

  if ("examples" in lesson) {
    validateExamples(lesson.examples, "/examples", errors);
  }

  if ("quiz" in lesson) {
    validateQuiz(lesson.quiz, "/quiz", errors);
  }

  if ("retry_explanation" in lesson) {
    validateString(lesson.retry_explanation, "/retry_explanation", errors, { max: 500 });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
