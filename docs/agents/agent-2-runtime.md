# Codex Agent 2: Local Lesson Runtime

## Mission

Build the local generation engine that turns a parsed seed into schema-valid lesson JSON using Ollama.

## You Own

- `packages/lesson-engine/**`

Do not edit:

- UI code
- Express route files
- seed parser files
- shared contract files
- root config files

## Core Responsibility

Implement these functions behind a clean package interface:

```ts
generateLesson(seed: SeedPayload): Promise<Lesson>
generateRetryExplanation(input: RetryRequest, lesson: Lesson): Promise<RetryResponse>
```

The bridge server will call these functions. The UI must not call Ollama directly.

## Hard Constraints

- use the frozen lesson schema
- output valid JSON only
- keep generations short
- retry once if the first model output fails validation
- include a fallback fixture path if Ollama is unavailable

## Prompt Requirements

The prompt should force:

- grade-appropriate language
- the requested language
- the requested local context
- exactly 3 vocabulary items
- exactly 3 examples
- exactly 5 quiz questions
- exactly 4 options per question
- one retry explanation
- no markdown
- no extra commentary

## Suggested Package Layout

```text
packages/lesson-engine/src/
  index.ts
  generate-lesson.ts
  generate-retry.ts
  ollama-client.ts
  prompts.ts
  validate.ts
  fallback.ts
```

## Runtime Notes

- prefer a small quantized model suitable for a laptop demo
- keep temperature low
- cap output tokens
- normalize response text before JSON parse
- validate against the shared schema before returning

## Required Behavior

`generateLesson` should:

1. accept a parsed `SeedPayload`
2. build a constrained prompt
3. call Ollama locally
4. parse JSON
5. validate against schema
6. repair or retry once if invalid
7. return a valid `Lesson`

`generateRetryExplanation` should:

1. receive the lesson and wrong answer context
2. generate a simpler explanation
3. return `retry_explanation` and `coaching_tip`
4. keep the text short and age-appropriate

## Non-Goals

- no Express routes
- no Twilio code
- no React components
- no persistence layer

## Acceptance Criteria

- sample seed generates valid lesson JSON
- invalid model output does not leak to callers
- retry explanation returns in the frozen API shape
- a local fallback can keep the demo alive if Ollama fails
- the package is callable by Agent 3 without any temporary stubs left in place

## Handoff

When done, provide:

- model name used
- average generation time after warm start
- any schema edge cases the bridge server should guard against
- exact function signatures and one working invocation example for Agent 3
