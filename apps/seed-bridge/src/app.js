import express from "express";

import { createLessonEngineAdapter } from "./adapters/lesson-engine.js";
import { toErrorResponse } from "./errors.js";
import { createApiRouter } from "./routes/api.js";
import { createTwilioRouter } from "./routes/twilio.js";
import { createTwilioService } from "./twilio.js";

function parseAllowedOrigins(value) {
  return (value || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function applyCors(request, response, allowedOrigins) {
  const origin = request.headers.origin;

  if (!origin || !allowedOrigins.includes(origin)) {
    return;
  }

  response.header("Access-Control-Allow-Origin", origin);
  response.header("Vary", "Origin");
  response.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  response.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
}

export function createApp({ env = process.env, lessonAdapter, twilioService } = {}) {
  const app = express();
  const allowedOrigins = parseAllowedOrigins(env.SEED_BRIDGE_ALLOWED_ORIGINS);
  const resolvedLessonAdapter = lessonAdapter || createLessonEngineAdapter({ env });
  const resolvedTwilioService =
    twilioService || createTwilioService({ env, lessonAdapter: resolvedLessonAdapter });

  app.disable("x-powered-by");
  app.use((request, response, next) => {
    applyCors(request, response, allowedOrigins);

    if (request.method === "OPTIONS") {
      response.status(204).end();
      return;
    }

    next();
  });
  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: false }));

  app.use(createApiRouter({ lessonAdapter: resolvedLessonAdapter }));
  app.use(createTwilioRouter({ twilioService: resolvedTwilioService }));

  app.use((_request, response) => {
    response.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "Route not found.",
      },
    });
  });

  app.use((error, _request, response, _next) => {
    const { status, body } = toErrorResponse(error);
    response.status(status).json(body);
  });

  return app;
}
