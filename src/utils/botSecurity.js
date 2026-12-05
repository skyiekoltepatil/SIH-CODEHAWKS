/**
 * Client-side Anti-Bot, Honeypot, Timing & Brute-Force Lockout Protection
 * Stops automated credential stuffing, scripted registrations, and suspicious form bursts.
 */

const ATTEMPT_STORE_KEY = "praaman_sec_login_attempts_v1";
const SUSPICIOUS_LOG_KEY = "praaman_sec_suspicious_events_v1";

const MAX_FAILED_ATTEMPTS = 5;
const BASE_LOCKOUT_MS = 30 * 1000; // 30s, doubles on repeated waves up to 5 min

function readAttemptsMap() {
  try {
    return JSON.parse(localStorage.getItem(ATTEMPT_STORE_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeAttemptsMap(map) {
  try {
    localStorage.setItem(ATTEMPT_STORE_KEY, JSON.stringify(map));
  } catch {}
}

export function getAuthLockoutStatus(identifier = "global") {
  const key =
    String(identifier || "global")
      .trim()
      .toLowerCase() || "global";
  const map = readAttemptsMap();
  const rec = map[key] || { fails: 0, lockedUntil: 0, waves: 0 };
  const now = Date.now();
  if (rec.lockedUntil && rec.lockedUntil > now) {
    const remainingSec = Math.ceil((rec.lockedUntil - now) / 1000);
    return { locked: true, remainingSec, fails: rec.fails };
  }
  return { locked: false, remainingSec: 0, fails: rec.fails || 0 };
}

export function recordFailedAuthAttempt(identifier = "global") {
  const key =
    String(identifier || "global")
      .trim()
      .toLowerCase() || "global";
  const map = readAttemptsMap();
  const prev = map[key] || { fails: 0, lockedUntil: 0, waves: 0 };
  const nextFails = (prev.fails || 0) + 1;

  if (nextFails >= MAX_FAILED_ATTEMPTS) {
    const nextWaves = Math.min((prev.waves || 0) + 1, 4);
    const lockMs = BASE_LOCKOUT_MS * 2 ** (nextWaves - 1);
    map[key] = { fails: 0, lockedUntil: Date.now() + lockMs, waves: nextWaves };
    writeAttemptsMap(map);
    reportSuspiciousActivity({
      type: "brute-force-lockout",
      identifier: key,
      detail: `Blocked after ${MAX_FAILED_ATTEMPTS} failed authentication attempts`,
    });
    return { locked: true, remainingSec: Math.ceil(lockMs / 1000) };
  }

  map[key] = { ...prev, fails: nextFails };
  writeAttemptsMap(map);
  return { locked: false, attemptsLeft: MAX_FAILED_ATTEMPTS - nextFails };
}

export function clearFailedAuthAttempts(identifier = "global") {
  const key =
    String(identifier || "global")
      .trim()
      .toLowerCase() || "global";
  const map = readAttemptsMap();
  if (map[key]) {
    delete map[key];
    writeAttemptsMap(map);
  }
}

export function checkSubmissionBotSignals({
  honeypotValue = "",
  formMountedAt = 0,
}) {
  if (String(honeypotValue || "").trim().length > 0) {
    reportSuspiciousActivity({
      type: "honeypot-triggered",
      detail: "Automated bot filled hidden trap field",
    });
    return {
      suspicious: true,
      reason: "Suspicious automated input detected. Request blocked.",
    };
  }
  if (formMountedAt && Date.now() - formMountedAt < 450) {
    reportSuspiciousActivity({
      type: "inhuman-submit-velocity",
      detail: `Submitted in ${Date.now() - formMountedAt}ms`,
    });
    return {
      suspicious: true,
      reason: "Submission blocked: please wait a moment and submit cleanly.",
    };
  }
  return { suspicious: false };
}

export async function reportSuspiciousActivity(event = {}) {
  try {
    const list = JSON.parse(localStorage.getItem(SUSPICIOUS_LOG_KEY) || "[]");
    list.unshift({ ...event, at: new Date().toISOString() });
    localStorage.setItem(SUSPICIOUS_LOG_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {}

  const baseUrl = String(import.meta.env.VITE_SQL_API_URL || "")
    .trim()
    .replace(/\/+$/, "");
  if (!baseUrl) return;
  try {
    await fetch(`${baseUrl}/api/security/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: event.type || "suspicious-activity",
        identifier: event.identifier
          ? String(event.identifier).slice(0, 64)
          : undefined,
        detail: String(event.detail || "Client security guard triggered").slice(
          0,
          240,
        ),
        path: typeof window !== "undefined" ? window.location.pathname : "/",
      }),
    });
  } catch {
    // Best-effort non-blocking telemetry
  }
}

export async function verifyHumanChallengeToken(token, action = "auth") {
  const siteKey = String(
    import.meta.env.VITE_RECAPTCHA_V2_SITE_KEY || "",
  ).trim();
  const cleanToken = String(token || "").trim();
  if (!cleanToken) {
    return { ok: false, error: 'Please check "I\'m not a robot" to continue.' };
  }

  if (!siteKey) {
    return cleanToken.startsWith("local-human-")
      ? { ok: true, mode: "checkbox" }
      : {
          ok: false,
          error: 'Please complete the "I\'m not a robot" verification box.',
        };
  }

  const baseUrl = String(import.meta.env.VITE_SQL_API_URL || "")
    .trim()
    .replace(/\/+$/, "");
  if (!baseUrl) return { ok: true, token: cleanToken };
  const res = await fetch(`${baseUrl}/api/verify-captcha`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: cleanToken, action }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    return {
      ok: false,
      error: data?.error || "Bot verification failed. Please retry.",
    };
  }
  return { ok: true };
}
