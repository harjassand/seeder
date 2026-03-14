# Seedling MVP Contracts

This document is the frozen interface contract for the MVP. Agents should implement against this document and the JSON schema without changing field names casually.

## Canonical Seed String

Use this format:

```text
G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual
```

Field order is fixed for the MVP:

1. `G<grade>`
2. `<subject>`
3. `<topic>`
4. `Lang:<language>`
5. `Ctx:<context>`
6. `Mode:<mode>`

## Parsed Seed Object

```ts
type SeedPayload = {
  raw: string;
  grade: string;
  subject: string;
  topic: string;
  language: string;
  context: string;
  mode: string;
};
```

Normalization rules:

- `grade` is the number only, for example `"5"`
- `subject` is lowercase in code, for example `"math"`
- `topic` is lowercase in code, for example `"fractions"`
- `language` is title case for display, for example `"English"`
- `context` keeps meaningful casing for display
- `mode` is lowercase in code, for example `"visual"`

## Lesson Output Contract

The model must return valid JSON matching [docs/contracts/lesson.schema.json](/Users/harjas/seeder/docs/contracts/lesson.schema.json).

The important lesson fields are:

```ts
type Lesson = {
  schema_version: "1.0";
  lesson_id: string;
  seed: SeedPayload;
  metadata: {
    generated_at: string;
    runtime: "ollama";
    model: string;
    language: string;
    subject: string;
    topic: string;
    estimated_minutes: number;
  };
  lesson_title: string;
  hook: string;
  explanation: string;
  vocabulary: Array<{
    word: string;
    definition: string;
  }>;
  examples: string[];
  quiz: Array<{
    id: string;
    question: string;
    options: string[];
    answer: string;
    explanation: string;
  }>;
  retry_explanation: string;
};
```

Frozen MVP expectations:

- `vocabulary` must contain exactly 3 items
- `examples` must contain exactly 3 items
- `quiz` must contain exactly 5 items
- each quiz item must have exactly 4 options
- language should be age-appropriate and concise
- output must not contain markdown

## Retry Contract

When the student gets a question wrong, the app calls the retry path with this payload:

```ts
type RetryRequest = {
  lessonId: string;
  questionId: string;
  selectedAnswer: string;
};
```

Response:

```ts
type RetryResponse = {
  lessonId: string;
  retry_explanation: string;
  coaching_tip: string;
};
```

## HTTP API Contract

### `GET /api/health`

Returns:

```json
{
  "ok": true
}
```

### `POST /api/parse-seed`

Request:

```json
{
  "seed": "G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual"
}
```

Response:

```json
{
  "seed": {
    "raw": "G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual",
    "grade": "5",
    "subject": "math",
    "topic": "fractions",
    "language": "English",
    "context": "Pizza",
    "mode": "visual"
  }
}
```

### `POST /api/generate-lesson`

Request:

```json
{
  "seed": "G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual"
}
```

Response:

```json
{
  "lesson": {}
}
```

Where `lesson` matches the lesson schema exactly.

### `POST /api/retry-explanation`

Request:

```json
{
  "lessonId": "lesson_g5_fractions_pizza",
  "questionId": "q1",
  "selectedAnswer": "1/2"
}
```

Response:

```json
{
  "lessonId": "lesson_g5_fractions_pizza",
  "retry_explanation": "Think about one slice out of four equal slices.",
  "coaching_tip": "Count the total slices first, then count the slices eaten."
}
```

### `POST /webhooks/twilio`

Request body:

- standard Twilio webhook payload

Behavior:

- extract message body as the raw seed
- parse and store it
- optionally trigger generation
- always return `200`

Twilio is optional for the first working MVP.

## Local Storage Contract

Store these records in browser-local persistence:

```ts
type StoredLessonRecord = {
  lessonId: string;
  seed: string;
  generatedAt: string;
  lessonTitle: string;
};

type QuizAttemptRecord = {
  lessonId: string;
  questionId: string;
  selectedAnswer: string;
  correct: boolean;
  answeredAt: string;
};
```

## Example Lesson

Use this sample for mocks and tests:

- grade: 5
- subject: math
- topic: fractions
- language: English
- context: Pizza
- mode: visual

This example should exist as a fixture in `packages/contracts` once Agent 4 implements it.
