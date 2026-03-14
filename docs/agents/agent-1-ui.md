# Codex Agent 1: Student App UI

## Mission

Build the student-facing React app that renders the lesson, quiz, retry explanation, and local history.

## You Own

- `apps/student-app/**`

Do not edit:

- `apps/seed-bridge/**`
- `packages/lesson-engine/**`
- `packages/seed-core/**`
- `packages/contracts/**`
- `packages/storage/**`
- root config files

## Goal

Ship a clean demo flow for one student on one device:

1. enter a seed
2. generate lesson
3. read lesson
4. answer quiz
5. get retry explanation on a wrong answer
6. view local history

## Required Screens

1. Seed input screen
2. Lesson screen
3. Vocab card section
4. Quiz screen
5. Retry explanation state
6. Local history screen or sidebar

## Expected API Use

Call only these endpoints:

- `GET /api/health`
- `POST /api/parse-seed`
- `POST /api/generate-lesson`
- `POST /api/retry-explanation`

Read the exact request and response shapes in [docs/contracts.md](/Users/harjas/seeder/docs/contracts.md).

## Build Strategy

Phase 1:

- scaffold the app shell
- create route or state flow for the five screens
- use a mocked lesson fixture that matches the frozen schema

Phase 2:

- add an API client wrapper under `apps/student-app/src/lib/api.ts`
- replace mocks with real API calls
- add loading and failure states

Phase 3:

- wire local history using the storage package from Agent 4
- tune the demo visuals for clarity and speed

## UI Requirements

- make the seed visible on screen during the demo
- show generation status clearly
- keep the lesson content scannable, not chat-like
- emphasize title, hook, examples, vocab, and quiz as distinct blocks
- show a wrong-answer branch clearly
- support a full demo on laptop width and mobile width

## Non-Goals

- no teacher dashboard
- no auth
- no direct Ollama integration in the browser
- no chatbot UI

## Suggested Component Map

```text
apps/student-app/src/
  app/
  components/
    SeedInput.tsx
    LessonCard.tsx
    VocabularyCards.tsx
    QuizPanel.tsx
    RetryExplanation.tsx
    HistoryList.tsx
  lib/
    api.ts
    lesson-state.ts
```

## Acceptance Criteria

- user can paste `G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual`
- app shows a loading state while generation runs
- app renders a valid lesson payload without manual formatting
- answering a quiz question records the result
- a wrong answer reveals retry help from the API
- local history shows at least one stored lesson
- by handoff, the UI is wired to the real bridge API, not left on mocks

## Handoff

When done, provide:

- the student app path summary
- any API assumptions
- any places where Agent 3 or Agent 4 must finish wiring
- a single command sequence that Agent 4 can run to validate the UI path
