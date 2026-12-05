/**
 * PRAAMAN Portal Cloudflare Worker Security, Middleware & Multi-DB D1 SQL API
 *
 * Physical Database Isolation (3 separate Cloudflare D1 SQLite databases):
 * - env.USERS_DB    (praaman-users-db): Citizens PII vaults, applications, documents, consents, access history
 * - env.OFFICERS_DB (praaman-officers-db): Officers, review decisions, assignments, onboarding
 * - env.ADMINS_DB   (praaman-admins-db): Root Admins, departments, middleware API keys, WORM audit logs
 */

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB bounded JSON payload

const ROOT_ADMIN_EMAILS = new Set([
  "bhushankolte20@gmail.com",
  "thatskyie7@gmail.com",
]);

const SECURITY_HEADERS = {
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self' https://www.google.com https://www.gstatic.com https://translate.google.com https://translate.googleapis.com https://translate-pa.googleapis.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com https://translate.googleapis.com https://www.gstatic.com; font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com data:; img-src 'self' data: blob: https:; media-src 'self' blob: data: https://translate.google.com https://translate.googleapis.com; connect-src 'self' https://*.workers.dev https://*.googleapis.com https://*.firebaseio.com https://*.cloudfunctions.net https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://api.emailjs.com https://www.google.com https://www.gstatic.com https://translate.google.com https://translate.googleapis.com https://translate-pa.googleapis.com https://api.mymemory.translated.net wss://*.firebaseio.com; frame-src 'self' https://www.google.com https://translate.google.com https://*.firebaseapp.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "camera=(), geolocation=(), payment=(), usb=(), microphone=(self)",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
};

const SCANNER_UA_RE =
  /(sqlmap|nikto|nuclei|nessus|masscan|acunetix|netsparker|dirbuster|gobuster|wfuzz|ffuf|zgrab|python-requests|go-http-client|curl\/\d|wget\/\d)/i;

function isSuspiciousClient(request) {
  const ua = request.headers.get("User-Agent") || "";
  if (ua && SCANNER_UA_RE.test(ua)) {
    return `Blocked scanner signature (${ua.slice(0, 60)})`;
  }
  return null;
}

async function checkEdgeRateLimit(
  request,
  bucketKey,
  maxRequests = 60,
  windowSec = 60,
) {
  try {
    const cache = caches?.default;
    if (!cache) return { allowed: true };
    const ip = request.headers.get("CF-Connecting-IP") || "anon";
    const slot = Math.floor(Date.now() / (windowSec * 1000));
    const cacheUrl = new URL(
      `https://rate-limit.praaman.internal/${bucketKey}/${ip}/${slot}`,
    );
    const existing = await cache.match(cacheUrl);
    const count = existing ? Number(await existing.text()) : 0;
    if (count >= maxRequests) {
      return { allowed: false, retryAfter: windowSec };
    }
    await cache.put(
      cacheUrl,
      new Response(String(count + 1), {
        headers: { "Cache-Control": `max-age=${windowSec + 5}` },
      }),
    );
    return { allowed: true, remaining: Math.max(0, maxRequests - count - 1) };
  } catch {
    return { allowed: true };
  }
}

function resolveCorsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  if (!origin) return {};
  const allowedList = String(
    env?.ALLOWED_ORIGINS || "http://localhost:5173,https://*.vercel.app",
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const isAllowed = allowedList.some((pattern) => {
    if (pattern === origin) return true;
    if (
      pattern === "https://*.vercel.app" &&
      /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)
    ) {
      return true;
    }
    if (
      pattern === "https://*.workers.dev" &&
      /^https:\/\/[a-z0-9.-]+\.workers\.dev$/i.test(origin)
    ) {
      return true;
    }
    return false;
  });

  if (!isAllowed) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, X-Praaman-Api-Key",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function withSecurityHeaders(response, corsHeaders = {}) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(key)) headers.set(key, value);
  }
  for (const [key, value] of Object.entries(corsHeaders)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function jsonResponse(
  payload,
  status = 200,
  extraHeaders = {},
  corsHeaders = {},
) {
  return withSecurityHeaders(
    new Response(JSON.stringify(payload), {
      status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        ...extraHeaders,
      },
    }),
    corsHeaders,
  );
}

async function readBoundedJson(request) {
  const lenHeader = request.headers.get("Content-Length");
  if (lenHeader && Number(lenHeader) > MAX_BODY_BYTES) {
    return { error: "Payload exceeds 1 MB limit", status: 413 };
  }
  const buf = await request.arrayBuffer();
  if (buf.byteLength > MAX_BODY_BYTES) {
    return { error: "Payload exceeds 1 MB limit", status: 413 };
  }
  if (buf.byteLength === 0) return { data: {} };
  try {
    const text = new TextDecoder().decode(buf);
    return { data: JSON.parse(text) };
  } catch {
    return { error: "Invalid JSON request body", status: 400 };
  }
}

async function sha256Buffer(text) {
  return crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(String(text)),
  );
}

async function sha256Hex(text) {
  const digest = await sha256Buffer(text);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

async function timingSafeCompare(provided, expectedHashHex) {
  if (!provided || !expectedHashHex) return false;
  const providedHex = await sha256Hex(provided);
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(providedHex)),
    crypto.subtle.digest(
      "SHA-256",
      enc.encode(String(expectedHashHex).toLowerCase()),
    ),
  ]);
  return crypto.subtle.timingSafeEqual(a, b);
}

function decodeBase64UrlToUint8Array(b64url) {
  const pad = "=".repeat((4 - (b64url.length % 4)) % 4);
  const b64 = (b64url + pad).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function decodeJwtPart(b64url) {
  return JSON.parse(
    new TextDecoder().decode(decodeBase64UrlToUint8Array(b64url)),
  );
}

async function verifyFirebaseIdToken(request, env) {
  const authHeader = request.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const projectId = String(env?.FIREBASE_PROJECT_ID || "").trim();
  if (!projectId) return null;

  try {
    const header = decodeJwtPart(parts[0]);
    const payload = decodeJwtPart(parts[1]);
    if (header.alg !== "RS256" || !header.kid) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.sub || payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`)
      return null;
    if (typeof payload.exp !== "number" || payload.exp <= nowSec) return null;

    const jwksRes = await fetch(
      "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
      { cf: { cacheTtl: 3600, cacheEverything: true } },
    );
    if (!jwksRes.ok) return null;
    const { keys } = await jwksRes.json();
    const jwk = Array.isArray(keys)
      ? keys.find((k) => k.kid === header.kid)
      : null;
    if (!jwk) return null;

    const key = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const sigBytes = decodeBase64UrlToUint8Array(parts[2]);
    const signedData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const valid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      sigBytes,
      signedData,
    );
    if (!valid) return null;

    return {
      uid: String(payload.sub),
      email: String(payload.email || "").toLowerCase(),
      emailVerified: Boolean(payload.email_verified),
      name: String(payload.name || payload.email || "User"),
      claims: payload,
    };
  } catch {
    return null;
  }
}

async function isAdminActor(env, authUser) {
  if (!authUser) return false;
  if (authUser.claims?.admin === true || authUser.claims?.role === "admin")
    return true;
  if (authUser.emailVerified && ROOT_ADMIN_EMAILS.has(authUser.email))
    return true;
  if (env?.ADMINS_DB) {
    const row = await env.ADMINS_DB.prepare(
      "SELECT account_status FROM admins_accounts WHERE uid = ? LIMIT 1",
    )
      .bind(authUser.uid)
      .first();
    if (row?.account_status === "Active") return true;
  }
  return false;
}

async function isOfficerActor(env, authUser) {
  if (!authUser) return false;
  if (await isAdminActor(env, authUser)) return true;
  if (authUser.claims?.officer === true || authUser.claims?.role === "officer")
    return true;
  if (env?.OFFICERS_DB) {
    const row = await env.OFFICERS_DB.prepare(
      "SELECT account_status FROM officers_accounts WHERE uid = ? LIMIT 1",
    )
      .bind(authUser.uid)
      .first();
    if (row?.account_status === "Active") return true;
  }
  return false;
}

async function countTable(db, tableName) {
  if (!db) return null;
  try {
    const row = await db
      .prepare(`SELECT COUNT(*) AS cnt FROM ${tableName}`)
      .first();
    return Number(row?.cnt || 0);
  } catch {
    return null;
  }
}

function filterPayloadByScope(citizenData = {}, allowedScopes = []) {
  const allowed = new Set(allowedScopes);
  const shared = {};
  const blocked = [];

  const scopeMap = {
    basic: ["fullName", "dob", "gender", "preferredLanguage"],
    identity: ["aadhaarLast4", "docType", "eKycVerified"],
    address: ["district", "state", "pincode"],
    family: ["familySummary", "dependentsCount"],
    education: ["level", "institution", "passingYear"],
    employment: ["status", "occupation"],
    bank: ["bankVerified", "ifscMasked"],
    documents: ["verifiedDocumentCount"],
  };

  for (const [scopeKey, fields] of Object.entries(scopeMap)) {
    if (allowed.has(scopeKey)) {
      for (const f of fields) {
        if (citizenData[f] !== undefined) shared[f] = citizenData[f];
      }
    } else {
      blocked.push(scopeKey);
    }
  }

  return { shared, blocked };
}

export default {
  async fetch(request, env) {
    const cors = resolveCorsHeaders(request, env);
    if (request.method === "OPTIONS") {
      return withSecurityHeaders(new Response(null, { status: 204 }), cors);
    }

    const respond = (payload, status = 200, extraHeaders = {}) =>
      jsonResponse(payload, status, extraHeaders, cors);

    try {
      const url = new URL(request.url);

      // Edge anti-bot & scanner block
      const botReason = isSuspiciousClient(request);
      if (botReason) {
        return respond(
          {
            error: "Request blocked by PRAAMAN Anti-Bot Shield",
            reason: botReason,
          },
          403,
        );
      }

      // Sliding-window edge rate limiting on API endpoints
      if (url.pathname.startsWith("/api/")) {
        const isAuthOrWrite =
          request.method !== "GET" || url.pathname.includes("verify-captcha");
        const rl = await checkEdgeRateLimit(
          request,
          isAuthOrWrite ? "write" : "read",
          isAuthOrWrite ? 40 : 120,
          60,
        );
        if (!rl.allowed) {
          return respond(
            {
              error: "Rate limit exceeded. Slow down automated requests.",
              retryAfterSec: rl.retryAfter,
            },
            429,
            { "Retry-After": String(rl.retryAfter) },
          );
        }
      }

      if (
        url.pathname === "/api/middleware/health" ||
        url.pathname === "/api/sql/health"
      ) {
        const [usersCount, documentsCount, officersCount, adminsCount] =
          await Promise.all([
            countTable(env?.USERS_DB, "users_profiles"),
            countTable(env?.USERS_DB, "user_documents"),
            countTable(env?.OFFICERS_DB, "officers_accounts"),
            countTable(env?.ADMINS_DB, "admins_accounts"),
          ]);

        return respond({
          ok: true,
          gateway: "PRAAMAN Zero-Trust SQL & Middleware Gateway",
          runtime: "cloudflare-workers-d1",
          databases: {
            USERS_DB: {
              bound: Boolean(env?.USERS_DB),
              profilesCount: usersCount,
              documentsCount,
            },
            OFFICERS_DB: { bound: Boolean(env?.OFFICERS_DB), officersCount },
            ADMINS_DB: { bound: Boolean(env?.ADMINS_DB), adminsCount },
          },
          checks: {
            csp: true,
            hsts: true,
            timingSafeKeyCheck: true,
            firebaseJwtVerification: Boolean(env?.FIREBASE_PROJECT_ID),
          },
          timestamp: new Date().toISOString(),
        });
      }

      // =====================================================================
      // ISOLATED DATABASE 1 ENDPOINTS: USERS_DB (Citizen Data Vault)
      // =====================================================================
      if (url.pathname === "/api/sql/users/me") {
        const authUser = await verifyFirebaseIdToken(request, env);
        if (!authUser)
          return respond(
            { error: "Unauthorized: valid Firebase Bearer token required" },
            401,
          );
        if (!env?.USERS_DB)
          return respond({ error: "USERS_DB binding missing" }, 503);

        if (request.method === "GET") {
          const profile = await env.USERS_DB.prepare(
            "SELECT uid, email, full_name, aadhaar_mask, auth_method, encrypted_profile_json, digilocker_linked, esign_hash, is_profile_locked, created_at, updated_at FROM users_profiles WHERE uid = ? LIMIT 1",
          )
            .bind(authUser.uid)
            .first();
          const apps = await env.USERS_DB.prepare(
            "SELECT id, app_id, scheme_id, scheme_name, department, status, remarks, submitted_at, updated_at FROM user_applications WHERE citizen_uid = ? ORDER BY submitted_at DESC LIMIT 100",
          )
            .bind(authUser.uid)
            .all();
          return respond({
            ok: true,
            database: "USERS_DB",
            profile: profile || null,
            applications: apps?.results || [],
          });
        }

        if (request.method === "PUT" || request.method === "POST") {
          const parsed = await readBoundedJson(request);
          if (parsed.error)
            return respond({ error: parsed.error }, parsed.status);
          const b = parsed.data || {};
          await env.USERS_DB.prepare(
            `INSERT INTO users_profiles (uid, email, full_name, aadhaar_mask, aadhaar_sha256, auth_method, encrypted_profile_json, digilocker_linked, esign_hash, is_profile_locked, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
             ON CONFLICT(uid) DO UPDATE SET
               email = excluded.email,
               full_name = excluded.full_name,
               aadhaar_mask = COALESCE(excluded.aadhaar_mask, users_profiles.aadhaar_mask),
               aadhaar_sha256 = COALESCE(excluded.aadhaar_sha256, users_profiles.aadhaar_sha256),
               auth_method = COALESCE(excluded.auth_method, users_profiles.auth_method),
               encrypted_profile_json = COALESCE(excluded.encrypted_profile_json, users_profiles.encrypted_profile_json),
               digilocker_linked = excluded.digilocker_linked,
               esign_hash = COALESCE(excluded.esign_hash, users_profiles.esign_hash),
               is_profile_locked = excluded.is_profile_locked,
               updated_at = excluded.updated_at`,
          )
            .bind(
              authUser.uid,
              String(b.email || authUser.email || "").slice(0, 254),
              String(b.fullName || authUser.name || "Citizen").slice(0, 150),
              b.aadhaarMask ? String(b.aadhaarMask).slice(0, 32) : null,
              b.aadhaarSha256 ? String(b.aadhaarSha256).slice(0, 128) : null,
              String(b.authMethod || "Firebase Auth").slice(0, 120),
              JSON.stringify(b.encryptedProfile || {}),
              b.digilockerLinked ? 1 : 0,
              b.eSignHash ? String(b.eSignHash).slice(0, 128) : null,
              b.isProfileLocked ? 1 : 0,
            )
            .run();
          return respond({ ok: true, database: "USERS_DB", uid: authUser.uid });
        }
      }

      if (
        url.pathname === "/api/sql/users/directory" &&
        request.method === "GET"
      ) {
        const authUser = await verifyFirebaseIdToken(request, env);
        if (!authUser) return respond({ error: "Unauthorized" }, 401);
        if (!(await isOfficerActor(env, authUser))) {
          return respond(
            {
              error:
                "Forbidden: Officer or Admin clearance required for citizen directory",
            },
            403,
          );
        }
        if (!env?.USERS_DB)
          return respond({ error: "USERS_DB binding missing" }, 503);
        const rows = await env.USERS_DB.prepare(
          "SELECT uid, email, full_name, aadhaar_mask, auth_method, digilocker_linked, created_at, updated_at FROM users_profiles ORDER BY updated_at DESC LIMIT 200",
        ).all();
        return respond({
          ok: true,
          database: "USERS_DB",
          citizens: rows?.results || [],
        });
      }

      if (
        url.pathname === "/api/sql/users/applications" &&
        request.method === "POST"
      ) {
        const authUser = await verifyFirebaseIdToken(request, env);
        if (!authUser) return respond({ error: "Unauthorized" }, 401);
        if (!env?.USERS_DB)
          return respond({ error: "USERS_DB binding missing" }, 503);
        const parsed = await readBoundedJson(request);
        if (parsed.error)
          return respond({ error: parsed.error }, parsed.status);
        const b = parsed.data || {};
        const appId = String(
          b.appId || `APP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        ).slice(0, 64);

        await env.USERS_DB.prepare(
          `INSERT OR IGNORE INTO users_profiles (uid, email, full_name) VALUES (?, ?, ?)`,
        )
          .bind(authUser.uid, authUser.email || "", authUser.name || "Citizen")
          .run();

        await env.USERS_DB.prepare(
          `INSERT INTO user_applications (id, app_id, citizen_uid, scheme_id, scheme_name, department, status, encrypted_payload, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'Pending', ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ON CONFLICT(app_id) DO UPDATE SET
             encrypted_payload = excluded.encrypted_payload,
             updated_at = excluded.updated_at`,
        )
          .bind(
            appId,
            appId,
            authUser.uid,
            String(b.schemeId || "SCH-001").slice(0, 120),
            String(b.schemeName || "Government Welfare Scheme").slice(0, 250),
            String(b.department || "Government of India").slice(0, 200),
            JSON.stringify(b.encryptedPayload || {}),
          )
          .run();

        return respond(
          { ok: true, database: "USERS_DB", appId, status: "Pending" },
          201,
        );
      }

      if (url.pathname === "/api/sql/users/documents") {
        const authUser = await verifyFirebaseIdToken(request, env);
        if (!authUser) return respond({ error: "Unauthorized" }, 401);
        if (!env?.USERS_DB)
          return respond({ error: "USERS_DB binding missing" }, 503);

        if (request.method === "GET") {
          const requestedUid = url.searchParams.get("uid");
          let targetUid = authUser.uid;
          if (requestedUid && requestedUid !== authUser.uid) {
            if (!(await isOfficerActor(env, authUser))) {
              return respond(
                { error: "Forbidden: Officer or Admin clearance required" },
                403,
              );
            }
            targetUid = requestedUid;
          }
          const docs = await env.USERS_DB.prepare(
            "SELECT id, citizen_uid, name, doc_type, storage_provider, object_key_or_url, file_data_url, sha256_checksum, size_bytes, verified, uploaded_at FROM user_documents WHERE citizen_uid = ? ORDER BY uploaded_at DESC LIMIT 100",
          )
            .bind(targetUid)
            .all();
          return respond({
            ok: true,
            database: "USERS_DB",
            documents: docs?.results || [],
          });
        }

        if (request.method === "DELETE") {
          const docId = String(url.searchParams.get("id") || "").slice(0, 80);
          if (!docId) return respond({ error: "Document id required" }, 400);
          const result = await env.USERS_DB.prepare(
            "DELETE FROM user_documents WHERE id = ? AND citizen_uid = ?",
          )
            .bind(docId, authUser.uid)
            .run();
          return respond({
            ok: true,
            database: "USERS_DB",
            id: docId,
            deleted: result?.meta?.changes ?? 0,
          });
        }

        if (request.method === "POST") {
          const parsed = await readBoundedJson(request);
          if (parsed.error)
            return respond({ error: parsed.error }, parsed.status);
          const b = parsed.data || {};
          const docId = String(
            b.id || `DOC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          ).slice(0, 80);

          await env.USERS_DB.prepare(
            `INSERT OR IGNORE INTO users_profiles (uid, email, full_name) VALUES (?, ?, ?)`,
          )
            .bind(
              authUser.uid,
              authUser.email || "",
              authUser.name || "Citizen",
            )
            .run();

          const dataUrl =
            typeof b.fileDataUrl === "string" &&
            b.fileDataUrl.startsWith("data:")
              ? b.fileDataUrl.slice(0, 900000)
              : null;
          const objectUrl = String(
            b.url || (dataUrl ? `d1://user_documents/${docId}` : ""),
          ).slice(0, 1000);

          await env.USERS_DB.prepare(
            `INSERT INTO user_documents (id, citizen_uid, name, doc_type, storage_provider, object_key_or_url, file_data_url, sha256_checksum, size_bytes, verified)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET
               name = excluded.name,
               doc_type = excluded.doc_type,
               object_key_or_url = excluded.object_key_or_url,
               file_data_url = COALESCE(excluded.file_data_url, user_documents.file_data_url),
               sha256_checksum = COALESCE(excluded.sha256_checksum, user_documents.sha256_checksum),
               verified = excluded.verified`,
          )
            .bind(
              docId,
              authUser.uid,
              String(b.name || "Document").slice(0, 200),
              String(b.docType || "Identity").slice(0, 80),
              String(b.storageProvider || "cloudflare-d1").slice(0, 64),
              objectUrl,
              dataUrl,
              b.sha256 ? String(b.sha256).slice(0, 128) : null,
              Number.isFinite(Number(b.sizeBytes)) ? Number(b.sizeBytes) : null,
              b.verified ? 1 : 0,
            )
            .run();

          return respond({ ok: true, database: "USERS_DB", id: docId }, 201);
        }
      }

      // =====================================================================
      // ISOLATED DATABASE 2 ENDPOINTS: OFFICERS_DB (Department Officers Only)
      // =====================================================================
      if (
        url.pathname === "/api/sql/officers/roster" &&
        request.method === "GET"
      ) {
        const authUser = await verifyFirebaseIdToken(request, env);
        if (!authUser) return respond({ error: "Unauthorized" }, 401);
        if (!(await isOfficerActor(env, authUser))) {
          return respond(
            { error: "Forbidden: Officer or Admin access required" },
            403,
          );
        }
        if (!env?.OFFICERS_DB)
          return respond({ error: "OFFICERS_DB binding missing" }, 503);
        const rows = await env.OFFICERS_DB.prepare(
          "SELECT uid, officer_id, badge_id, name, email, designation, department, jurisdiction, account_status, updated_at FROM officers_accounts ORDER BY updated_at DESC LIMIT 200",
        ).all();
        return respond({
          ok: true,
          database: "OFFICERS_DB",
          officers: rows?.results || [],
        });
      }

      if (
        url.pathname === "/api/sql/officers/reviews" &&
        request.method === "POST"
      ) {
        const authUser = await verifyFirebaseIdToken(request, env);
        if (!authUser) return respond({ error: "Unauthorized" }, 401);
        if (!(await isOfficerActor(env, authUser))) {
          return respond(
            { error: "Forbidden: Officer clearance required" },
            403,
          );
        }
        if (!env?.OFFICERS_DB)
          return respond({ error: "OFFICERS_DB binding missing" }, 503);
        const parsed = await readBoundedJson(request);
        if (parsed.error)
          return respond({ error: parsed.error }, parsed.status);
        const b = parsed.data || {};
        const allowedDecisions = new Set([
          "In Review",
          "Approved",
          "Rejected",
          "Escalated",
          "KYC Verified",
        ]);
        if (!b.appId || !allowedDecisions.has(b.decision)) {
          return respond({ error: "Valid appId and decision required" }, 400);
        }
        const reviewId = `REV-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
        await env.OFFICERS_DB.prepare(
          "INSERT INTO officer_review_logs (id, officer_uid, app_id, decision, remarks) VALUES (?, ?, ?, ?, ?)",
        )
          .bind(
            reviewId,
            authUser.uid,
            String(b.appId).slice(0, 64),
            b.decision,
            String(b.remarks || "").slice(0, 1000),
          )
          .run();

        if (
          env?.USERS_DB &&
          ["In Review", "Approved", "Rejected", "Escalated"].includes(
            b.decision,
          )
        ) {
          await env.USERS_DB.prepare(
            `UPDATE user_applications SET status = ?, remarks = ?, assigned_officer_uid = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE app_id = ?`,
          )
            .bind(
              b.decision,
              String(b.remarks || "").slice(0, 1000),
              authUser.uid,
              String(b.appId).slice(0, 64),
            )
            .run();
        }
        return respond({ ok: true, database: "OFFICERS_DB", reviewId });
      }

      // =====================================================================
      // ISOLATED DATABASE 3 ENDPOINTS: ADMINS_DB (Root Admins Only)
      // =====================================================================
      if (
        url.pathname === "/api/sql/admins/overview" &&
        request.method === "GET"
      ) {
        const authUser = await verifyFirebaseIdToken(request, env);
        if (!authUser) return respond({ error: "Unauthorized" }, 401);
        if (!(await isAdminActor(env, authUser))) {
          return respond(
            { error: "Forbidden: Root Admin access required" },
            403,
          );
        }
        if (!env?.ADMINS_DB)
          return respond({ error: "ADMINS_DB binding missing" }, 503);

        const [admins, depts, keys, audits] = await Promise.all([
          env.ADMINS_DB.prepare(
            "SELECT uid, badge_id, name, email, designation, department, account_status FROM admins_accounts LIMIT 50",
          ).all(),
          env.ADMINS_DB.prepare(
            "SELECT dept_id, code, name, ministry, status, latency_ms FROM departments_registry LIMIT 50",
          ).all(),
          env.ADMINS_DB.prepare(
            "SELECT key_id, key_prefix, name, department_id, status, usage_count FROM middleware_api_keys LIMIT 100",
          ).all(),
          env.ADMINS_DB.prepare(
            "SELECT log_id, actor_name, actor_role, action, target, severity, entry_hash, created_at FROM admin_audit_logs ORDER BY created_at DESC LIMIT 100",
          ).all(),
        ]);

        return respond({
          ok: true,
          database: "ADMINS_DB",
          admins: admins?.results || [],
          departments: depts?.results || [],
          apiKeys: keys?.results || [],
          auditLogs: audits?.results || [],
        });
      }

      if (
        url.pathname === "/api/sql/admins/bootstrap" &&
        request.method === "POST"
      ) {
        const authUser = await verifyFirebaseIdToken(request, env);
        if (!authUser) return respond({ error: "Unauthorized" }, 401);
        if (!(await isAdminActor(env, authUser))) {
          return respond(
            {
              error:
                "Forbidden: Root Admin clearance required to bootstrap databases",
            },
            403,
          );
        }
        if (!env?.ADMINS_DB || !env?.OFFICERS_DB || !env?.USERS_DB) {
          return respond(
            {
              error:
                "One or more D1 database bindings (USERS_DB, OFFICERS_DB, ADMINS_DB) missing",
            },
            503,
          );
        }

        const now = new Date().toISOString();
        const auditId = `AUD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
        const entryHash = await sha256Hex(
          `${auditId}|${authUser.uid}|BOOTSTRAP|${now}`,
        );

        await env.ADMINS_DB.batch([
          env.ADMINS_DB.prepare(
            `INSERT INTO admins_accounts (uid, badge_id, name, email, designation, department, account_status)
             VALUES (?, ?, ?, ?, 'Authenticated Root Custodian', 'PRAAMAN Control Plane', 'Active')
             ON CONFLICT(uid) DO UPDATE SET email = excluded.email, name = excluded.name, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
          ).bind(
            authUser.uid,
            `ADM-${authUser.uid.slice(0, 6).toUpperCase()}`,
            authUser.name || "Root Custodian",
            authUser.email,
          ),
          env.ADMINS_DB.prepare(
            `INSERT INTO admin_audit_logs (log_id, actor_uid, actor_name, actor_role, action, target, what_changed, severity, prev_hash, entry_hash)
             VALUES (?, ?, ?, 'admin', 'Verified 3 isolated D1 SQL databases', 'USERS_DB / OFFICERS_DB / ADMINS_DB', 'Synchronized Admin SQL bootstrap', 'Auth', '0000000000000000', ?)`,
          ).bind(
            auditId,
            authUser.uid,
            authUser.name || authUser.email,
            entryHash,
          ),
        ]);

        const [usersCount, officersCount, adminsCount] = await Promise.all([
          countTable(env.USERS_DB, "users_profiles"),
          countTable(env.OFFICERS_DB, "officers_accounts"),
          countTable(env.ADMINS_DB, "admins_accounts"),
        ]);

        return respond({
          ok: true,
          bootstrappedAt: now,
          counts: {
            USERS_DB: usersCount,
            OFFICERS_DB: officersCount,
            ADMINS_DB: adminsCount,
          },
        });
      }

      if (url.pathname === "/api/sql/admins/workspace") {
        const authUser = await verifyFirebaseIdToken(request, env);
        if (!authUser) return respond({ error: "Unauthorized" }, 401);
        if (!(await isOfficerActor(env, authUser))) {
          return respond(
            { error: "Forbidden: Officer or Admin clearance required" },
            403,
          );
        }
        if (!env?.ADMINS_DB)
          return respond({ error: "ADMINS_DB binding missing" }, 503);

        await env.ADMINS_DB.prepare(
          `CREATE TABLE IF NOT EXISTS portal_workspace_state (
            id TEXT PRIMARY KEY,
            state_json TEXT NOT NULL DEFAULT '{}',
            updated_by TEXT,
            updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
          )`,
        ).run();

        if (request.method === "GET") {
          const row = await env.ADMINS_DB.prepare(
            "SELECT state_json, updated_by, updated_at FROM portal_workspace_state WHERE id = ? LIMIT 1",
          )
            .bind("default")
            .first();
          let state = null;
          if (row?.state_json) {
            try {
              state = JSON.parse(row.state_json);
            } catch {}
          }
          return respond({
            ok: true,
            database: "ADMINS_DB",
            state,
            updatedAt: row?.updated_at || null,
          });
        }

        if (request.method === "PUT") {
          if (!(await isAdminActor(env, authUser))) {
            return respond(
              {
                error:
                  "Forbidden: Root Admin clearance required to update workspace config",
              },
              403,
            );
          }
          const parsed = await readBoundedJson(request);
          if (parsed.error)
            return respond({ error: parsed.error }, parsed.status);
          const payload = parsed.data?.state || parsed.data || {};
          await env.ADMINS_DB.prepare(
            `INSERT INTO portal_workspace_state (id, state_json, updated_by, updated_at)
             VALUES ('default', ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
             ON CONFLICT(id) DO UPDATE SET
               state_json = excluded.state_json,
               updated_by = excluded.updated_by,
               updated_at = excluded.updated_at`,
          )
            .bind(JSON.stringify(payload), authUser.email || authUser.uid)
            .run();
          return respond({ ok: true, database: "ADMINS_DB", saved: true });
        }
      }

      if (
        url.pathname === "/api/middleware/transfer" &&
        request.method === "POST"
      ) {
        const apiKey = request.headers.get("X-Praaman-Api-Key") || "";
        if (!apiKey || !apiKey.startsWith("prm_")) {
          return respond(
            { error: "Missing or malformed X-Praaman-Api-Key header" },
            401,
          );
        }

        const parsed = await readBoundedJson(request);
        if (parsed.error)
          return respond({ error: parsed.error }, parsed.status);

        const body = parsed.data || {};
        if (body.expectedKeyHash) {
          const valid = await timingSafeCompare(apiKey, body.expectedKeyHash);
          if (!valid) {
            return respond({ error: "Invalid API key signature" }, 403);
          }
        }

        const scopes = Array.isArray(body.scopes) ? body.scopes : [];
        const { shared, blocked } = filterPayloadByScope(
          body.citizenData || {},
          scopes,
        );
        const transferId = `TRF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
        const signature = await sha256Hex(
          `${transferId}|${body.targetDepartment || ""}|${JSON.stringify(shared)}`,
        );

        return respond({
          ok: true,
          transferId,
          direction: "site-a-to-site-b",
          targetDepartment: body.targetDepartment || "Linked Department",
          shared,
          blocked,
          signature,
          timestamp: new Date().toISOString(),
        });
      }

      if (
        url.pathname === "/api/middleware/fetch" &&
        request.method === "POST"
      ) {
        const apiKey = request.headers.get("X-Praaman-Api-Key") || "";
        if (!apiKey || !apiKey.startsWith("prm_")) {
          return respond(
            { error: "Missing or malformed X-Praaman-Api-Key header" },
            401,
          );
        }

        const parsed = await readBoundedJson(request);
        if (parsed.error)
          return respond({ error: parsed.error }, parsed.status);

        const body = parsed.data || {};
        if (body.expectedKeyHash) {
          const valid = await timingSafeCompare(apiKey, body.expectedKeyHash);
          if (!valid) {
            return respond({ error: "Unauthorized department API key" }, 403);
          }
        }

        const scopes = Array.isArray(body.scopes) ? body.scopes : [];
        const { shared, blocked } = filterPayloadByScope(
          body.citizenData || {},
          scopes,
        );
        const signature = await sha256Hex(
          `FETCH|${body.departmentId || ""}|${JSON.stringify(shared)}`,
        );

        return respond({
          ok: true,
          fetchId: `FCH-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          direction: "department-pull",
          shared,
          blocked,
          signature,
          timestamp: new Date().toISOString(),
        });
      }

      if (
        url.pathname === "/api/security/report" &&
        request.method === "POST"
      ) {
        const parsed = await readBoundedJson(request);
        if (parsed.error)
          return respond({ error: parsed.error }, parsed.status);
        const b = parsed.data || {};
        if (env?.ADMINS_DB) {
          const id = `SEC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
          const hash = await sha256Hex(
            `${id}|${b.type || "bot"}|${Date.now()}`,
          );
          await env.ADMINS_DB.prepare(
            `INSERT INTO admin_audit_logs (log_id, actor_uid, actor_name, actor_role, action, target, what_changed, severity, prev_hash, entry_hash)
             VALUES (?, ?, ?, 'system', ?, 'Security Guard', ?, 'Warning', '0000000000000000', ?)`,
          )
            .bind(
              id,
              String(b.identifier || "anonymous").slice(0, 64),
              String(b.identifier || "Edge Bot Guard").slice(0, 120),
              `Blocked ${String(b.type || "suspicious-activity").slice(0, 80)} on ${String(b.path || "/").slice(0, 80)}`,
              String(b.detail || "Security guard event").slice(0, 500),
              hash,
            )
            .run()
            .catch(() => {});
        }
        return respond({ ok: true, recorded: true });
      }

      if (url.pathname === "/api/verify-captcha" && request.method === "POST") {
        const parsed = await readBoundedJson(request);
        if (parsed.error)
          return respond({ error: parsed.error }, parsed.status);
        const body = parsed.data || {};
        const token = typeof body.token === "string" ? body.token.trim() : "";
        if (!token || token.length > 4096) {
          return respond(
            {
              success: false,
              error: "Missing or invalid human verification token",
            },
            400,
          );
        }

        if (env?.RECAPTCHA_SECRET_KEY) {
          const remoteIp = request.headers.get("CF-Connecting-IP") || "";
          const formBody = new URLSearchParams({
            secret: env.RECAPTCHA_SECRET_KEY,
            response: token,
            ...(remoteIp ? { remoteip: remoteIp } : {}),
          });
          const verifyRes = await fetch(
            "https://www.google.com/recaptcha/api/siteverify",
            {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded" },
              body: formBody,
            },
          );
          if (!verifyRes.ok) {
            return respond(
              {
                success: false,
                error: "reCAPTCHA verification service unavailable",
              },
              403,
            );
          }
          const result = await verifyRes.json();
          if (!result.success) {
            return respond(
              { success: false, error: "reCAPTCHA verification failed" },
              403,
            );
          }
          return respond({
            success: true,
            verifiedAt: new Date().toISOString(),
          });
        }

        return respond(
          {
            success: false,
            error: "RECAPTCHA_SECRET_KEY is not configured on Worker",
          },
          503,
        );
      }

      if (env?.ASSETS) {
        const assetResponse = await env.ASSETS.fetch(request);
        return withSecurityHeaders(assetResponse);
      }

      return respond({ error: "Not found" }, 404);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(
        JSON.stringify({
          level: "error",
          message: "Worker request failed",
          error: message,
          path: new URL(request.url).pathname,
        }),
      );
      return respond({ error: "Internal gateway error" }, 500);
    }
  },
};
