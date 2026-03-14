import type { AnySchemaObject } from "ajv";

export const lessonSchema: AnySchemaObject = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://seedling.local/schemas/lesson.schema.json",
  title: "Seedling Lesson",
  type: "object",
  additionalProperties: false,
  required: [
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
  ],
  properties: {
    schema_version: {
      type: "string",
      const: "1.0",
    },
    lesson_id: {
      type: "string",
      minLength: 1,
    },
    seed: {
      type: "object",
      additionalProperties: false,
      required: [
        "raw",
        "grade",
        "subject",
        "topic",
        "language",
        "context",
        "mode",
      ],
      properties: {
        raw: {
          type: "string",
          minLength: 1,
        },
        grade: {
          type: "string",
          minLength: 1,
        },
        subject: {
          type: "string",
          minLength: 1,
        },
        topic: {
          type: "string",
          minLength: 1,
        },
        language: {
          type: "string",
          minLength: 1,
        },
        context: {
          type: "string",
          minLength: 1,
        },
        mode: {
          type: "string",
          minLength: 1,
        },
      },
    },
    metadata: {
      type: "object",
      additionalProperties: false,
      required: [
        "generated_at",
        "runtime",
        "model",
        "language",
        "subject",
        "topic",
        "estimated_minutes",
      ],
      properties: {
        generated_at: {
          type: "string",
          format: "date-time",
        },
        runtime: {
          type: "string",
          const: "ollama",
        },
        model: {
          type: "string",
          minLength: 1,
        },
        language: {
          type: "string",
          minLength: 1,
        },
        subject: {
          type: "string",
          minLength: 1,
        },
        topic: {
          type: "string",
          minLength: 1,
        },
        estimated_minutes: {
          type: "integer",
          minimum: 3,
          maximum: 20,
        },
      },
    },
    lesson_title: {
      type: "string",
      minLength: 1,
    },
    hook: {
      type: "string",
      minLength: 1,
      maxLength: 240,
    },
    explanation: {
      type: "string",
      minLength: 1,
      maxLength: 2200,
    },
    lesson_sections: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "body"],
        properties: {
          title: {
            type: "string",
            minLength: 1,
            maxLength: 120,
          },
          body: {
            type: "string",
            minLength: 1,
            maxLength: 520,
          },
        },
      },
    },
    key_takeaways: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "string",
        minLength: 1,
        maxLength: 180,
      },
    },
    worked_examples: {
      type: "array",
      minItems: 2,
      maxItems: 2,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "walkthrough", "check_question", "answer"],
        properties: {
          title: {
            type: "string",
            minLength: 1,
            maxLength: 120,
          },
          walkthrough: {
            type: "string",
            minLength: 1,
            maxLength: 520,
          },
          check_question: {
            type: "string",
            minLength: 1,
            maxLength: 200,
          },
          answer: {
            type: "string",
            minLength: 1,
            maxLength: 260,
          },
        },
      },
    },
    guided_practice: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "prompt", "hint", "expected_answer"],
        properties: {
          id: {
            type: "string",
            minLength: 1,
            maxLength: 12,
          },
          prompt: {
            type: "string",
            minLength: 1,
            maxLength: 240,
          },
          hint: {
            type: "string",
            minLength: 1,
            maxLength: 180,
          },
          expected_answer: {
            type: "string",
            minLength: 1,
            maxLength: 260,
          },
        },
      },
    },
    source_guidance: {
      type: "object",
      additionalProperties: false,
      required: [
        "source_title",
        "focus_heading",
        "focus_summary",
        "learning_goals",
        "reference_points",
        "source_excerpt",
      ],
      properties: {
        source_title: {
          type: "string",
          minLength: 1,
          maxLength: 160,
        },
        focus_heading: {
          type: "string",
          minLength: 1,
          maxLength: 160,
        },
        focus_summary: {
          type: "string",
          minLength: 1,
          maxLength: 520,
        },
        learning_goals: {
          type: "array",
          minItems: 3,
          maxItems: 5,
          items: {
            type: "string",
            minLength: 1,
            maxLength: 180,
          },
        },
        reference_points: {
          type: "array",
          minItems: 3,
          maxItems: 5,
          items: {
            type: "string",
            minLength: 1,
            maxLength: 180,
          },
        },
        source_excerpt: {
          type: "string",
          minLength: 1,
          maxLength: 1200,
        },
      },
    },
    vocabulary: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["word", "definition"],
        properties: {
          word: {
            type: "string",
            minLength: 1,
          },
          definition: {
            type: "string",
            minLength: 1,
            maxLength: 160,
          },
        },
      },
    },
    examples: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "string",
        minLength: 1,
        maxLength: 200,
      },
    },
    quiz: {
      type: "array",
      minItems: 5,
      maxItems: 5,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "question", "options", "answer", "explanation"],
        properties: {
          id: {
            type: "string",
            minLength: 1,
          },
          question: {
            type: "string",
            minLength: 1,
            maxLength: 240,
          },
          options: {
            type: "array",
            minItems: 4,
            maxItems: 4,
            items: {
              type: "string",
              minLength: 1,
              maxLength: 80,
            },
          },
          answer: {
            type: "string",
            minLength: 1,
          },
          explanation: {
            type: "string",
            minLength: 1,
            maxLength: 260,
          },
        },
      },
    },
    retry_explanation: {
      type: "string",
      minLength: 1,
      maxLength: 500,
    },
  },
};
