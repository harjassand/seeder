import { parseSeed } from "../../../packages/seed-core/src/index.js";

export function createTwilioService({
  lessonAdapter,
  env = process.env,
  clock = () => new Date().toISOString(),
} = {}) {
  const recentSeeds = [];
  const twilioEnabled = env.SEED_BRIDGE_ENABLE_TWILIO !== "false";
  const generateOnReceive = env.SEED_BRIDGE_TWILIO_GENERATE === "true";

  return {
    getRecentSeeds() {
      return [...recentSeeds];
    },

    async handleIncomingWebhook(payload = {}) {
      if (!twilioEnabled) {
        return {
          ok: true,
          accepted: false,
          message: "Twilio webhook handling is disabled.",
        };
      }

      const rawSeed = typeof payload.Body === "string" ? payload.Body.trim() : "";

      if (!rawSeed) {
        return {
          ok: true,
          accepted: false,
          message: "No SMS body was provided.",
        };
      }

      try {
        const seed = parseSeed(rawSeed);
        const record = {
          receivedAt: clock(),
          from: typeof payload.From === "string" ? payload.From : null,
          seed,
        };

        recentSeeds.unshift(record);
        recentSeeds.length = Math.min(recentSeeds.length, 25);

        let lessonId = null;

        if (generateOnReceive) {
          const lesson = await lessonAdapter.generateLesson({ seed });
          lessonId = lesson.lesson_id;
        }

        return {
          ok: true,
          accepted: true,
          generated: Boolean(lessonId),
          lessonId,
        };
      } catch (error) {
        return {
          ok: true,
          accepted: false,
          error: {
            code: error.code || "INVALID_SEED",
            message: error.message,
          },
        };
      }
    },
  };
}
