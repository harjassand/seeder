# Codex Agent 4: Shared Platform, Storage, and QA

## Mission

Own the shared packages and integration safety rails that let the other three agents move in parallel without merge conflicts.

You are also the final delivery owner. The MVP is not complete until you can run one merged build end to end.

## You Own

- `packages/contracts/**`
- `packages/storage/**`
- `tests/**`
- root config files

Root config includes:

- `package.json`
- workspace config
- `tsconfig*`
- `.gitignore`
- formatter and lint config

Do not edit:

- React feature code
- lesson-engine feature code
- seed-bridge feature code

Unless you are fixing a verified integration bug after handoff.

## Responsibilities

1. scaffold the workspace
2. codify the frozen schema and shared types
3. provide fixtures for UI and tests
4. build browser-local persistence helpers
5. add smoke tests and demo validation steps

## Required Outputs

### Shared contracts package

Must export:

- `SeedPayload`
- `Lesson`
- `RetryRequest`
- `RetryResponse`
- lesson schema
- sample fixture for fractions

### Storage package

Must support:

- saving lesson history
- saving quiz attempts
- listing stored lessons

Keep the API small and browser-friendly.

### Test coverage

Add at least:

- one seed parser smoke test
- one lesson schema validation test
- one end-to-end happy-path smoke script or test

## Suggested Layout

```text
packages/contracts/src/
packages/contracts/fixtures/
packages/storage/src/
tests/smoke/
```

## Coordination Role

You are the root-file gatekeeper.

Rules:

- if another agent needs a root config change, they ask you
- keep scripts stable once published
- publish working example commands early so others can build against them
- take ownership of final merge, smoke test, and scope cutting if time gets tight

## Offline QA Checklist

Own the demo checklist:

1. app loads with network disabled
2. local API starts
3. Ollama responds locally
4. lesson generation succeeds from the canonical seed
5. wrong-answer remediation works
6. lesson history persists locally

## Acceptance Criteria

- workspace installs cleanly
- all shared types match the frozen docs
- the sample lesson fixture validates against the schema
- at least one smoke path can be run by another agent without manual editing
- one merged repo can demonstrate the full canonical offline MVP flow

## Handoff

When done, provide:

- install and run commands
- smoke test command
- known integration gaps, if any
- final ship status: `ready` or `blocked`, with one-line reason
