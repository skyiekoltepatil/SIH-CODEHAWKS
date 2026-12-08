/**
 * PRAAMAN Interoperability Middleware API Client
 * --------------------------------------------------------------------------
 * Routes scoped API key management, DPDP consent-based exchanges, Site B
 * push/inbox events, legacy adapters, workflow orchestration, exceptions,
 * data quality checks, and SLA monitoring through the Docker PostgreSQL API.
 */

import { auth } from "../firebase.js";
import { apiFetch, getBackendBaseUrl } from "./dockerApi.js";
import { sha256Hex, timingSafeHexEqual } from "../utils/secureVault.js";

const KEY_REGISTRY_LS = "praaman_middleware_api_keys_v1";
const TRANSFER_LOG_LS = "praaman_middleware_transfers_v1";
const SITE_B_INBOX_LS = "praaman_site_b_inbox_v1";

function readJsonLs(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonLs(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

export const MIDDLEWARE_SCOPES = [
  { id: "basic", label: "Basic Identity (Name, DOB, Gender)" },
  { id: "identity", label: "e-KYC Identity (Masked Aadhaar / PAN)" },
  { id: "address", label: "Verified Residential Address" },
  { id: "family", label: "Family & Dependents Summary" },
  { id: "education", label: "Education & Academic Records" },
  { id: "employment", label: "Employment & Occupation" },
  { id: "bank", label: "Bank Verification (IFSC & Status Only)" },
  { id: "documents", label: "Verified Document Vault & URLs" },
  { id: "schemes", label: "Schemes & Enrolled Applications" },
];

export const LINKED_DEPARTMENTS = [
  {
    id: "scholarship",
    code: "NSP-SCH",
    name: "Scholarship Department",
    ministry: "Ministry of Education · NSP",
    endpoint: "/api/middleware/transfer?dept=scholarship",
    defaultScopes: ["basic", "education", "employment", "bank", "documents", "schemes"],
  },
  {
    id: "education",
    code: "EDU-CERT",
    name: "Education Department",
    ministry: "State Higher & Technical Education",
    endpoint: "/api/middleware/transfer?dept=education",
    defaultScopes: ["identity", "education", "employment", "documents", "schemes"],
  },
  {
    id: "health",
    code: "MOHFW-AB",
    name: "Health Department (MoHFW)",
    ministry: "Ministry of Health & Family Welfare",
    endpoint: "/api/middleware/transfer?dept=health",
    defaultScopes: ["basic", "address", "family", "documents", "schemes"],
  },
  {
    id: "revenue",
    code: "REV-EDIST",
    name: "Revenue / Income Department",
    ministry: "State Revenue & e-District",
    endpoint: "/api/middleware/transfer?dept=revenue",
    defaultScopes: ["basic", "address", "family", "employment", "bank", "documents", "schemes"],
  },
  {
    id: "utility",
    code: "UTIL-SUB",
    name: "Utility Services Board",
    ministry: "State Power & Civil Utilities",
    endpoint: "/api/middleware/transfer?dept=utility",
    defaultScopes: ["basic", "address", "bank", "documents", "schemes"],
  },
  {
    id: "pmkisan",
    code: "AGRI-PMK",
    name: "PM-KISAN (Agriculture Ministry)",
    ministry: "Ministry of Agriculture & Farmers Welfare",
    endpoint: "/api/middleware/transfer?dept=pmkisan",
    defaultScopes: ["basic", "identity", "bank", "documents", "schemes"],
  },
  {
    id: "uidai",
    code: "UIDAI-EKYC",
    name: "UIDAI (Aadhaar)",
    ministry: "MeitY Identity Authority",
    endpoint: "/api/middleware/transfer?dept=uidai",
    defaultScopes: ["basic", "identity", "address", "documents"],
  },
  {
    id: "statedb",
    code: "MH-DB",
    name: "State DB (MahaOnline)",
    ministry: "State e-Governance Hub",
    endpoint: "/api/middleware/transfer?dept=statedb",
    defaultScopes: ["basic", "address", "identity", "education", "employment", "documents", "schemes"],
  },
];

export function extractScopedCitizenPayload(profile = {}, allowedScopes = []) {
  const scopeSet = new Set(allowedScopes);
  const shared = {};
  const blocked = [];

  const cp = profile?.citizenProfile || profile || {};
  const basic = cp.basic || profile?.personalDetails || {};
  const identity = cp.identity || profile?.identityDetails || {};
  const address = cp.address?.current || cp.address || profile?.contactDetails || {};
  const family = cp.family || profile?.familyDetails || {};
  const education = cp.education || profile?.educationDetails || {};
  const employment = cp.employment || {};
  const bank = cp.bank || profile?.bankDetails || {};
  const docs = cp.documents || profile?.documents || {};
  const schemes = cp.schemes || profile?.schemes || profile?.applications || [];
  shared.updatedAt = cp.savedAt || cp.updatedAt || profile?.updatedAt || new Date().toISOString();

  const maskTail = (val) => {
    const clean = String(val || "").replace(/\s+/g, "");
    if (!clean) return "Not Provided";
    return clean.length > 4 ? `XXXX XXXX ${clean.slice(-4)}` : "••••";
  };

  if (scopeSet.has("basic")) {
    shared.basic = {
      fullName: basic.fullName || `${basic.firstName || ""} ${basic.lastName || ""}`.trim() || "Citizen",
      dob: basic.dob || "—",
      gender: basic.gender || "—",
      email: basic.email || "",
      mobile: basic.mobile || "",
      preferredLanguage: basic.preferredLanguage || "English",
      nationality: basic.nationality || "Indian",
      domicile: basic.domicile || address.state || "",
    };
  } else blocked.push("basic");

  if (scopeSet.has("identity")) {
    shared.identity = {
      docType: identity.docType || "Aadhaar",
      maskedId: maskTail(identity.docNumber || identity.aadhaarNumber),
      eKycVerified: Boolean(identity.verified || identity.aadhaarVerified),
    };
  } else blocked.push("identity");

  if (scopeSet.has("address")) {
    shared.address = {
      line1: address.line1 || "",
      village: address.village || "",
      district: address.district || "—",
      state: address.state || "—",
      pincode: address.pincode || "—",
    };
  } else blocked.push("address");

  if (scopeSet.has("family")) {
    shared.family = {
      fatherName: family.father?.name || family.fatherName || "—",
      motherName: family.mother?.name || family.motherName || "—",
      guardianName: family.guardianName || "",
      annualIncome: family.annualIncome || "",
    };
  } else blocked.push("family");

  if (scopeSet.has("education")) {
    const firstEntry = education.entries?.[0] || {};
    const level = education.level || education.highestQualification || firstEntry.level || "—";
    shared.education = {
      level,
      highestQualification: level,
      institution: education.institution || firstEntry.institution || "—",
      passingYear: education.passingYear || firstEntry.passingYear || "—",
      occupation: employment.jobRole || education.occupation || "—",
    };
  } else blocked.push("education");

  if (scopeSet.has("employment")) {
    shared.employment = {
      status: employment.status || "—",
      jobRole: employment.jobRole || education.occupation || "—",
      occupation: employment.jobRole || education.occupation || "—",
      organization: employment.organization || "",
    };
  } else blocked.push("employment");

  if (scopeSet.has("bank")) {
    shared.bank = {
      bankName: bank.bankName || "—",
      ifsc: bank.ifsc || bank.ifscCode || "—",
      verified: Boolean(bank.verified),
      accountNumberMasked: bank.accountNumber ? `••••${String(bank.accountNumber).slice(-4)}` : "Masked",
    };
  } else blocked.push("bank");

  if (scopeSet.has("documents")) {
    shared.documents = Array.isArray(docs)
      ? docs.map((d) => ({
          id: d.id || d.name,
          label: d.docType || d.label || "Document",
          name: d.name || d.docName || "Document",
          url: d.url || "",
          verified: Boolean(d.verified),
          status: d.status || (d.verified ? "Verified" : "Uploaded"),
          uploadedAt: d.uploadedAt || "",
        }))
      : [];
  } else blocked.push("documents");

  if (scopeSet.has("schemes")) {
    shared.schemes = Array.isArray(schemes)
      ? schemes.map((s) => ({
          id: s.appId || s.id || s.schemeId || s.schemeName,
          schemeName: s.schemeName || s.name,
          department: s.department || "",
          category: s.category || "",
          status: s.status || "Pending",
          benefit: s.benefit || "",
          referenceId: s.appId || s.referenceId || "",
          updatedAt: s.timestamp || s.updatedAt || "",
        }))
      : [];
  } else blocked.push("schemes");

  blocked.push("rawAadhaar", "rawBankAccount", "biometric");
  return { shared, blocked: Array.from(new Set(blocked)) };
}

export async function listApiKeys() {
  try {
    const data = await apiFetch("/api/middleware/keys", {
      allowUnauthenticated: true,
    });
    if (Array.isArray(data?.keys)) {
      writeJsonLs(KEY_REGISTRY_LS, data.keys);
      return data.keys;
    }
  } catch {
    // offline fallback
  }
  return readJsonLs(KEY_REGISTRY_LS, []);
}

export async function createDepartmentApiKey({
  name,
  departmentId,
  departmentName,
  scopes = ["basic", "identity"],
  allowedDirections = ["push", "pull"],
  rateLimitPerMin = 120,
  ttlDays = 180,
  createdBy = "Admin",
}) {
  const dept =
    LINKED_DEPARTMENTS.find((d) => d.id === departmentId || d.name === departmentName) ||
    LINKED_DEPARTMENTS[0];
  const res = await apiFetch("/api/middleware/keys", {
    method: "POST",
    body: {
      name,
      departmentId: departmentId || dept.id,
      departmentName: departmentName || dept.name,
      scopes,
      allowedDirections,
      rateLimitPerMin,
      ttlDays,
      createdBy,
    },
  });
  const keys = await listApiKeys();
  writeJsonLs(KEY_REGISTRY_LS, keys);
  return { keyRecord: res.keyRecord, rawSecret: res.rawSecret };
}

export async function updateApiKeyStatus(keyId, nextStatus) {
  await apiFetch(`/api/middleware/keys/${encodeURIComponent(keyId)}/status`, {
    method: "PATCH",
    body: { status: nextStatus },
  });
  const keys = await listApiKeys();
  return keys.find((k) => k.id === keyId) || null;
}

export async function deleteApiKey(keyId) {
  await apiFetch(`/api/middleware/keys/${encodeURIComponent(keyId)}`, {
    method: "DELETE",
  });
}

export async function verifyDepartmentApiKey(
  rawKey,
  { requiredDirection = null, departmentId = null } = {},
) {
  if (!rawKey || typeof rawKey !== "string" || !rawKey.startsWith("prm_gw_")) {
    return { valid: false, reason: "Invalid API key format (expected prm_gw_...)" };
  }
  try {
    return await apiFetch("/api/middleware/keys/verify", {
      method: "POST",
      apiKey: rawKey.trim(),
      body: { requiredDirection, departmentId },
      allowUnauthenticated: true,
    });
  } catch {
    const providedHash = await sha256Hex(rawKey.trim());
    const keys = readJsonLs(KEY_REGISTRY_LS, []);
    const matched = keys.find((k) => timingSafeHexEqual(providedHash, k.keyHash));
    if (!matched) return { valid: false, reason: "API key not recognized" };
    return { valid: matched.status === "Active", keyRecord: matched };
  }
}

export async function resolveDepartmentBridge(deptQuery) {
  const query = String(deptQuery || "").toLowerCase();
  const dept =
    LINKED_DEPARTMENTS.find(
      (d) =>
        d.id.toLowerCase() === query ||
        d.name.toLowerCase() === query ||
        query.includes(d.id) ||
        d.name.toLowerCase().includes(query),
    ) || null;
  if (!dept) return null;

  const keys = await listApiKeys();
  const keyRecord =
    keys.find((k) => k.departmentId === dept.id && k.status === "Active") ||
    keys.find((k) => k.departmentId === dept.id) ||
    null;

  return { dept, keyRecord };
}

export async function executeMiddlewareTransfer({
  citizenUid,
  citizenName,
  citizenProfile,
  departmentId,
  requestedScopes,
  direction = "push",
  rawApiKey = null,
}) {
  const bridge = await resolveDepartmentBridge(departmentId);
  const deptId = bridge?.dept?.id || departmentId;
  const endpoint = direction === "pull" ? "/api/middleware/pull" : "/api/middleware/transfer";

  const res = await apiFetch(endpoint, {
    method: "POST",
    apiKey: rawApiKey || undefined,
    allowUnauthenticated: Boolean(rawApiKey),
    body: {
      citizenUid,
      citizenName,
      citizenProfile,
      departmentId: deptId,
      departmentName: bridge?.dept?.name || departmentId,
      requestedScopes,
      direction,
      rawApiKey,
    },
  });

  const record = res.transfer;
  const prevLogs = readJsonLs(TRANSFER_LOG_LS, []);
  writeJsonLs(TRANSFER_LOG_LS, [record, ...prevLogs].slice(0, 100));

  if (direction === "push") {
    const prevSiteB = readJsonLs(SITE_B_INBOX_LS, []);
    writeJsonLs(SITE_B_INBOX_LS, [record, ...prevSiteB].slice(0, 50));
    try {
      if (typeof BroadcastChannel !== "undefined") {
        const bc = new BroadcastChannel("praaman_site_b_inbox");
        bc.postMessage({ type: "transfer", record });
        bc.close();
      }
    } catch {}
  }

  return record;
}

export async function listMiddlewareTransfers() {
  if (auth?.currentUser) {
    try {
      const data = await apiFetch("/api/middleware/transfers");
      if (Array.isArray(data?.transfers)) {
        writeJsonLs(TRANSFER_LOG_LS, data.transfers);
        return data.transfers;
      }
    } catch {}
  }
  return readJsonLs(TRANSFER_LOG_LS, []);
}

export function listSiteBInbox() {
  return readJsonLs(SITE_B_INBOX_LS, []);
}

/* ---------------- SIH 26129 Interoperability Helpers ---------------- */

export async function listWorkflows() {
  const data = await apiFetch("/api/workflows");
  return data?.workflows || [];
}

export async function updateWorkflow(departmentId, payload) {
  return apiFetch(`/api/workflows/${encodeURIComponent(departmentId)}`, {
    method: "PUT",
    body: payload,
  });
}

export async function listExceptions() {
  const data = await apiFetch("/api/exceptions");
  return data?.exceptions || [];
}

export async function retryException(id) {
  return apiFetch(`/api/exceptions/${encodeURIComponent(id)}/retry`, {
    method: "POST",
    body: {},
  });
}

export async function resolveException(id) {
  return apiFetch(`/api/exceptions/${encodeURIComponent(id)}/resolve`, {
    method: "PATCH",
    body: {},
  });
}

export async function fetchMonitoringMetrics() {
  return apiFetch("/api/monitoring/metrics");
}

export async function validateMasterQuality(profile) {
  return apiFetch("/api/data-quality/validate", {
    method: "POST",
    body: profile,
  });
}

export async function exportLegacyCsv(uid) {
  const baseUrl = getBackendBaseUrl();
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : "";
  const res = await fetch(
    `${baseUrl}/api/connectors/legacy-export?uid=${encodeURIComponent(uid)}`,
    { headers: token ? { Authorization: `Bearer ${token}` } : {} },
  );
  if (!res.ok) throw new Error("Failed to export legacy CSV");
  return res.text();
}

export async function importLegacyRecords(rawText) {
  return apiFetch("/api/connectors/legacy-import", {
    method: "POST",
    body: { rawText },
  });
}
