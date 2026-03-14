import type { LessonEngineConfig } from "./types.js";

export class OllamaUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OllamaUnavailableError";
  }
}

export class OllamaRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OllamaRequestError";
  }
}

export type OllamaGenerateTextRequest = {
  prompt: string;
  format?: unknown;
  numPredict: number;
  timeoutMs?: number;
};

export type OllamaGenerateTextResponse = {
  text: string;
  durationMs: number | null;
};

function sanitizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/g, "");
}

function isConnectivityError(error: unknown): boolean {
  return error instanceof Error && /fetch failed|ECONNREFUSED|ENOTFOUND|EHOSTUNREACH|ETIMEDOUT/i.test(error.message);
}

function isUnavailableStatus(status: number, body: string): boolean {
  return status >= 500 || /model.*not found|pull|connection refused|not running|unable to/i.test(body);
}

export class OllamaClient {
  readonly config: LessonEngineConfig;

  constructor(config: LessonEngineConfig) {
    this.config = config;
  }

  async generateText(request: OllamaGenerateTextRequest): Promise<OllamaGenerateTextResponse> {
    const url = `${sanitizeBaseUrl(this.config.ollamaBaseUrl)}/api/generate`;

    try {
      const response = await this.config.fetchImpl(url, {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          model: this.config.model,
          prompt: request.prompt,
          stream: false,
          ...(request.format ? { format: request.format } : {}),
          options: {
            temperature: this.config.temperature,
            num_predict: request.numPredict
          }
        }),
        signal: AbortSignal.timeout(request.timeoutMs ?? this.config.requestTimeoutMs)
      });

      if (!response.ok) {
        const body = await response.text();
        if (isUnavailableStatus(response.status, body)) {
          throw new OllamaUnavailableError(`Ollama request failed with ${response.status}: ${body}`);
        }

        throw new OllamaRequestError(`Ollama request failed with ${response.status}: ${body}`);
      }

      const payload = (await response.json()) as { response?: unknown; total_duration?: unknown };
      if (typeof payload.response !== "string") {
        throw new OllamaRequestError("Ollama returned a response without a text payload.");
      }

      const durationMs =
        typeof payload.total_duration === "number" && Number.isFinite(payload.total_duration)
          ? Math.round(payload.total_duration / 1_000_000)
          : null;

      return {
        text: payload.response,
        durationMs
      };
    } catch (error) {
      if (error instanceof OllamaUnavailableError || error instanceof OllamaRequestError) {
        throw error;
      }

      if (error instanceof DOMException && error.name === "TimeoutError") {
        throw new OllamaUnavailableError(
          `Ollama request timed out after ${request.timeoutMs ?? this.config.requestTimeoutMs}ms.`
        );
      }

      if (isConnectivityError(error)) {
        throw new OllamaUnavailableError(`Could not reach Ollama at ${url}.`);
      }

      throw new OllamaRequestError(error instanceof Error ? error.message : "Unknown Ollama request failure.");
    }
  }
}
