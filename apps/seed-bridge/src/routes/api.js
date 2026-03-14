import { Router } from "express";

import { makeIssue, parseSeed } from "../../../../packages/seed-core/src/index.js";
import { badRequest } from "../errors.js";

function readRequiredString(body, field, message) {
  if (!body || typeof body !== "object") {
    throw badRequest("INVALID_REQUEST", "Request body must be a JSON object.");
  }

  const value = body[field];

  if (typeof value !== "string" || value.trim() === "") {
    throw badRequest("INVALID_REQUEST", message, [makeIssue(field, message, value)]);
  }

  return value;
}

export function createApiRouter({ lessonAdapter }) {
  const router = Router();

  router.get("/api/health", (_request, response) => {
    response.json({ ok: true });
  });

  router.post("/api/parse-seed", (request, response, next) => {
    try {
      const seedInput = readRequiredString(
        request.body,
        "seed",
        "seed must be provided as a non-empty string.",
      );
      const seed = parseSeed(seedInput);
      response.json({ seed });
    } catch (error) {
      next(error);
    }
  });

  router.post("/api/generate-lesson", async (request, response, next) => {
    try {
      const seedInput = readRequiredString(
        request.body,
        "seed",
        "seed must be provided as a non-empty string.",
      );
      const seed = parseSeed(seedInput);
      const lesson = await lessonAdapter.generateLesson({
        seed,
        guidance:
          request.body && typeof request.body === "object" && "guidance" in request.body
            ? request.body.guidance
            : undefined,
      });
      response.json({ lesson });
    } catch (error) {
      next(error);
    }
  });

  router.post("/api/retry-explanation", async (request, response, next) => {
    try {
      const lessonId = readRequiredString(
        request.body,
        "lessonId",
        "lessonId must be provided as a non-empty string.",
      );
      const questionId = readRequiredString(
        request.body,
        "questionId",
        "questionId must be provided as a non-empty string.",
      );
      const selectedAnswer = readRequiredString(
        request.body,
        "selectedAnswer",
        "selectedAnswer must be provided as a non-empty string.",
      );

      const result = await lessonAdapter.retryExplanation({
        lessonId,
        questionId,
        selectedAnswer,
      });

      response.json(result);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
