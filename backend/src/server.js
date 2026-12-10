import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { checkDbHealth, ensureSchema, pool } from "./db.js";
import authAndUsersRouter from "./routes/authAndUsers.js";
import citizenVaultRouter from "./routes/citizenVault.js";
import applicationsRouter from "./routes/applicationsAndWorkflows.js";
import middlewareRouter from "./routes/middlewareAndConnectors.js";
import aiAssistantRouter from "./routes/aiAssistant.js";

const app = express();
app.set("trust proxy", 1);

const allowedOrigins = config.corsOrigins
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) || /\.vercel\.app$/i.test(origin) || /\.web\.app$/i.test(origin)) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: "20mb" }));
app.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  next();
});

app.get("/", (_req, res) => {
  res.json({
    service: "PRAAMAN Interoperability Middleware & Docker PostgreSQL Backend",
    problemStatement: "SIH 26129",
    auth: "Firebase Authentication (JWT RS256 Verified)",
    database: "PostgreSQL 16 (Docker Container)",
    health: "/health",
  });
});

app.get("/health", async (_req, res) => {
  try {
    const db = await checkDbHealth();
    res.json({
      ok: db.ok,
      service: "praaman-interop-backend",
      database: "docker-postgresql",
      dbLatencyMs: db.latencyMs,
      firebaseProjectId: config.firebaseProjectId,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.use("/api", authAndUsersRouter);
app.use("/api", citizenVaultRouter);
app.use("/api", applicationsRouter);
app.use("/api", middlewareRouter);
app.use("/api", aiAssistantRouter);

await ensureSchema();

const server = app.listen(config.port, "0.0.0.0", () => {
  console.log(
    `[PRAAMAN Docker Backend] Listening on port ${config.port} (Firebase Auth: ${config.firebaseProjectId})`,
  );
});

async function shutdown() {
  server.close(() => {});
  await pool.end().catch(() => {});
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
