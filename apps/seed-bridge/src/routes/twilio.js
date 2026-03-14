import { Router } from "express";

export function createTwilioRouter({ twilioService }) {
  const router = Router();

  router.post("/webhooks/twilio", async (request, response) => {
    try {
      const result = await twilioService.handleIncomingWebhook(request.body);
      response.status(200).json(result);
    } catch {
      response.status(200).json({
        ok: true,
        accepted: false,
        error: {
          code: "TWILIO_WEBHOOK_ERROR",
          message: "Twilio webhook processing failed safely.",
        },
      });
    }
  });

  return router;
}
