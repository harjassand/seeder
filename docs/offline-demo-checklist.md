# Offline Demo Checklist

This is the Agent 4 runbook for the current merged repository state.

## Commands

Install everything:

```bash
npm install
```

Run the full verification sweep that passed in this branch:

```bash
npm run qa:full
```

Run the deterministic local demo path without waiting on Ollama:

```bash
npm run dev:bridge:fixture
npm run dev:student:bridge
```

Live API smoke commands:

```bash
curl -s http://127.0.0.1:4010/api/health
curl -s -X POST http://127.0.0.1:4010/api/generate-lesson \
  -H 'Content-Type: application/json' \
  -d '{"seed":"G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual"}'
curl -s -X POST http://127.0.0.1:4010/api/retry-explanation \
  -H 'Content-Type: application/json' \
  -d '{"lessonId":"lesson_g5_fractions_pizza","questionId":"q1","selectedAnswer":"1/2"}'
```

## Verification Status

- `done`: root workspace bootstrap, shared contracts package, storage package, smoke tests, parser tests, lesson-engine tests, bridge tests, and student app production build
- `done`: live bridge fixture path verified at `http://127.0.0.1:4010`
- `done`: student app dev server verified at `http://127.0.0.1:4173`
- `pending manual`: full browser click-through with network disabled on the demo device
- `pending environment`: live Ollama-backed generation still depends on a local Ollama instance being available

## Checklist

1. App loads with network disabled
   Current status: partial. The student app serves locally and the local API path is verified, but I did not complete a browser click-through with the network toggle disabled because Playwright could not launch a clean Chrome session in this environment.
2. Local API starts
   Current status: done. `npm run dev:bridge:fixture` serves `GET /api/health` successfully on port `4010`.
3. Ollama responds locally
   Current status: pending environment. The lesson-engine package tests pass, but I did not exercise a real Ollama daemon in this workspace.
4. Lesson generation succeeds from the canonical seed
   Current status: done. The live bridge returned a valid lesson for `G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual` in fixture mode.
5. Wrong-answer remediation works
   Current status: done. The live `POST /api/retry-explanation` endpoint returned the frozen retry contract shape.
6. Lesson history persists locally
   Current status: done. `@seedling/storage` and the offline happy-path smoke test cover lesson history and quiz attempt persistence.

## Ship Status

- `ready`: the fixture-backed local demo path is verified end to end; live Ollama generation still needs a device-level smoke check where Ollama is installed and running.
