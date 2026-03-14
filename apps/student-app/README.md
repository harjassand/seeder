# Seedling Student App

Student-facing React app for the Seedling MVP demo flow.

## Covers

1. Seed input
2. Lesson rendering
3. Vocabulary cards
4. Quiz flow
5. Retry explanation after a wrong answer
6. Local lesson and quiz history

## Commands

From the repo root:

```bash
npm install
npm run start --workspace @seedling/seed-bridge
npm run dev --workspace student-app -- --host 127.0.0.1 --port 4173
```

Then open [http://127.0.0.1:4173](http://127.0.0.1:4173).

## Notes

- The Vite dev server proxies `/api` and `/webhooks` to `http://127.0.0.1:4010`.
- The UI attempts the real bridge endpoints first.
- If lesson generation or retry coaching fails, the app falls back to a local fixture so the demo flow remains usable while Agent 2 or Agent 3 wiring is incomplete.
- Contract-shaped lesson and retry types mirror the frozen docs and shared workspace packages.
- Browser history uses the shared storage package for lesson records and quiz attempts, with an app-local snapshot store to reopen recent lessons inside the UI.
