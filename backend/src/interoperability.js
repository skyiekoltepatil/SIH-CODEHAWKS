import crypto from "node:crypto";
import { pool } from "./db.js";
import { config } from "./config.js";
import { sha256Hex } from "./firebaseAuth.js";

const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

export function isValidAadhaarVerhoeff(num) {
  const digits = String(num || "").replace(/\s+/g, "");
  if (!/^\d{12}$/.test(digits)) return false;
  let c = 0;
  digits
    .split("")
    .reverse()
    .forEach((d, idx) => {
      c = VERHOEFF_D[c][VERHOEFF_P[idx % 8][Number(d)]];
    });
  return c === 0;
}

export function maskAadhaar(num) {
  const digits = String(num || "").replace(/\D/g, "");
  if (digits.length < 4) return "";
  return `XXXX XXXX ${digits.slice(-4)}`;
}

/**
 * Canonical Data Standard (`praaman.citizen.v1`):
 * Normalizes disparate department shapes (legacy flat JSON, Portal Citizen Master Profile,
 * and PostgreSQL MDM columns) into one canonical standard payload.
 */
export function normalizeToCanonicalCitizen(input = {}) {
  const raw = input?.rawProfile || input || {};
  const pd = input?.personalDetails || raw.basic || {};
  const cd = input?.contactDetails || raw.address?.current || raw.address || {};
  const idd = input?.identityDetails || raw.identity || {};
  const ed = input?.educationEmployment || raw.education || {};
  const emp = raw.employment || input?.educationEmployment || {};
  const bank = input?.bankDetails || raw.bank || {};
  const fam = input?.familyDetails || raw.family || {};

  const fullName =
    pd.fullName ||
    [pd.firstName, pd.middleName, pd.lastName].filter(Boolean).join(" ").trim() ||
    input?.fullName ||
    input?.name ||
    "";

  return {
    schemaVersion: "praaman.citizen.v1",
    basic: {
      fullName,
      firstName: pd.firstName || fullName.split(" ")[0] || "",
      lastName: pd.lastName || fullName.split(" ").slice(1).join(" ") || "",
      dob: pd.dob || "",
      gender: pd.gender || "",
      email: pd.officialEmail || pd.email || input?.email || "",
      mobile: pd.mobile || pd.mobileNumber || cd.phoneNumber || cd.mobile || "",
      nationality: pd.nationality || "Indian",
      domicile: pd.domicile || cd.state || "",
      preferredLanguage: pd.preferredLanguage || "English",
    },
    identity: {
      docType: idd.docType || "Aadhaar",
      docNumber: idd.docNumber || idd.aadhaarNumber || "",
      aadhaarMask: maskAadhaar(idd.docNumber || idd.aadhaarNumber || input?.aadhaarMask),
      panNumber: idd.panNumber || "",
      verified: Boolean(idd.verified || idd.aadhaarVerified),
    },
    address: {
      line1: cd.line1 || cd.address || "",
      district: cd.district || "",
      state: cd.state || "",
      pincode: cd.pincode || "",
      country: cd.country || "India",
    },
    education: {
      level: ed.level || ed.highestQualification || "",
      highestQualification: ed.highestQualification || ed.level || "",
      institution: ed.institution || ed.collegeName || "",
      passingYear: ed.passingYear || "",
      occupation: ed.occupation || emp.jobRole || "",
    },
    employment: {
      status: emp.status || emp.employmentStatus || "",
      jobRole: emp.jobRole || emp.occupation || "",
      organization: emp.organization || emp.employer || "",
      annualIncome: emp.annualIncome || bank.annualIncome || "",
    },
    bank: {
      bankName: bank.bankName || "",
      ifsc: bank.ifsc || bank.ifscCode || "",
      accountHolder: bank.accountHolder || fullName,
      accountNumber: bank.accountNumber || "",
      verified: Boolean(bank.verified),
    },
    family: fam,
    land: raw.land || {},
    documents: Array.isArray(input?.documents) ? input.documents : [],
    schemes: Array.isArray(input?.schemes) ? input.schemes : [],
    savedAt: raw.savedAt || input?.updatedAt || new Date().toISOString(),
  };
}

/**
 * Master Data Quality Validation Engine (SIH 26129)
 */
export function runDataQualityChecks(profileInput = {}) {
  const canonical = normalizeToCanonicalCitizen(profileInput);
  const issues = [];
  const checks = [
    {
      field: "basic.fullName",
      weight: 15,
      valid: String(canonical.basic.fullName || "").trim().length >= 2,
      message: "Full legal name is required",
    },
    {
      field: "basic.email",
      weight: 10,
      valid: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(canonical.basic.email || ""),
      message: "Valid email format expected",
    },
    {
      field: "basic.mobile",
      weight: 10,
      valid: /^\d{10}$/.test(String(canonical.basic.mobile || "").replace(/\D/g, "").slice(-10)),
      message: "10-digit mobile number recommended for OTP & DBT alerts",
    },
    {
      field: "basic.dob",
      weight: 10,
      valid: Boolean(canonical.basic.dob),
      message: "Date of birth required for scheme age eligibility",
    },
    {
      field: "identity.aadhaar",
      weight: 20,
      valid:
        Boolean(canonical.identity.aadhaarMask) ||
        isValidAadhaarVerhoeff(canonical.identity.docNumber),
      message: "Aadhaar number (12 digits, Verhoeff checksum) missing or invalid",
    },
    {
      field: "identity.pan",
      weight: 5,
      valid:
        !canonical.identity.panNumber ||
        /^[A-Z]{5}\d{4}[A-Z]$/i.test(canonical.identity.panNumber.trim()),
      message: "PAN format should match ABCDE1234F",
    },
    {
      field: "address.state_pincode",
      weight: 15,
      valid:
        Boolean(canonical.address.state) &&
        (!canonical.address.pincode || /^\d{6}$/.test(String(canonical.address.pincode).trim())),
      message: "State and 6-digit PIN code recommended for regional routing",
    },
    {
      field: "bank.ifsc",
      weight: 15,
      valid:
        Boolean(canonical.bank.bankName) ||
        /^[A-Z]{4}0[A-Z0-9]{6}$/i.test(String(canonical.bank.ifsc || "").trim()),
      message: "Bank name or valid 11-character IFSC required for DBT transfers",
    },
  ];

  let score = 0;
  for (const c of checks) {
    if (c.valid) score += c.weight;
    else issues.push({ field: c.field, severity: c.weight >= 15 ? "warning" : "info", message: c.message });
  }

  return {
    schemaVersion: "praaman.citizen.v1",
    score: Math.min(100, score),
    passedCritical: score >= 35,
    issues,
  };
}

const ALL_SCOPES = [
  "basic",
  "identity",
  "address",
  "education",
  "employment",
  "bank",
  "family",
  "land",
  "documents",
  "schemes",
];

/**
 * Projects a citizen bundle strictly onto allowed DPDP scopes, removing blocked sections.
 */
export function extractScopedPayload(canonicalProfile, allowedScopes = []) {
  const canonical = normalizeToCanonicalCitizen(canonicalProfile);
  const effective = new Set(Array.isArray(allowedScopes) ? allowedScopes : []);
  const shared = {
    schemaVersion: "praaman.exchange.v1",
    updatedAt: canonical.savedAt || new Date().toISOString(),
  };
  const blocked = ["biometricRaw"];

  for (const scope of ALL_SCOPES) {
    if (effective.has(scope)) {
      if (scope === "bank") {
        const acct = String(canonical.bank?.accountNumber || "");
        shared.bank = {
          bankName: canonical.bank?.bankName || "",
          ifsc: canonical.bank?.ifsc || "",
          verified: Boolean(canonical.bank?.verified),
          accountNumberMasked: acct.length >= 4 ? `••••${acct.slice(-4)}` : "",
        };
      } else if (scope === "identity") {
        shared.identity = {
          docType: canonical.identity?.docType || "Aadhaar",
          aadhaarMask: canonical.identity?.aadhaarMask || "",
          verified: Boolean(canonical.identity?.verified),
        };
      } else {
        shared[scope] = canonical[scope];
      }
    } else {
      blocked.push(scope);
    }
  }

  return { shared, blocked };
}

/**
 * Legacy & Modern Adapter Converter (CSV <-> Canonical JSON) for older municipal systems
 */
export function toLegacyCsvRow(canonical) {
  const c = normalizeToCanonicalCitizen(canonical);
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const headers = [
    "schema_version",
    "full_name",
    "dob",
    "gender",
    "email",
    "mobile",
    "aadhaar_mask",
    "district",
    "state",
    "pincode",
    "highest_qualification",
    "bank_name",
    "ifsc",
  ];
  const values = [
    c.schemaVersion,
    c.basic.fullName,
    c.basic.dob,
    c.basic.gender,
    c.basic.email,
    c.basic.mobile,
    c.identity.aadhaarMask,
    c.address.district,
    c.address.state,
    c.address.pincode,
    c.education.highestQualification,
    c.bank.bankName,
    c.bank.ifsc,
  ];
  return `${headers.join(",")}\n${values.map(esc).join(",")}`;
}

export function fromLegacyCsvOrKv(rawInput = "") {
  const text = String(rawInput || "").trim();
  if (!text) return {};
  const lines = text.split(/\r?\n/).filter(Boolean);
  if (lines.length >= 2 && lines[0].includes(",")) {
    const parseRow = (row) =>
      row
        .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
        .map((cell) => cell.trim().replace(/^"|"$/g, "").replace(/""/g, '"'));
    const headers = parseRow(lines[0]);
    const vals = parseRow(lines[1]);
    const map = {};
    headers.forEach((h, i) => {
      map[h] = vals[i] || "";
    });
    return normalizeToCanonicalCitizen({
      personalDetails: {
        fullName: map.full_name || map.fullName || "",
        dob: map.dob || "",
        gender: map.gender || "",
        officialEmail: map.email || "",
        mobile: map.mobile || "",
      },
      identityDetails: {
        aadhaarNumber: map.aadhaar_mask || map.aadhaar || "",
      },
      contactDetails: {
        district: map.district || "",
        state: map.state || "",
        pincode: map.pincode || "",
      },
      educationEmployment: {
        highestQualification: map.highest_qualification || "",
      },
      bankDetails: {
        bankName: map.bank_name || "",
        ifsc: map.ifsc || "",
      },
    });
  }

  // Fallback KEY=VALUE parser
  const kv = {};
  for (const line of lines) {
    const idx = line.indexOf("=");
    if (idx > 0) {
      kv[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
    }
  }
  return normalizeToCanonicalCitizen({
    personalDetails: {
      fullName: kv.full_name || kv.name || "",
      dob: kv.dob || "",
      officialEmail: kv.email || "",
      mobile: kv.mobile || "",
    },
    contactDetails: {
      district: kv.district || "",
      state: kv.state || "",
      pincode: kv.pincode || "",
    },
  });
}

export async function appendAuditLog({
  actor = "System",
  actorUid = "system",
  actorRole = "system",
  action,
  target = "System",
  whatChanged = "",
  changes = {},
  severity = "Info",
}) {
  const lastRes = await pool.query(
    "SELECT hash FROM audit_logs ORDER BY created_at DESC LIMIT 1",
  );
  const prevHash = lastRes.rows[0]?.hash || "0000000000000000";
  const nowIso = new Date().toISOString();
  const id = `AUD-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
  const hash = sha256Hex(`${prevHash}|${actorUid}|${action}|${target}|${nowIso}`).slice(0, 32);

  await pool.query(
    `INSERT INTO audit_logs
     (id, actor, actor_uid, actor_role, action, target, what_changed, changes, severity, prev_hash, hash, timestamp, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,NOW())`,
    [
      id,
      String(actor).slice(0, 150),
      String(actorUid).slice(0, 128),
      String(actorRole).slice(0, 64),
      String(action || "Action recorded").slice(0, 500),
      String(target).slice(0, 200),
      String(whatChanged || action || "").slice(0, 500),
      JSON.stringify(changes || {}),
      severity,
      prevHash,
      hash,
      nowIso,
    ],
  );
  return { id, hash, prevHash, timestamp: nowIso };
}

export function signDocumentUrl(docId, baseUrl) {
  const exp = Date.now() + 2 * 60 * 60 * 1000;
  const sig = crypto
    .createHmac("sha256", config.signingSecret)
    .update(`${docId}:${exp}`)
    .digest("hex");
  return `${baseUrl}/api/documents/${encodeURIComponent(docId)}/download?exp=${exp}&sig=${sig}`;
}

export function verifyDocumentSig(docId, exp, sig) {
  if (!exp || !sig) return false;
  const expMs = Number(exp);
  if (!Number.isFinite(expMs) || expMs < Date.now()) return false;
  const expected = crypto
    .createHmac("sha256", config.signingSecret)
    .update(`${docId}:${expMs}`)
    .digest("hex");
  const a = Buffer.from(String(sig), "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function getPublicBaseUrl(req) {
  if (process.env.PUBLIC_API_URL) {
    return process.env.PUBLIC_API_URL.replace(/\/+$/, "");
  }
  const proto = req.headers["x-forwarded-proto"] || req.protocol || "http";
  const host = req.headers["x-forwarded-host"] || req.get("host") || `localhost:${config.port}`;
  return `${proto}://${host}`;
}
