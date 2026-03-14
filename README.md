# Seedling Product Prototype

Seedling is an offline-first lesson delivery system:

- the teacher/admin side compiles lesson briefs into signed seed envelopes
- the device side syncs those seeds, verifies them locally, and generates lessons on-device
- learner progress syncs back later when connectivity returns

This repo now contains a working product prototype with four running pieces:

- `apps/admin-dashboard`: teacher/admin dashboard for packs, learners, compile, and dispatch
- `apps/control-plane`: seed compiler, signer, pack registry, and sync API
- `apps/seed-bridge`: local bridge to the on-device lesson runtime
- `apps/student-app`: mobile-first device app with seed inbox, local lesson generation, and summary sync

Seedling product goal:

> move rich lessons as tiny signed seeds, then grow them locally on the learner device

Supported seed entry paths today:

- canonical seed string
- uploaded `.txt`, `.md`, or `.json` lesson brief

Start here:

- Master plan: [docs/parallel-plan.md](/Users/harjas/seeder/docs/parallel-plan.md)
- Frozen contracts: [docs/contracts.md](/Users/harjas/seeder/docs/contracts.md)
- Lesson schema: [docs/contracts/lesson.schema.json](/Users/harjas/seeder/docs/contracts/lesson.schema.json)
- Agent 1 brief: [docs/agents/agent-1-ui.md](/Users/harjas/seeder/docs/agents/agent-1-ui.md)
- Agent 2 brief: [docs/agents/agent-2-runtime.md](/Users/harjas/seeder/docs/agents/agent-2-runtime.md)
- Agent 3 brief: [docs/agents/agent-3-ingestion.md](/Users/harjas/seeder/docs/agents/agent-3-ingestion.md)
- Agent 4 brief: [docs/agents/agent-4-platform-qa.md](/Users/harjas/seeder/docs/agents/agent-4-platform-qa.md)

Core commands:

```bash
npm install
npm run qa:full
npm run dev:control-plane
npm run dev:bridge
npm run dev:student:bridge
npm run dev:admin
```

Default local URLs:

- device app: `http://127.0.0.1:4173/` or the next free Vite port
- admin dashboard: `http://127.0.0.1:4174/`
- local lesson bridge: `http://127.0.0.1:4010/`
- control-plane API: `http://127.0.0.1:4020/`

**Product flow**

1. Create or confirm a curriculum pack in the admin dashboard.
2. Create a learner/device record.
3. Upload or paste a lesson brief in the dashboard.
4. The control-plane compiles it into a canonical seed.
5. The control-plane signs a seed envelope and assigns it to the learner device.
6. The device app syncs, verifies the signature, checks the required pack version, and shows the seed in its inbox.
7. The device app sends the canonical seed to the local bridge, which calls the on-device lesson engine.
8. The device stores progress locally and later syncs learner summaries back to the control-plane.

File upload input formats:

```text
G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual
```

```json
{
  "grade": 5,
  "subject": "math",
  "topic": "fractions",
  "language": "english",
  "context": "pizza",
  "mode": "visual"
}
```

```text
Grade: 5
Subject: math
Topic: fractions
Language: english
Context: pizza
Mode: visual
```

Bridge fixture smoke:

```bash
curl -s http://127.0.0.1:4010/api/health
curl -s -X POST http://127.0.0.1:4010/api/generate-lesson \
  -H 'Content-Type: application/json' \
  -d '{"seed":"G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual"}'
curl -s -X POST http://127.0.0.1:4010/api/retry-explanation \
  -H 'Content-Type: application/json' \
  -d '{"lessonId":"lesson_g5_fractions_pizza","questionId":"q1","selectedAnswer":"1/2"}'
```

Shared package-only checks:

```bash
npm run typecheck
npm run build
npm run test:smoke
```

Offline QA status is tracked in [docs/offline-demo-checklist.md](/Users/harjas/seeder/docs/offline-demo-checklist.md).
