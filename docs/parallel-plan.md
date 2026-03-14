# Seedling Parallel Build Plan

## Objective

Ship a demoable Seedling MVP in 48 to 72 hours that proves one core claim:

> a tiny instruction seed can be turned into a full structured lesson locally, with the demo device offline.

This plan is delivery-oriented:

- the four agents are not done when their folders compile
- they are done when one merged build runs the full offline demo end to end

## Frozen MVP Scope

Must-have:

- manual seed input
- strict seed parsing
- local lesson generation through Ollama
- schema-validated lesson JSON
- lesson screen
- vocab cards
- quiz flow
- retry explanation after a wrong answer
- offline demo mode after setup

Nice-to-have:

- Twilio webhook for inbound SMS
- stored lesson history
- Hindi or Spanish output

Do not build:

- user accounts
- teacher portal
- analytics platform
- generalized chatbot
- multi-subject curriculum engine beyond the fixed lesson schema

## Chosen Stack

Use the least risky stack for an MVP:

- React + TypeScript + Vite for the student app
- Express for the local bridge server
- Ollama for on-device inference
- JSON Schema as the source of truth for lesson output
- local browser storage for lesson history and quiz attempts

Why this stack:

- lower integration risk than WebLLM
- easy local demo on one laptop
- clean separation between UI, runtime, and ingestion
- schema-first design keeps model output constrained

## Frozen Repo Layout

```text
apps/
  student-app/
  seed-bridge/
packages/
  contracts/
  lesson-engine/
  seed-core/
  storage/
tests/
  smoke/
docs/
  agents/
  contracts/
```

## Parallelization Rules

1. Each agent owns folders, not features in the abstract.
2. Nobody edits another agent's folder without explicit handoff.
3. Only Agent 4 edits root config files after bootstrap.
4. The contract docs are read-only for the MVP unless all four agents agree to change them.
5. Integration happens through stable interfaces, not by sharing half-finished code.

## File Ownership

| Area | Owner | Notes |
| --- | --- | --- |
| `apps/student-app/**` | Agent 1 | Student UI only |
| `packages/lesson-engine/**` | Agent 2 | Prompting, inference, validation glue |
| `apps/seed-bridge/**` | Agent 3 | Express API and SMS bridge |
| `packages/seed-core/**` | Agent 3 | Seed parser and serializer |
| `packages/contracts/**` | Agent 4 | Shared types, schema exports, fixtures |
| `packages/storage/**` | Agent 4 | Browser persistence |
| `tests/**` | Agent 4 | Smoke and integration coverage |
| root config files | Agent 4 | `package.json`, workspace config, `.gitignore`, tsconfig |

## Branch and Workspace Strategy

Hard requirement:

- do not let four agents edit the same physical checkout

Recommended setup:

1. Make `/Users/harjas/seeder` a standalone repo before implementation.
2. Create one branch per agent:
   - `codex/agent-1-ui`
   - `codex/agent-2-runtime`
   - `codex/agent-3-ingestion`
   - `codex/agent-4-platform-qa`
3. Give each branch its own worktree or cloned folder.

Example worktree pattern once Seedling is a standalone repo:

```bash
git worktree add ../seedling-agent1 -b codex/agent-1-ui
git worktree add ../seedling-agent2 -b codex/agent-2-runtime
git worktree add ../seedling-agent3 -b codex/agent-3-ingestion
git worktree add ../seedling-agent4 -b codex/agent-4-platform-qa
```

If you cannot isolate the repo:

- use four sibling folders and merge manually
- do not rely on the parent home-directory git state

## Integration Contract

Frozen source of truth:

- seed format: [docs/contracts.md](/Users/harjas/seeder/docs/contracts.md)
- lesson schema: [docs/contracts/lesson.schema.json](/Users/harjas/seeder/docs/contracts/lesson.schema.json)

The integration pipeline is:

1. seed comes in from a text box or SMS webhook
2. `seed-core` parses it into a `SeedPayload`
3. `seed-bridge` calls `lesson-engine.generateLesson`
4. `lesson-engine` returns schema-valid `Lesson`
5. `student-app` renders the lesson and quiz
6. on wrong answer, `student-app` calls `retryExplanation`
7. storage saves the lesson and attempt locally

## 48 Hour Execution Plan

### Hour 0 to 2

- Agent 4 scaffolds root config, shared contracts package, and storage package shell.
- Agent 1 scaffolds the student app with mock lesson data copied from the contract example.
- Agent 2 scaffolds the lesson engine with a stub adapter returning a valid fixture.
- Agent 3 scaffolds the seed parser and Express server with stub responses.

### Hour 2 to 10

- Agent 1 builds all five screens and local state transitions.
- Agent 2 implements Ollama integration, prompt template, and schema validation.
- Agent 3 implements the real API endpoints and optional Twilio webhook.
- Agent 4 adds fixtures, smoke tests, and browser persistence.

### Hour 10 to 18

- Agent 3 integrates Agent 2's runtime into the bridge server.
- Agent 1 swaps mocks for real API calls.
- Agent 4 runs smoke tests, patches integration seams, and records the offline demo checklist.

### Hour 18 to 24

- polish loading, error, and fallback states
- warm the model locally and time generation
- lock the demo script
- stop adding new scope

## Hard Handoffs

To ensure the MVP is delivered by the end of the four-agent run, each agent has a handoff deadline:

- Agent 4 publishes root scripts, shared types, and fixture by Hour 2
- Agent 3 publishes stable API routes and parser by Hour 6
- Agent 2 publishes working runtime package API by Hour 8
- Agent 1 switches from mocks to the real API by Hour 12
- Agent 4 owns final integration, smoke testing, and demo lock by Hour 18 onward

If an agent misses their handoff:

- Agent 4 is allowed to wire in the frozen fixture or the simplest viable fallback
- scope is reduced before architecture is changed
- the goal is still one working merged MVP, not feature purity

## Merge Order

Merge in this order to reduce churn:

1. Agent 4 root scaffolding and contracts
2. Agent 3 seed parser and API shell
3. Agent 2 lesson engine
4. Agent 1 student app
5. Agent 4 integration fixes, smoke tests, and demo docs

Reason:

- Agent 4 defines the base package and shared exports.
- Agent 3 provides the interface the UI calls.
- Agent 2 plugs the actual generation into Agent 3.
- Agent 1 can keep shipping UI with mocks, then switch once the API is stable.

## Final Integration Owner

Agent 4 is the final assembly owner.

That means Agent 4 is responsible for:

- merging the four workstreams into one runnable repo
- ensuring the install and run commands work from a clean checkout
- running the smoke test
- verifying the offline demo path
- cutting scope if needed so the merged MVP still ships

This avoids the common failure mode where four parallel agents each finish locally but nobody owns the final integrated product.

## Conflict Prevention Rules

- Agent 1 never edits root config or server code.
- Agent 2 never edits UI or Express routes.
- Agent 3 never edits React components.
- Agent 4 does not implement feature logic owned by other agents unless asked to fix integration breakage.
- All interface changes must first update the contract docs, then code.
- If an agent needs a cross-boundary change, they open a note in the relevant agent doc and stop there.

## No-Gaps Delivery Rules

- Manual seed entry is mandatory. SMS is optional.
- Fixture fallback is mandatory. Live model generation is preferred.
- Local lesson history can use the simplest browser persistence that works.
- If a nice-to-have blocks the merge, cut it immediately.
- No agent may introduce a new dependency after Hour 18 without Agent 4 approval.

## Fallback Plan

If Ollama quality or speed is weak:

- keep the seed parser and UI unchanged
- switch to a smaller quantized model
- reduce lesson length
- preload the model before demo
- keep one hardcoded valid lesson fixture as a demo fallback

If Twilio is unstable:

- demo with manual seed input
- say the same seed could arrive via SMS

## Definition of Done

The MVP is done when this exact demo works:

1. laptop is offline
2. user enters `G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual`
3. lesson generates locally
4. UI shows title, hook, explanation, vocab, examples, and quiz
5. user answers one question incorrectly
6. app shows a simpler retry explanation
7. lesson and attempt are visible in local history
