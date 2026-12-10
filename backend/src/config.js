export const config = {
  port: Number(process.env.PORT || 5050),
  firebaseProjectId: String(process.env.FIREBASE_PROJECT_ID || "sih-codehawks").trim(),
  signingSecret: String(
    process.env.VAULT_SIGNING_SECRET || "praaman-docker-hmac-secret-2026",
  ),
  databaseUrl: String(process.env.DATABASE_URL || "").trim(),
  databaseSsl: String(process.env.DATABASE_SSL || "").toLowerCase() === "true",
  corsOrigins: String(process.env.CORS_ORIGINS || "*").trim(),
  ollamaUrl: String(process.env.OLLAMA_URL || "").trim().replace(/\/+$/, ""),
  ollamaModel: String(process.env.OLLAMA_MODEL || "qwen2.5:7b").trim(),
  ollamaTimeoutMs: Number(process.env.OLLAMA_TIMEOUT_MS || 8000),
  groqApiKey: String(process.env.GROQ_API_KEY || "").trim(),
  groqModel: String(process.env.GROQ_MODEL || "llama-3.3-70b-versatile").trim(),
  geminiApiKey: String(process.env.GEMINI_API_KEY || "").trim(),
  geminiModel: String(process.env.GEMINI_MODEL || "gemini-2.5-flash").trim(),
  aiProviderOrder: String(process.env.AI_PROVIDER_ORDER || "ollama,groq,gemini").trim(),
  pg: {
    host: process.env.PGHOST || "postgres",
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER || "praaman",
    password: process.env.PGPASSWORD || "praaman_db_2026",
    database: process.env.PGDATABASE || "praaman_interop",
  },
  verifiedAdminEmails: new Set([
    "bhushankolte20@gmail.com",
    "thatskyie7@gmail.com",
  ]),
};
