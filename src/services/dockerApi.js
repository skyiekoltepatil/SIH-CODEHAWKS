import { auth } from "../firebase.js";

/**
 * Resolves the PRAAMAN Docker Interoperability Backend URL.
 * - Uses VITE_API_BASE_URL when configured (required for cloud deployments like Vercel -> Railway/Render).
 * - Falls back to http://localhost:5050 during local development.
 */
export function getBackendBaseUrl() {
  const configured = String(import.meta.env?.VITE_API_BASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  if (configured) return configured;

  if (
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1")
  ) {
    return "http://localhost:5050";
  }
  return "";
}

export async function getFirebaseBearerToken(forceRefresh = false) {
  const user = auth?.currentUser;
  if (!user) return "";
  try {
    return await user.getIdToken(forceRefresh);
  } catch {
    return "";
  }
}

export async function apiFetch(
  path,
  {
    method = "GET",
    body = undefined,
    headers = {},
    apiKey = null,
    timeoutMs = 10000,
    allowUnauthenticated = false,
  } = {},
) {
  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) {
    throw new Error(
      "VITE_API_BASE_URL is not configured for the Docker backend.",
    );
  }

  const reqHeaders = { ...headers };
  if (apiKey) {
    reqHeaders["X-Praaman-Api-Key"] = String(apiKey).trim();
  } else {
    const token = await getFirebaseBearerToken();
    if (!token && !allowUnauthenticated) {
      throw new Error("Firebase session not signed in.");
    }
    if (token) {
      reqHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let fetchBody = body;
  if (body !== undefined && !(body instanceof FormData)) {
    reqHeaders["Content-Type"] = reqHeaders["Content-Type"] || "application/json";
    fetchBody = typeof body === "string" ? body : JSON.stringify(body);
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: fetchBody,
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await res.json().catch(() => ({}))
    : await res.text().catch(() => "");

  if (!res.ok) {
    const message =
      (data && typeof data === "object" && (data.error || data.reason || data.message)) ||
      (typeof data === "string" && data) ||
      `Backend HTTP ${res.status}`;
    const err = new Error(message);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export async function checkBackendHealth() {
  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) return { ok: false, configured: false };
  try {
    const res = await fetch(`${baseUrl}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    });
    const data = await res.json().catch(() => ({}));
    return { ...data, ok: Boolean(res.ok && data?.ok), baseUrl };
  } catch (err) {
    return { ok: false, error: err?.message || "Unreachable", baseUrl };
  }
}

export function subscribeDockerEvents({ uid = null, onEvent, onStatus } = {}) {
  const baseUrl = getBackendBaseUrl();
  if (!baseUrl || typeof EventSource === "undefined") {
    return () => {};
  }
  const qs = uid ? `?uid=${encodeURIComponent(uid)}` : "";
  const es = new EventSource(`${baseUrl}/api/events/stream${qs}`);

  es.onopen = () => onStatus?.({ connected: true, baseUrl });
  es.onerror = () => onStatus?.({ connected: false, baseUrl });

  const forward = (eventName) => (evt) => {
    try {
      const parsed = JSON.parse(evt.data);
      onEvent?.(eventName, parsed);
    } catch {
      // ignore malformed frames
    }
  };

  for (const evtName of [
    "snapshot",
    "transfer",
    "citizen-event",
    "application-updated",
    "notification",
    "profile-updated",
  ]) {
    es.addEventListener(evtName, forward(evtName));
  }

  return () => es.close();
}
