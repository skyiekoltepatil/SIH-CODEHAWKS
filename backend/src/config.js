export const config = {
  port: Number(process.env.PORT || 5050),
  firebaseProjectId: String(process.env.FIREBASE_PROJECT_ID || "sih-codehawks").trim(),
  signingSecret: String(
    process.env.VAULT_SIGNING_SECRET || "praaman-docker-hmac-secret-2026",
  ),
  databaseUrl: String(process.env.DATABASE_URL || "").trim(),
  databaseSsl: String(process.env.DATABASE_SSL || "").toLowerCase() === "true",
  corsOrigins: String(process.env.CORS_ORIGINS || "*").trim(),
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
