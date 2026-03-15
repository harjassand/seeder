import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { createApp } from "./app.js";

export async function startServer({
  env = process.env,
  host = env.SEED_BRIDGE_HOST || "0.0.0.0",
  port = Number(env.PORT || env.SEED_BRIDGE_PORT || 4010),
} = {}) {
  const app = createApp({ env });

  return new Promise((resolvePromise, rejectPromise) => {
    const server = app.listen(port, host, () => {
      resolvePromise({ app, server });
    });

    server.on("error", rejectPromise);
  });
}

const isEntrypoint =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  startServer()
    .then(({ server }) => {
      const address = server.address();
      const resolvedHost =
        typeof address === "object" && address ? address.address : "0.0.0.0";
      const resolvedPort = typeof address === "object" && address ? address.port : port;

      console.log(`Seed bridge listening on http://${resolvedHost}:${resolvedPort}`);
    })
    .catch((error) => {
      console.error("Failed to start seed bridge.");
      console.error(error);
      process.exitCode = 1;
    });
}
