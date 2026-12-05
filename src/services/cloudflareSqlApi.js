/**
 * Cloudflare Workers + D1 Multi-Database SQL API Client
 *
 * Connects the Vercel-hosted React frontend to 3 physically isolated D1 SQLite databases:
 * - USERS_DB (praaman-users-db)
 * - OFFICERS_DB (praaman-officers-db)
 * - ADMINS_DB (praaman-admins-db)
 */

import { auth } from "../firebase.js";

const DEFAULT_SQL_API_URL =
  "https://praaman-portal-gateway.dummygmail64.workers.dev";

export function getSqlApiBaseUrl() {
  const configured = String(import.meta.env.VITE_SQL_API_URL || "").trim();
  return (configured || DEFAULT_SQL_API_URL).replace(/\/+$/, "");
}

async function getBearerHeaders() {
  const headers = { "Content-Type": "application/json" };
  const currentUser = auth?.currentUser;
  if (currentUser && typeof currentUser.getIdToken === "function") {
    try {
      const token = await currentUser.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      // Unauthenticated or offline
    }
  }
  return headers;
}

async function sqlRequest(path, options = {}) {
  const baseUrl = getSqlApiBaseUrl();
  if (!baseUrl) {
    return { skipped: true, reason: "VITE_SQL_API_URL is not configured" };
  }
  const headers = await getBearerHeaders();
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `SQL API error (${res.status})`);
  }
  return data;
}

export async function checkSqlDatabasesHealth() {
  const baseUrl = getSqlApiBaseUrl();
  if (!baseUrl) return null;
  return sqlRequest("/api/sql/health");
}

/* Coalesce concurrent identical reads: the dashboard asks for the profile and
   the application list at the same time, and both include this record. */
let inFlightUserProfile = null;

export function fetchMySqlUserProfile() {
  if (inFlightUserProfile) return inFlightUserProfile;
  const request = sqlRequest("/api/sql/users/me").finally(() => {
    inFlightUserProfile = null;
  });
  inFlightUserProfile = request;
  return request;
}

export async function upsertSqlUserProfile(payload) {
  return sqlRequest("/api/sql/users/me", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function syncSqlCitizenApplication(payload) {
  return sqlRequest("/api/sql/users/applications", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchSqlUserDocuments(uid = null) {
  const qs = uid ? `?uid=${encodeURIComponent(uid)}` : "";
  return sqlRequest(`/api/sql/users/documents${qs}`);
}

export async function syncSqlUserDocument(payload) {
  return sqlRequest("/api/sql/users/documents", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteSqlUserDocument(docId) {
  return sqlRequest(
    `/api/sql/users/documents?id=${encodeURIComponent(docId)}`,
    {
      method: "DELETE",
    },
  );
}

export async function fetchSqlWorkspaceState() {
  return sqlRequest("/api/sql/admins/workspace");
}

export async function saveSqlWorkspaceState(state) {
  return sqlRequest("/api/sql/admins/workspace", {
    method: "PUT",
    body: JSON.stringify({ state }),
  });
}

export async function fetchSqlOfficersRoster() {
  return sqlRequest("/api/sql/officers/roster");
}

export async function submitSqlOfficerReview({ appId, decision, remarks }) {
  return sqlRequest("/api/sql/officers/reviews", {
    method: "POST",
    body: JSON.stringify({ appId, decision, remarks }),
  });
}

export async function fetchSqlAdminOverview() {
  return sqlRequest("/api/sql/admins/overview");
}

export async function bootstrapSqlDatabases() {
  return sqlRequest("/api/sql/admins/bootstrap", {
    method: "POST",
    body: JSON.stringify({}),
  });
}
