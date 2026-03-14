# Seedling Lesson Engine

Ollama-backed lesson generation for the Seedling MVP.

## Exports

```ts
generateLesson(seed: SeedPayload): Promise<Lesson>
generateRetryExplanation(input: RetryRequest, lesson: Lesson): Promise<RetryResponse>
createLessonEngine(config?: Partial<LessonEngineConfig>): LessonEngine
```

## Defaults

- model: `gemma3:4b`
- base URL: `http://127.0.0.1:11434`
- temperature: `0.15`
- lesson max tokens: `2600`
- retry max tokens: `220`
- request timeout: `120000`
- fallback fixture: `packages/lesson-engine/fixtures/fallback-fractions-lesson.json`

## Environment Variables

- `OLLAMA_BASE_URL`
- `OLLAMA_MODEL`
- `OLLAMA_TEMPERATURE`
- `OLLAMA_LESSON_MAX_TOKENS`
- `OLLAMA_RETRY_MAX_TOKENS`
- `OLLAMA_REQUEST_TIMEOUT_MS`
- `LESSON_ENGINE_ENABLE_FALLBACK`

## Package Commands

```bash
cd packages/lesson-engine
npm install
npm run typecheck
npm test
npm run build
```

## Example

```ts
import { generateLesson } from "./dist/index.js";

const lesson = await generateLesson({
  raw: "G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual",
  grade: "5",
  subject: "math",
  topic: "fractions",
  language: "English",
  context: "Pizza",
  mode: "visual"
});

console.log(lesson.lesson_title);
```
