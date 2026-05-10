import app from "./app";
import { logger } from "./lib/logger";
import { startBot } from "./bot/index";
import https from "https";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
});

startBot().catch((err) => {
  logger.error({ err }, "Failed to start bot");
  process.exit(1);
});

// Keep-alive ping every 5 minutes to prevent server from sleeping
setInterval(() => {
  const domains = process.env["REPLIT_DOMAINS"];
  const domain = domains ? domains.split(",")[0]?.trim() : null;
  if (domain) {
    https.get(`https://${domain}/api/health`, (res) => {
      logger.info({ status: res.statusCode }, "Keep-alive ping");
    }).on("error", (err) => {
      logger.warn({ err: err.message }, "Keep-alive ping failed");
    });
  }
}, 5 * 60 * 1000);
