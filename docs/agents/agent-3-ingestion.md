# Codex Agent 3: Seed Ingestion and Bridge API

## Mission

Build the parser and local API that turns inbound seed strings into calls to the lesson engine.

## You Own

- `apps/seed-bridge/**`
- `packages/seed-core/**`

Do not edit:

- React app files
- lesson-engine files
- contracts package
- storage package
- root config files

## Responsibilities

1. parse raw seed strings into `SeedPayload`
2. expose local API endpoints
3. optionally accept Twilio inbound SMS
4. connect the bridge server to Agent 2's lesson engine

## Required Endpoints

- `GET /api/health`
- `POST /api/parse-seed`
- `POST /api/generate-lesson`
- `POST /api/retry-explanation`
- `POST /webhooks/twilio`

Read the exact payload shapes in [docs/contracts.md](/Users/harjas/seeder/docs/contracts.md).

## Seed Parser Rules

The parser must:

- accept the canonical seed format
- trim whitespace
- validate the six required fields
- normalize values using the contract rules
- return useful errors for malformed seeds

Canonical example:

```text
G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual
```

## Suggested Package Layout

```text
packages/seed-core/src/
  parse-seed.ts
  format-seed.ts
  validators.ts

apps/seed-bridge/src/
  server.ts
  routes/
  twilio.ts
  adapters/
```

## Build Strategy

Phase 1:

- implement parser and route stubs
- return fixture data so Agent 1 can integrate early

Phase 2:

- wire real calls to Agent 2 runtime
- standardize error responses
- add optional Twilio webhook support behind env flags

Phase 3:

- integrate storage once Agent 4 package is available
- expose a simple inbox or recent-seed log if needed for the demo

## Guardrails

- do not put prompt logic in the server routes
- do not duplicate validation rules from the contracts package if you can import them
- keep the server stateless where possible
- if SMS is unstable, keep manual seed entry first-class

## Acceptance Criteria

- valid seed parses successfully
- malformed seed gets a clear 4xx response
- `generate-lesson` returns schema-valid lesson JSON when the runtime is available
- Twilio webhook can safely receive a seed without crashing the app
- the bridge server is usable by Agent 1 against real local endpoints

## Handoff

When done, provide:

- route list
- env vars needed
- any assumptions Agent 1 should know about response latency or errors
- the exact local base URL and startup command Agent 4 should use in final integration
