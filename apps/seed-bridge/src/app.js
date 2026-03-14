import express from "express";

import { createLessonEngineAdapter } from "./adapters/lesson-engine.js";
import { toErrorResponse } from "./errors.js";
import { createApiRouter } from "./routes/api.js";
import { createTwilioRouter } from "./routes/twilio.js";
import { createTwilioService } from "./twilio.js";

export function createApp({ env = process.env, lessonAdapter, twilioService } = {}) {
  const app = express();
  const resolvedLessonAdapter = lessonAdapter || createLessonEngineAdapter({ env });
  const resolvedTwilioService =
    twilioService || createTwilioService({ env, lessonAdapter: resolvedLessonAdapter });

  app.disable("x-powered-by");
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
