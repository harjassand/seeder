import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";

import { validateLesson } from "../src/contracts.js";
import { startServer } from "../src/server.js";

const canonicalSeed = "G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual";
const missingRuntimeModulePath = resolve(process.cwd(), "test", "missing-lesson-engine.js");

async function withServer(runTest, env = {}) {
  const { server } = await startServer({
    env: {
      ...process.env,
      SEED_BRIDGE_HOST: "127.0.0.1",
      SEED_BRIDGE_PORT: "0",
      SEED_BRIDGE_LESSON_ENGINE_PATH: missingRuntimeModulePath,
      ...env,
    },
  });

  const address = server.address();
  const baseUrl = `http://${address.address}:${address.port}`;

  try {
    await runTest(baseUrl);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });

      if (typeof server.closeAllConnections === "function") {
        server.closeAllConnections();
      }
    });
  }
}

test("GET /api/health returns ok", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
  });
});

test("POST /api/parse-seed returns normalized seed payload", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/parse-seed`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({ seed: canonicalSeed }),
    });

    assert.equal(response.status, 200);

    const body = await response.json();
    assert.equal(body.seed.grade, "5");
    assert.equal(body.seed.subject, "math");
    assert.equal(body.seed.context, "Pizza");
  });
});

test("POST /api/parse-seed returns 400 for malformed seeds", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/parse-seed`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({ seed: "G5|Math|Fractions" }),
    });

    assert.equal(response.status, 400);

    const body = await response.json();
    assert.equal(body.error.code, "INVALID_SEED");
  });
});

test("POST /api/generate-lesson returns a schema-valid lesson fixture", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/generate-lesson`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({ seed: canonicalSeed }),
    });

    assert.equal(response.status, 200);

    const body = await response.json();
    const validation = validateLesson(body.lesson);

    assert.equal(validation.valid, true);
    assert.equal(body.lesson.seed.topic, "fractions");
    assert.equal(body.lesson.quiz.length, 5);
  });
});

test("POST /api/generate-lesson returns 503 when fixture mode is disabled and runtime is absent", async () => {
  await withServer(
    async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/generate-lesson`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ seed: canonicalSeed }),
      });

      assert.equal(response.status, 503);
      const body = await response.json();
      assert.equal(body.error.code, "LESSON_RUNTIME_UNAVAILABLE");
    },
    { SEED_BRIDGE_FIXTURE_MODE: "false" },
  );
});

test("POST /api/retry-explanation returns the retry contract", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/retry-explanation`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        lessonId: "lesson_g5_fractions_pizza",
        questionId: "q1",
        selectedAnswer: "1/2",
      }),
    });

    assert.equal(response.status, 200);

    const body = await response.json();
    assert.equal(body.lessonId, "lesson_g5_fractions_pizza");
    assert.equal(typeof body.retry_explanation, "string");
    assert.equal(typeof body.coaching_tip, "string");
  });
});

test("POST /webhooks/twilio safely accepts form-encoded SMS payloads", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/webhooks/twilio`, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        Body: canonicalSeed,
        From: "+61000000000",
      }),
    });

    assert.equal(response.status, 200);

    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.accepted, true);
    assert.equal(body.generated, false);
  });
});
