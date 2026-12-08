import crypto, { createPublicKey } from "node:crypto";
import { jwtVerify, decodeProtectedHeader } from "jose";
import { config } from "./config.js";
import { pool } from "./db.js";

const FIREBASE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let cachedCerts = null;
let certsExpireAt = 0;

async function getFirebaseCerts() {
  if (cachedCerts && Date.now() < certsExpireAt) {
    return cachedCerts;
  }
  const res = await fetch(FIREBASE_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Google Firebase public certs (${res.status})`);
  }
  const cc = res.headers.get("cache-control") || "";
  const match = cc.match(/max-age=(\d+)/i);
  const maxAgeSec = match ? Number(match[1]) : 3600;
  cachedCerts = await res.json();
  certsExpireAt = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

export async function verifyFirebaseIdToken(idToken) {
  if (!idToken || typeof idToken !== "string") {
    throw new Error("Missing Firebase ID token");
  }
  const header = decodeProtectedHeader(idToken);
  if (!header?.kid) {
    throw new Error("Token missing key identifier (kid)");
  }

  let certs = await getFirebaseCerts();
  if (!certs[header.kid]) {
    certsExpireAt = 0;
    certs = await getFirebaseCerts();
  }
  const pem = certs[header.kid];
  if (!pem) {
    throw new Error("Unrecognized Firebase token signing key");
  }

  const publicKey = createPublicKey(pem);
  const { payload } = await jwtVerify(idToken, publicKey, {
    issuer: `https://securetoken.google.com/${config.firebaseProjectId}`,
    audience: config.firebaseProjectId,
    algorithms: ["RS256"],
  });

  const uid = payload.user_id || payload.sub;
  if (!uid) {
    throw new Error("Firebase token missing uid");
  }

  return {
    uid: String(uid),
    email: String(payload.email || "").toLowerCase(),
    emailVerified: Boolean(payload.email_verified),
    name: String(payload.name || ""),
    claims: payload,
  };
}

export async function resolveAuthoritativeRole(fbUser) {
  if (!fbUser?.uid) return { role: "citizen", adminRecord: null, officerRecord: null };
  const emailLower = (fbUser.email || "").toLowerCase();
  const claims = fbUser.claims || {};

  const [adminByUid, adminByEmail, officerByUid, officerByEmail, userRes] =
    await Promise.all([
      pool.query("SELECT * FROM admins WHERE id = $1 OR uid = $1 LIMIT 1", [fbUser.uid]),
      emailLower
        ? pool.query("SELECT * FROM admins WHERE LOWER(email) = $1 LIMIT 1", [emailLower])
        : { rows: [] },
      pool.query("SELECT * FROM officers WHERE id = $1 OR uid = $1 LIMIT 1", [fbUser.uid]),
      emailLower
        ? pool.query("SELECT * FROM officers WHERE LOWER(email) = $1 LIMIT 1", [emailLower])
        : { rows: [] },
      pool.query("SELECT * FROM users WHERE uid = $1 LIMIT 1", [fbUser.uid]),
    ]);

  const adminRow = adminByUid.rows[0] || adminByEmail.rows[0] || null;
  const officerRow = officerByUid.rows[0] || officerByEmail.rows[0] || null;
  const userRow = userRes.rows[0] || null;

  const isSuspended = (row) =>
    row &&
    (row.account_status === "Suspended" || row.status === "Suspended");

  let role = "citizen";
  if (claims.admin === true || claims.role === "admin") {
    role = "admin";
  } else if (fbUser.emailVerified && config.verifiedAdminEmails.has(emailLower)) {
    role = "admin";
  } else if (adminRow && !isSuspended(adminRow)) {
    role = "admin";
  } else if (claims.officer === true || claims.role === "officer") {
    role = "officer";
  } else if (officerRow && !isSuspended(officerRow)) {
    role = "officer";
  } else if (userRow?.role === "admin" || userRow?.role === "officer") {
    role = userRow.role;
  }

  return {
    role,
    adminRecord: adminRow,
    officerRecord: officerRow,
    userRow,
  };
}

export async function requireFirebaseAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";
    if (!token) {
      return res.status(401).json({ error: "Missing Firebase Authorization Bearer token" });
    }
    const fbUser = await verifyFirebaseIdToken(token);
    const resolved = await resolveAuthoritativeRole(fbUser);
    req.user = {
      ...fbUser,
      role: resolved.role,
      adminRecord: resolved.adminRecord,
      officerRecord: resolved.officerRecord,
    };
    return next();
  } catch (err) {
    return res
      .status(401)
      .json({ error: `Firebase Auth verification failed: ${err.message}` });
  }
}

export function requirePrivileged(req, res, next) {
  if (req.user?.role === "admin" || req.user?.role === "officer") {
    return next();
  }
  return res.status(403).json({ error: "Forbidden: Officer or Admin role required" });
}

export function requireAdmin(req, res, next) {
  if (req.user?.role === "admin") {
    return next();
  }
  return res.status(403).json({ error: "Forbidden: Root Administrator role required" });
}

export function sha256Hex(value) {
  return crypto.createHash("sha256").update(String(value ?? "")).digest("hex");
}

export async function verifyDepartmentApiKey(
  rawKey,
  { requiredDirection = null, departmentId = null } = {},
) {
  const cleanKey = String(rawKey || "").trim();
  if (!cleanKey || !cleanKey.startsWith("prm_gw_")) {
    return { valid: false, reason: "Invalid API key format (expected prm_gw_...)" };
  }
  const keyHash = sha256Hex(cleanKey);
  const res = await pool.query(
    "SELECT * FROM department_api_keys WHERE key_hash = $1 LIMIT 1",
    [keyHash],
  );
  if (res.rows.length === 0) {
    return { valid: false, reason: "API key not recognized by PRAAMAN Gateway" };
  }
  const row = res.rows[0];
  if (row.status !== "Active") {
    return { valid: false, reason: `API key is ${row.status}` };
  }
  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
    return { valid: false, reason: "API key has expired" };
  }
  if (departmentId && row.department_id !== departmentId) {
    return {
      valid: false,
      reason: `API key belongs to ${row.department_name}, not "${departmentId}"`,
    };
  }
  const dirs = Array.isArray(row.allowed_directions)
    ? row.allowed_directions
    : ["push", "pull"];
  if (requiredDirection && !dirs.includes(requiredDirection)) {
    return {
      valid: false,
      reason: `API key does not permit "${requiredDirection}" direction`,
    };
  }

  return {
    valid: true,
    keyRecord: {
      id: row.id,
      name: row.name,
      departmentId: row.department_id,
      departmentName: row.department_name,
      keyPrefix: row.key_prefix,
      scopes: Array.isArray(row.scopes) ? row.scopes : [],
      allowedDirections: dirs,
      rateLimitPerMin: row.rate_limit_per_min || 120,
      status: row.status,
      expiresAt: row.expires_at,
      usageCount: Number(row.usage_count || 0),
    },
  };
}

export async function requireDeptOrFirebase(req, res, next) {
  const apiKey = req.headers["x-praaman-api-key"];
  if (apiKey) {
    const check = await verifyDepartmentApiKey(String(apiKey));
    if (check.valid) {
      req.departmentKey = check.keyRecord;
      return next();
    }
    return res.status(403).json({ error: check.reason });
  }
  return requireFirebaseAuth(req, res, next);
}
