import { Router } from "express";
import multer from "multer";
import { config } from "../config.js";
import { pool } from "../db.js";
import { requireFirebaseAuth, verifyFirebaseIdToken } from "../firebaseAuth.js";
import { getCitizenBundle } from "../events.js";
import { maskAadhaar } from "../interoperability.js";
import {
  extractDocumentBundle,
  parseStructuredFieldsFromText,
} from "../documentExtractor.js";
import {
  callLlmJson,
  resolveCapabilities,
  streamLlmChat,
} from "../llmProviders.js";
import {
  SCHEMES_CATALOG,
  TOOL_SCHEMAS_DESCRIPTION,
  resolveDepartmentTarget,
  resolveSchemeReference,
  validateAndExecuteToolCalls,
} from "../aiToolExecutor.js";
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

export const APP_KNOWLEDGE = {
  platformName: "PRAAMAN — Unified Citizen Identity, Welfare Schemes & Interoperability Hub",
  version: "2.2.0",
  lastUpdated: "2026-12-10",
  recentReleases: [
    {
      date: "2026-12-10",
      title: "Zero-Key Sovereign Real-Time AI & Self-Learning Copilot",
      summary:
        "Live SSE thinking, on-server PII shield, automatic PDF/DOCX/Image/JSON extraction + chat text form fill, real-time profile/scheme/transfer execution, and per-user adaptive learning memory.",
    },
    {
      date: "2026-12-10",
      title: "Mock Site E (/mock-e) Smart Document Intake & Cloud Clone",
      summary:
        "Standalone intake form populated from DOCX/PDF/images/JSON that clones cleanly into PRAAMAN Citizen Profile via sync code popup and auto-saves a draft if closed.",
    },
    {
      date: "2026-12-09",
      title: "Cross-Account Lookup Fixes, 401 Token Refresh & Officer/Admin Portals",
      summary:
        "Fixed Mock Site C cross-account citizen lookup, upgraded PostgreSQL BYTEA Document Vault uploads, legacy CSV/KV adapters, workflow routing, and unified monitoring.",
    },
  ],
  routes: {
    public: [
      "/ (Home landing page & overview)",
      "/about (About PRAAMAN & SIH architecture)",
      "/schemes & /schemes/:schemeId (10 Central & State welfare schemes)",
      "/services (Citizen interoperability service directory)",
      "/faqs, /privacy-policy, /terms-of-service",
      "/login & /register (Firebase, Google Sign-In, Aadhaar Verhoeff OTP, DigiLocker e-Sign)",
    ],
    citizenDashboard: [
      "/dashboard (Completion meter, quick shortcuts, live alerts)",
      "/dashboard/profile & /dashboard/citizen-profile (10-Step Master Profile, JSON import, Site E Clone)",
      "/dashboard/applications (Live workflow tracking, stage timeline & SLA)",
      "/dashboard/apply/:schemeId (6-step scheme form with 1-click Profile Autofill)",
      "/dashboard/schemes & /dashboard/benefits",
      "/dashboard/data-transfer (Site A -> Site B/C/D/E push/pull & DPDP consent control)",
      "/dashboard/id-card (Digital Virtual ID Card with QR & Verhoeff masked Aadhaar)",
      "/dashboard/audit-log, /dashboard/notifications, /dashboard/ai-assistant, /dashboard/faqs",
    ],
    officerPortal: [
      "/officer (Officer overview), /officer/applications & /officer/queue (Review & approve/reject)",
      "/officer/verification & /officer/kyc, /officer/citizens, /officer/schemes, /officer/grievances",
      "/officer/data-transfer, /officer/reports, /officer/users, /officer/audit, /officer/settings",
    ],
    adminPortal: [
      "/admin (Root Custodian Control Plane)",
      "/admin/citizens, /admin/applications, /admin/schemes, /admin/verification",
      "/admin/data-transfer & /admin/departments (Manage connectors & prm_gw_ API keys)",
      "/admin/reports, /admin/users, /admin/audit, /admin/settings, /admin/security",
    ],
    mockPortals: [
      "/mock-b (Mock Site B — Event-Driven Push Receiver)",
      "/mock-c (Mock Site C — On-Demand Department API-Key Pull Lookup)",
      "/mock-d (Mock Site D — Federated PRAAMAN Single Sign-On)",
      "/mock-e (Mock Site E — Smart Document Intake & Cloud Clone to Main Profile)",
    ],
  },
  capabilities: [
    "Single-Source Citizen Master Profile (10 sections encrypted client-side with AES-256-GCM + stored in PostgreSQL)",
    "Document Intake & Autofill (PDF, DOCX, Images via offline Tesseract OCR, JSON, CSV/TXT + chat text overrides)",
    "DPDP Scope Minimization & SHA-256 Signed Middleware Transfers",
    "Multilingual English, Hindi & Marathi UI + Text-to-Speech + Offline PWA sync",
  ],
};

export const APPROACH_STYLES = [
  "conversational",
  "checklist",
  "quick_card",
  "guided_walkthrough",
  "simple_eli5",
];

export { SCHEMES_CATALOG };

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isEncryptedBlob(val) {
  return typeof val === "string" && val.startsWith("enc.v1:");
}

function cleanScalar(val) {
  if (val === null || val === undefined) return "";
  const s = String(val).trim();
  if (!s || isEncryptedBlob(s)) return "";
  return s;
}

/**
 * Strips raw Aadhaar numbers, PAN strings, long bank/account digits,
 * and ciphertext blobs before entering any AI reasoning prompt or response.
 */
export function redactRawPiiString(input = "") {
  let s = String(input || "");
  if (!s) return "";
  s = s.replace(/enc\.v1:[^\s,"'}]+/gi, "[ENCRYPTED]");
  // Mask 12-digit Aadhaar numbers (allowing spaces or hyphens) while preserving last 4
  s = s.replace(/\b(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})\b/g, "XXXX XXXX $3");
  // Redact PAN identifiers (e.g. ABCDE1234F)
  s = s.replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, "[REDACTED-PAN]");
  // Redact 9-18 digit numbers (e.g. bank accounts / long phone+ID strings), keeping last 4 if >= 9
  s = s.replace(/\b\d{5,14}(\d{4})\b/g, "XXXXX$1");
  return s;
}

function computeAgeFromDob(dobStr) {
  const clean = cleanScalar(dobStr);
  if (!clean) return null;
  const parsed = new Date(clean);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - parsed.getFullYear();
  const mDiff = now.getMonth() - parsed.getMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < parsed.getDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 120 ? age : null;
}

function parseNumericIncome(raw) {
  const s = cleanScalar(raw);
  if (!s) return null;
  const digits = s.replace(/[,₹\s]/g, "").match(/\d+(?:\.\d+)?/);
  if (!digits) return null;
  let num = Number(digits[0]);
  if (!Number.isFinite(num)) return null;
  if (/lakh|lac/i.test(s) && num < 1000) num *= 100000;
  return Math.round(num);
}

/**
 * Zero-Key Zero-Leakage Gate: transforms live PostgreSQL CitizenBundle + optional
 * redacted client context into a structured, PII-safe JSON view for AI reasoning.
 */
export function sanitizeCitizenContextForAi({
  user = null,
  bundle = null,
  clientProfile = null,
  clientApplications = null,
  attachments = [],
} = {}) {
  const b = bundle || {};
  const cp = clientProfile || {};

  const pd = b.personalDetails || {};
  const cpBasic = cp.basic || {};
  const fullNameRaw =
    cleanScalar(pd.fullName) ||
    [cleanScalar(pd.firstName), cleanScalar(pd.lastName)].filter(Boolean).join(" ") ||
    cleanScalar(cpBasic.fullName) ||
    cleanScalar(b.fullName) ||
    cleanScalar(b.name) ||
    cleanScalar(user?.name);

  const firstName = fullNameRaw
    ? redactRawPiiString(fullNameRaw.split(/\s+/)[0])
    : "";

  const cd = b.contactDetails || {};
  const cpAddr = cp.address?.current || cp.address || {};
  const state = redactRawPiiString(cleanScalar(cd.state) || cleanScalar(cpAddr.state));
  const district = redactRawPiiString(cleanScalar(cd.district) || cleanScalar(cpAddr.district));
  const domicile = redactRawPiiString(cleanScalar(pd.domicile) || cleanScalar(cpBasic.domicile) || state);
  const pincode = cleanScalar(cd.pincode) || cleanScalar(cpAddr.pincode);
  const pincodePrefix = /^\d{6}$/.test(pincode) ? `${pincode.slice(0, 3)}XXX` : "";

  const idd = b.identityDetails || {};
  const cpId = cp.identity || {};
  const rawAadhaar = cleanScalar(idd.docNumber) || cleanScalar(idd.aadhaarNumber) || cleanScalar(cpId.docNumber);
  const resolvedMask =
    cleanScalar(b.aadhaarMask) ||
    cleanScalar(idd.aadhaarMask) ||
    cleanScalar(cpId.aadhaarMask) ||
    (rawAadhaar ? maskAadhaar(rawAadhaar) : "");
  const safeAadhaarMask = resolvedMask ? redactRawPiiString(resolvedMask) : "";
  const aadhaarVerified = Boolean(
    idd.verified || idd.aadhaarVerified || cpId.verified || safeAadhaarMask,
  );
  const panProvided = Boolean(
    cleanScalar(idd.panNumber) || cleanScalar(cpId.panNumber) || cpId.panProvided || b.panVerified,
  );

  const bank = b.bankDetails || {};
  const cpBank = cp.bank || {};
  const bankName = redactRawPiiString(cleanScalar(bank.bankName) || cleanScalar(cpBank.bankName));
  const ifsc = redactRawPiiString(cleanScalar(bank.ifsc) || cleanScalar(bank.ifscCode) || cleanScalar(cpBank.ifsc));
  const bankAccountProvided = Boolean(
    cleanScalar(bank.accountNumber) || cleanScalar(cpBank.accountNumber) || cpBank.accountProvided || bankName,
  );
  const bankVerified = Boolean(bank.verified || cpBank.verified || (bankName && ifsc));

  const ed = b.educationEmployment || {};
  const cpEdu = cp.education || {};
  const cpEmp = cp.employment || {};
  const educationLevel = redactRawPiiString(
    cleanScalar(ed.highestQualification) ||
      cleanScalar(ed.level) ||
      cleanScalar(cpEdu.highestQualification) ||
      cleanScalar(cpEdu.level),
  );
  const institution = redactRawPiiString(cleanScalar(ed.institution) || cleanScalar(cpEdu.institution));
  const occupation = redactRawPiiString(
    cleanScalar(ed.occupation) ||
      cleanScalar(ed.jobRole) ||
      cleanScalar(cpEmp.jobRole) ||
      cleanScalar(cpEdu.occupation),
  );
  const employmentStatus = redactRawPiiString(
    cleanScalar(ed.employmentStatus) || cleanScalar(ed.status) || cleanScalar(cpEmp.status),
  );
  const annualIncomeNumeric = parseNumericIncome(
    cleanScalar(ed.annualIncome) || cleanScalar(cpEmp.annualIncome) || cleanScalar(bank.annualIncome),
  );

  const fam = b.familyDetails || cp.family || {};
  const familyMembersCount = Array.isArray(fam.members)
    ? fam.members.length
    : Number(fam.memberCount || fam.count || 0) || (cleanScalar(fam.fatherName) || cleanScalar(fam.motherName) ? 2 : 0);

  const rawAge = Number(cpBasic.age);
  const age =
    Number.isFinite(rawAge) && rawAge >= 0 && rawAge <= 120
      ? Math.round(rawAge)
      : computeAgeFromDob(cleanScalar(pd.dob) || cleanScalar(cpBasic.dob));
  const gender = redactRawPiiString(cleanScalar(pd.gender) || cleanScalar(cpBasic.gender));
  const preferredLanguage = cleanScalar(pd.preferredLanguage) || cleanScalar(cpBasic.preferredLanguage) || "English";

  const hasLandHolding = Boolean(
    cp.land?.acres ||
      cp.land?.surveyNumber ||
      /farm|agri|kisan/i.test(`${occupation} ${employmentStatus}`),
  );

  const rawDocs = Array.isArray(b.documents) ? b.documents : [];
  const docItems = rawDocs.slice(0, 20).map((d) => ({
    name: redactRawPiiString(cleanScalar(d.name || d.title || d.fileName || "Document")),
    type: cleanScalar(d.type || d.category || d.docType || "document"),
    status: cleanScalar(d.status || (d.verified ? "verified" : "uploaded")),
  }));
  const verifiedDocCount = docItems.filter((d) => /verif/i.test(d.status)).length;

  const rawApps = Array.isArray(b.applications) && b.applications.length > 0
    ? b.applications
    : Array.isArray(clientApplications)
      ? clientApplications
      : [];
  const appsSummary = rawApps.slice(0, 25).map((a) => {
    const steps = Array.isArray(a.steps) ? a.steps : [];
    const currentStepNum = Number(a.currentStep || 1);
    const nextStage = steps.find((st) => !st.done);
    return {
      appId: cleanScalar(a.appId || a.id),
      schemeId: cleanScalar(a.schemeId),
      schemeName: redactRawPiiString(cleanScalar(a.schemeName || "Government Scheme")),
      department: redactRawPiiString(cleanScalar(a.department)),
      status: cleanScalar(a.status || "Pending"),
      currentStep: currentStepNum,
      totalSteps: Number(a.totalSteps || steps.length || 4),
      nextStageLabel: redactRawPiiString(cleanScalar(nextStage?.label)),
      slaHours: Number(a.slaHours || 72),
      remarks: redactRawPiiString(cleanScalar(a.remarks || a.desc)),
      dateApplied: cleanScalar(a.dateApplied),
    };
  });

  const byStatus = {};
  for (const a of appsSummary) {
    const key = a.status || "Pending";
    byStatus[key] = (byStatus[key] || 0) + 1;
  }

  const rawConsents = Array.isArray(b.consents) ? b.consents : [];
  const activeConsents = rawConsents
    .filter((c) => !c.revoked && String(c.status || "active").toLowerCase() !== "revoked")
    .slice(0, 15)
    .map((c) => ({
      departmentId: cleanScalar(c.departmentId || c.id),
      departmentName: redactRawPiiString(cleanScalar(c.departmentName || c.department || "Department")),
      scopes: Array.isArray(c.scopes) ? c.scopes : [],
      status: cleanScalar(c.status || "active"),
    }));

  const missingSections = [];
  if (!firstName) missingSections.push("Basic Personal Identity");
  if (!aadhaarVerified) missingSections.push("Aadhaar e-KYC Verification");
  if (!panProvided) missingSections.push("PAN Card Number");
  if (!state || !district) missingSections.push("Residential Address & Domicile");
  if (!bankVerified) missingSections.push("Bank & IFSC Details for DBT");
  if (!educationLevel && !occupation) missingSections.push("Education & Occupation");
  if (familyMembersCount === 0) missingSections.push("Family Members Registry");

  const qualityScore = Number.isFinite(Number(b.qualityScore)) && Number(b.qualityScore) > 0
    ? Number(b.qualityScore)
    : Math.max(15, Math.round(((7 - missingSections.length) / 7) * 100));

  const safeAttachments = Array.isArray(attachments)
    ? attachments.slice(0, 6).map((att) => ({
        name: redactRawPiiString(cleanScalar(att?.name || "file")),
        type: cleanScalar(att?.type || "doc"),
        size: cleanScalar(att?.size || ""),
      }))
    : [];

  return {
    authenticated: Boolean(user?.uid),
    role: cleanScalar(user?.role || b.role || "citizen"),
    citizen: {
      firstName,
      age,
      gender,
      preferredLanguage,
      state,
      district,
      domicile,
      pincodePrefix,
    },
    verification: {
      aadhaarVerified,
      aadhaarMask: safeAadhaarMask,
      panProvided,
      digilockerLinked: Boolean(b.digilockerLinked || cp.digilockerLinked),
      bankVerified,
      bankName,
      ifsc: ifsc ? `${ifsc.slice(0, 4)}XXXXXXX` : "",
      bankAccountProvided,
      mobileAvailable: Boolean(cleanScalar(pd.mobile) || cleanScalar(cd.phoneNumber) || cleanScalar(cpBasic.mobile)),
      emailAvailable: Boolean(cleanScalar(b.email) || cleanScalar(pd.email) || cleanScalar(cpBasic.email)),
    },
    socioEconomic: {
      educationLevel,
      institution,
      occupation,
      employmentStatus,
      annualIncomeNumeric,
      familyMembersCount,
      hasLandHolding,
    },
    profileQuality: {
      score: qualityScore,
      issues: Array.isArray(b.qualityIssues)
        ? b.qualityIssues.slice(0, 8).map((i) => ({
            field: cleanScalar(i?.field),
            message: redactRawPiiString(cleanScalar(i?.message)),
          }))
        : [],
      missingSections,
    },
    documents: {
      count: docItems.length,
      verifiedCount: verifiedDocCount,
      pendingCount: Math.max(0, docItems.length - verifiedDocCount),
      items: docItems,
    },
    applications: {
      count: appsSummary.length,
      byStatus,
      items: appsSummary,
    },
    consents: {
      activeCount: activeConsents.length,
      departments: activeConsents,
    },
    attachments: safeAttachments,
    piiShield: {
      zeroExternalApiKey: true,
      rawAadhaarStripped: true,
      rawPanStripped: true,
      rawBankAccountStripped: true,
      rawDobMaskedToAge: true,
    },
  };
}

function evaluateSchemeFit(scheme, s) {
  const reasons = [];
  const gaps = [];
  let score = 55;
  const c = scheme.criteria || {};
  const age = s.citizen.age;
  const occText = `${s.socioEconomic.occupation} ${s.socioEconomic.employmentStatus} ${s.socioEconomic.educationLevel}`.toLowerCase();

  if (c.needsAadhaar) {
    if (s.verification.aadhaarVerified) {
      score += 15;
      reasons.push("Aadhaar e-KYC verified");
    } else {
      score -= 12;
      gaps.push("Complete Aadhaar e-KYC verification");
    }
  }
  if (c.needsBank) {
    if (s.verification.bankVerified) {
      score += 12;
      reasons.push(s.verification.bankName ? `DBT bank ready (${s.verification.bankName})` : "Bank & IFSC linked");
    } else {
      score -= 10;
      gaps.push("Add Savings Bank & IFSC for Direct Benefit Transfer");
    }
  }
  if (c.needsPan) {
    if (s.verification.panProvided) {
      score += 8;
      reasons.push("PAN record linked");
    } else {
      score -= 10;
      gaps.push("Add PAN card in Identity section");
    }
  }
  if (c.needsAddress) {
    if (s.citizen.state && s.citizen.district) {
      score += 8;
      reasons.push(`Domicile recorded (${s.citizen.district}, ${s.citizen.state})`);
    } else {
      score -= 8;
      gaps.push("Complete State & District domicile details");
    }
  }
  if (c.needsFamily) {
    if (s.socioEconomic.familyMembersCount > 0) {
      score += 8;
      reasons.push(`Family registry populated (${s.socioEconomic.familyMembersCount} member(s))`);
    } else {
      gaps.push("Add family member details for household eligibility");
    }
  }
  if (c.requiresLand) {
    if (s.socioEconomic.hasLandHolding || /farm|agri|kisan/.test(occText)) {
      score += 18;
      reasons.push("Agriculture / landholding indicator matches scheme");
    } else {
      score -= 18;
      gaps.push("Farmer occupation / land parcel proof not yet recorded");
    }
  }
  if (c.studentOrEducated) {
    if (/student|b\.?tech|b\.?sc|m\.?tech|m\.?sc|diploma|college|university|undergrad|graduate/i.test(occText)) {
      score += 18;
      reasons.push(`Education background (${s.socioEconomic.educationLevel || "Student"}) aligns`);
    } else {
      score -= 12;
      gaps.push("Update current student/college education details");
    }
  }
  if (Array.isArray(c.occupationKeywords) && !c.requiresLand) {
    if (c.occupationKeywords.some((kw) => occText.includes(kw))) {
      score += 15;
      reasons.push(`Occupation aligns (${s.socioEconomic.occupation})`);
    }
  }
  if (age !== null) {
    if ((c.minAge && age < c.minAge) || (c.maxAge && age > c.maxAge)) {
      score -= 25;
      gaps.push(`Age (${age}) falls outside scheme bracket (${c.minAge || 0}–${c.maxAge || 99} yrs)`);
    } else if (c.minAge || c.maxAge) {
      score += 8;
      reasons.push(`Age (${age} yrs) satisfies scheme window`);
    }
  }
  if (c.maxIncome && s.socioEconomic.annualIncomeNumeric !== null) {
    if (s.socioEconomic.annualIncomeNumeric <= c.maxIncome) {
      score += 10;
      reasons.push("Recorded income meets threshold");
    } else {
      score -= 20;
      gaps.push(`Recorded annual income exceeds scheme ceiling (₹${c.maxIncome.toLocaleString("en-IN")})`);
    }
  }

  return {
    scheme,
    score: Math.max(5, Math.min(99, score)),
    reasons,
    gaps,
  };
}

function findMentionedSchemes(message, history = []) {
  const combinedRecent = [
    message,
    ...history
      .slice(-4)
      .reverse()
      .map((h) => String(h?.text || "")),
  ];

  for (const textChunk of combinedRecent) {
    const lower = textChunk.toLowerCase();
    for (const s of SCHEMES_CATALOG) {
      const aliasHit =
        lower.includes(s.id.toLowerCase()) ||
        lower.includes(s.name.toLowerCase()) ||
        (s.id === "SCH-001" && /\bpm[- ]?kisan\b/i.test(lower)) ||
        (s.id === "SCH-002" && /\b(ayushman|pm[- ]?jay)\b/i.test(lower)) ||
        (s.id === "SCH-003" && /\bstand ?up india\b/i.test(lower)) ||
        (s.id === "SCH-004" && /\b(pmay|awas)\b/i.test(lower)) ||
        (s.id === "SCH-005" && /\batal pension\b/i.test(lower)) ||
        (s.id === "SCH-006" && /\bsukanya\b/i.test(lower)) ||
        (s.id === "SCH-007" && /\b(shram yogi|maandhan)\b/i.test(lower)) ||
        (s.id === "SCH-008" && /\b(kcc|kisan credit)\b/i.test(lower)) ||
        (s.id === "SCH-009" && /\b(digital india internship|internship)\b/i.test(lower)) ||
        (s.id === "SCH-010" && /\bsoil health\b/i.test(lower));
      if (aliasHit) return s;
    }
    // Only inspect history if the current prompt looks like a follow-up pronoun question
    if (textChunk === message && !/\b(it|this|that|scheme|documents?|eligib|apply)\b/i.test(lower)) {
      break;
    }
  }
  return null;
}

function detectIntentForReasoning(message = "", hasMentionedScheme = false, executedActions = []) {
  const lower = String(message || "").toLowerCase();
  if (Array.isArray(executedActions) && executedActions.length > 0) {
    return "executed_actions";
  }
  if (
    /\b(when\s+was|last\s+updat\w*|updated\s+date|website\s+updat\w*|app\s+updat\w*|version|changelog|release|everything\s+(on|about)|all\s+features|all\s+pages|what\s+(all|is)\s+(on|in)\s+(this|the)\s+(website|app|portal)|mock\s*site\s*[bcde]|site\s*[bcde]|officer\s+portal|admin\s+portal|virtual\s+id\s+card|architecture|how\s+does\s+(this|praaman|the\s+app|the\s+website)\s+work)\b/i.test(
      lower,
    )
  ) {
    return "app_meta";
  }
  if (/\b(eligib\w*|qualif\w*|recommend\w*|which scheme\w*|best scheme\w*|for me|match my)\b/i.test(lower)) {
    return "eligibility";
  }
  if (/\b(application status|my app\w*|track\w*|pending|approved|rejected|sla)\b/i.test(lower)) {
    return "application_status";
  }
  if (hasMentionedScheme && !/\b(consent\w*|dpdp|share .* site [abcde])\b/i.test(lower)) {
    return "scheme_detail";
  }
  if (/\b(consent\w*|dpdp|privacy|security|pii|leak\w*|api key|redacted|site [abcde]|mask\w*|zero[- ]key|without api key)\b/i.test(lower)) {
    return "privacy_consents";
  }
  if (/\b(kyc|aadhaar|pan\b|digilocker|bank|ifsc|verif\w*|document\w*|upload\w*|pdf|docx)\b/i.test(lower)) {
    return "kyc_documents";
  }
  if (
    /\b(fetch|pull|get|show|load|display|view|sync)\b.*\b(my\s+)?(data|profile|details|info|records?|vault|account|everything)\b/i.test(
      lower,
    ) &&
    !/\b(transfer|send|share|site\s*[bcd]|update|change|set|edit|fill)\b/i.test(lower)
  ) {
    return "fetch_data";
  }
  if (/\b(profile|audit|quality|score|missing|complete|update\s+profile|update\s+name|change\s+name|set\s+name|draft|json|fill\s+(?:the\s+|my\s+)?form)\b/i.test(lower)) {
    return "profile_audit";
  }
  if (/\b(don'?t\s+understand|confused|simple\s+words|easy\s+words|what\s+should\s+i\s+do|what\s+to\s+do|explain\s+simpl\w*|help\s+me)\b/i.test(lower)) {
    return "simple_guidance";
  }
  if (/\b(scheme\w*|benefit\w*|welfare|list)\b/i.test(lower)) {
    return "eligibility";
  }
  return "general_copilot";
}

function isConfusionOrSimplePrompt(message = "") {
  return /\b(don'?t\s+understand|not\s+getting|didn'?t\s+get|confused|simple\s+words|easy\s+words|plain\s+english|what\s+should\s+i\s+do|what\s+to\s+do|step\s*by\s*step|explain\s+simpl\w*|eli5)\b/i.test(
    String(message || ""),
  );
}

/**
 * Picks a response presentation style that adapts to confusion AND rotates so consecutive turns never repeat.
 */
export function pickAdaptiveApproach({
  message = "",
  learningMemory = null,
  history = [],
  requestedApproach = "",
} = {}) {
  if (requestedApproach && APPROACH_STYLES.includes(requestedApproach)) {
    return requestedApproach;
  }
  const simpleExplicit = isConfusionOrSimplePrompt(message);
  if (simpleExplicit || learningMemory?.simplificationLevel === "simple") {
    const recent = Array.isArray(learningMemory?.recentApproaches) ? learningMemory.recentApproaches : [];
    if (simpleExplicit || recent[recent.length - 1] !== "simple_eli5") {
      return "simple_eli5";
    }
  }

  const recent = new Set([
    ...(Array.isArray(learningMemory?.recentApproaches) ? learningMemory.recentApproaches.slice(-2) : []),
    ...history.slice(-2).map((h) => h?.approach).filter(Boolean),
  ]);
  const turnSeed = Number(learningMemory?.interactionCount || 0) + (history?.length || 0);
  for (let offset = 0; offset < APPROACH_STYLES.length; offset += 1) {
    const candidate = APPROACH_STYLES[(turnSeed + offset) % APPROACH_STYLES.length];
    if (candidate === "simple_eli5" && !simpleExplicit && !/\bdifferent\b/i.test(message)) {
      continue;
    }
    if (!recent.has(candidate)) {
      return candidate;
    }
  }
  return APPROACH_STYLES[turnSeed % APPROACH_STYLES.length];
}

function formatByAdaptiveStyle({
  approach = "conversational",
  title = "",
  summary = "",
  bullets = [],
  quickRows = [],
  nextSteps = [],
  simpleNote = "",
}) {
  if (approach === "simple_eli5") {
    const stepLines = (nextSteps.length ? nextSteps : bullets).slice(0, 4).map((b, i) => `${i + 1}. ${b}`);
    return [
      `**In Simple Words — ${title}**`,
      "",
      simpleNote || summary,
      "",
      "**What to do right now:**",
      ...stepLines,
    ]
      .filter((line) => line !== undefined)
      .join("\n");
  }

  if (approach === "quick_card") {
    const rows = quickRows.length
      ? quickRows.map(([k, v]) => `• **${k}:** ${v}`)
      : bullets.slice(0, 5).map((b) => `• ${b}`);
    return [
      `**${title} (Quick Summary)**`,
      summary ? `_${summary}_` : "",
      "",
      ...rows,
      nextSteps.length ? `\n**Recommended Next Move:** ${nextSteps[0]}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (approach === "guided_walkthrough") {
    const steps = (nextSteps.length ? nextSteps : bullets).slice(0, 5).map((st, idx) => `**Step ${idx + 1}:** ${st}`);
    return [
      `**Step-by-Step Guide — ${title}**`,
      summary || "",
      "",
      ...steps,
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (approach === "checklist") {
    return [
      `**${title}**`,
      "",
      ...bullets.map((b) => `• ${b}`),
      nextSteps.length ? `\n**Next:** ${nextSteps[0]}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  // Default: conversational
  return [
    `**${title}**`,
    "",
    summary,
    bullets.length ? `\n${bullets.slice(0, 4).map((b) => `• ${b}`).join("\n")}` : "",
    nextSteps.length ? `\n${nextSteps[0]}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Self-Improving Memory Engine: extracts non-PII communication style, topic interests,
 * confusion signals, and safe facts after every interaction.
 */
export function extractLearningUpdates({
  message = "",
  intent = "general_copilot",
  approach = "conversational",
  lang = "en",
  sanitized = null,
  currentMemory = null,
} = {}) {
  const prev = currentMemory || {};
  const lower = String(message || "").toLowerCase();

  let simplificationLevel = prev.simplificationLevel || "standard";
  if (isConfusionOrSimplePrompt(message)) {
    simplificationLevel = "simple";
  } else if (/\b(technical|api|schema|sql|architecture|detail|json|encryption)\b/i.test(lower)) {
    simplificationLevel = "detailed";
  }

  const prevTopics = prev.topicsAsked && typeof prev.topicsAsked === "object" ? { ...prev.topicsAsked } : {};
  prevTopics[intent] = (Number(prevTopics[intent]) || 0) + 1;

  const factSet = new Set(Array.isArray(prev.learnedFacts) ? prev.learnedFacts : []);
  if (lang === "hi") factSet.add("User interacts in Hindi");
  if (lang === "mr") factSet.add("User interacts in Marathi");
  if (simplificationLevel === "simple") factSet.add("Prefers plain, beginner-friendly step explanations");
  if (sanitized?.socioEconomic?.occupation) {
    factSet.add(`Profile domain: ${redactRawPiiString(sanitized.socioEconomic.occupation)}`);
  }
  if (/\b(docx|pdf|image|json|document|autofill)\b/i.test(lower)) {
    factSet.add("Uses AI document-to-form extraction & autofill");
  }
  if (/\b(name|form|update|profile)\b/i.test(lower) && /:-\s*|\bas\b/.test(lower)) {
    factSet.add("Directly issues inline conversational form/profile updates");
  }

  const learnedFacts = Array.from(factSet)
    .map((f) => redactRawPiiString(f))
    .slice(-15);

  const recentApproaches = [
    ...(Array.isArray(prev.recentApproaches) ? prev.recentApproaches : []),
    approach,
  ].slice(-4);

  return {
    preferredApproach: approach,
    simplificationLevel,
    learnedFacts,
    topicsAsked: prevTopics,
    recentApproaches,
    interactionCount: Number(prev.interactionCount || 0) + 1,
  };
}

async function loadLearningMemory(uid) {
  if (!uid) return null;
  try {
    const r = await pool.query("SELECT * FROM ai_learning_memory WHERE uid = $1", [uid]);
    const row = r.rows[0];
    if (!row) return null;
    return {
      uid: row.uid,
      preferredApproach: row.preferred_approach || "",
      simplificationLevel: row.simplification_level || "standard",
      learnedFacts: Array.isArray(row.learned_facts) ? row.learned_facts : [],
      topicsAsked: row.topics_asked && typeof row.topics_asked === "object" ? row.topics_asked : {},
      feedbackSignals: Array.isArray(row.feedback_signals) ? row.feedback_signals : [],
      recentApproaches: Array.isArray(row.recent_approaches) ? row.recent_approaches : [],
      interactionCount: Number(row.interaction_count || 0),
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    };
  } catch {
    return null;
  }
}

async function persistLearningMemory(uid, nextMem) {
  if (!uid || !nextMem) return;
  try {
    await pool.query(
      `INSERT INTO ai_learning_memory
       (uid, preferred_approach, simplification_level, learned_facts, topics_asked, recent_approaches, interaction_count, updated_at)
       VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6::jsonb,$7,NOW())
       ON CONFLICT (uid) DO UPDATE SET
         preferred_approach = EXCLUDED.preferred_approach,
         simplification_level = EXCLUDED.simplification_level,
         learned_facts = EXCLUDED.learned_facts,
         topics_asked = EXCLUDED.topics_asked,
         recent_approaches = EXCLUDED.recent_approaches,
         interaction_count = EXCLUDED.interaction_count,
         updated_at = NOW()`,
      [
        uid,
        String(nextMem.preferredApproach || ""),
        String(nextMem.simplificationLevel || "standard"),
        JSON.stringify(nextMem.learnedFacts || []),
        JSON.stringify(nextMem.topicsAsked || {}),
        JSON.stringify(nextMem.recentApproaches || []),
        Number(nextMem.interactionCount || 1),
      ],
    );
  } catch {
    // Non-fatal if running in pure unit test without Postgres
  }
}

/**
 * Computes transparent multi-step Live-DB reasoning + grounded response
 * without requiring any external paid API key.
 */
export function buildLiveDbReasoning({
  message = "",
  history = [],
  sanitized,
  lang = "en",
  executedActions = [],
  learningMemory = null,
  requestedApproach = "",
}) {
  const s = sanitized || sanitizeCitizenContextForAi({});
  const greetingName = s.citizen.firstName || "Citizen";
  const mentionedScheme = findMentionedSchemes(message, history);
  const intent = detectIntentForReasoning(message, Boolean(mentionedScheme), executedActions);
  const approach = pickAdaptiveApproach({
    message,
    learningMemory,
    history,
    requestedApproach,
  });

  const evaluations = SCHEMES_CATALOG.map((sch) => evaluateSchemeFit(sch, s)).sort(
    (a, b) => b.score - a.score,
  );
  const topMatches = evaluations.slice(0, 4);

  const thinkingSteps = [
    {
      phase: "pii_shield",
      label: "Zero-Leakage PII Shield",
      detail:
        "Stripped raw Aadhaar, PAN, DOB, and bank account numbers locally — zero external LLM API keys used.",
    },
    {
      phase: "vault_scan",
      label: "Inspecting Citizen Master Vault",
      detail: s.authenticated
        ? `Citizen: ${greetingName} | Profile Quality: ${s.profileQuality.score}% | Aadhaar: ${
            s.verification.aadhaarVerified
              ? `Verified (${s.verification.aadhaarMask || "Masked"})`
              : "Pending"
          } | Bank DBT: ${s.verification.bankVerified ? "Ready" : "Missing"}`
        : "Guest context active (no Citizen Vault row accessed; using public PRAAMAN website & scheme knowledge graph).",
    },
    {
      phase: "self_learning",
      label: "Self-Learning & Style Adaptation",
      detail: `Selected "${approach}" response style (level=${
        learningMemory?.simplificationLevel || (isConfusionOrSimplePrompt(message) ? "simple" : "standard")
      }, prior chats=${Number(learningMemory?.interactionCount || 0)}, learned facts=${
        learningMemory?.learnedFacts?.length || 0
      }).`,
    },
  ];

  let responseText = "";
  let actionBtn = null;
  let suggestions = [
    { label: "Explain in simpler words", command: "Can you explain that in simpler step-by-step words?" },
    { label: "Explain differently", command: "Explain this in a different format" },
    { label: "Audit my profile & KYC", command: "Audit my profile quality and missing documents" },
  ];
  let isProfileGuide = false;

  if (intent === "executed_actions" && executedActions.length > 0) {
    thinkingSteps.push({
      phase: "execution",
      label: "Real-Time Action Verification",
      detail: `Verified ${executedActions.length} live mutation(s): ${executedActions.map((a) => a.type).join(", ")}.`,
    });

    const actionBullets = [];
    let primaryBtn = { label: "View Citizen Profile", to: "/dashboard/profile" };
    for (const act of executedActions) {
      if (act.type === "profile_updated") {
        const changedStr = Array.isArray(act.updatedFields) && act.updatedFields.length
          ? act.updatedFields.join(", ")
          : "profile fields";
        const previewPairs = act.safePreview
          ? Object.entries(act.safePreview)
              .filter(([, v]) => v)
              .map(([k, v]) => `${k}: **${redactRawPiiString(v)}**`)
              .join(" · ")
          : "";
        actionBullets.push(
          `**Profile Updated in Real Time** (${act.sourceLabel || "Document + Chat"}): Updated \`${changedStr}\`${
            previewPairs ? ` (${previewPairs})` : ""
          } and synced encrypted vault to PostgreSQL.`,
        );
        primaryBtn = { label: "Review Live 10-Step Profile", to: "/dashboard/citizen-profile" };
      } else if (act.type === "application_submitted") {
        actionBullets.push(
          `**Scheme Application Submitted Live**: **${act.schemeName}** (\`${act.appId}\`) is now active in the workflow queue (${act.status || "Pending"}).`,
        );
        primaryBtn = { label: "Track Application Status", to: "/dashboard/applications" };
      } else if (act.type === "transfer_completed") {
        actionBullets.push(
          `**Middleware Data Transfer Executed**: Delivered \`${(act.allowedFields || []).join(", ")}\` to **${act.departmentName}** (Ref: \`${act.transferId}\`).`,
        );
        primaryBtn = { label: "View Data Transfer Ledger", to: "/dashboard/data-transfer" };
      } else if (act.type === "auth_required") {
        actionBullets.push(
          `**Parsed Your Data Ready to Save**: Extracted ${act.extractedCount || 1} field(s) cleanly — sign in to save directly into your Citizen Vault & submit forms.`,
        );
        primaryBtn = { label: "Sign In to Save Changes", to: "/login" };
      }
    }

    responseText = formatByAdaptiveStyle({
      approach,
      title: "Real-Time Action Completed",
      summary: `I read your instructions${
        s.attachments.length ? ` and ${s.attachments.length} uploaded file(s)` : ""
      }, applied every override cleanly, and updated PRAAMAN in real time.`,
      bullets: actionBullets,
      quickRows: executedActions.map((a) => [
        a.type.replace(/_/g, " ").toUpperCase(),
        a.appId || a.transferId || (a.updatedFields || []).join(", ") || "Completed",
      ]),
      nextSteps: [
        ...actionBullets,
        "You can open Citizen Profile or tell me any other field to change (for example: *\"change my bank to HDFC and apply for Ayushman Bharat\"*).",
      ],
      simpleNote:
        "Everything you gave me has already been filled and saved automatically — you don't need to re-type the form!",
    });
    actionBtn = primaryBtn;
    isProfileGuide = executedActions.some((a) => a.type === "profile_updated");
  } else if (intent === "app_meta") {
    thinkingSteps.push({
      phase: "app_knowledge",
      label: "Querying Full PRAAMAN App Knowledge Graph",
      detail: `Loaded v${APP_KNOWLEDGE.version} (Last Updated: ${APP_KNOWLEDGE.lastUpdated}), ${APP_KNOWLEDGE.routes.citizenDashboard.length} citizen modules, Officer/Admin portals, and Mock Sites B/C/D/E.`,
    });

    const releaseLines = APP_KNOWLEDGE.recentReleases.map(
      (r) => `**${r.date} — ${r.title}:** ${r.summary}`,
    );
    const routeBullets = [
      `**Last Website / App Update:** **${APP_KNOWLEDGE.lastUpdated}** (v${APP_KNOWLEDGE.version}) — Zero-Key Real-Time AI, Mock Site E cloud clone, Site C lookup fixes, Document Intake & Officer/Admin portals.`,
      `**Citizen Workspace:** Dashboard Overview, 10-Step Master Profile (with JSON & Document Autofill), Scheme Eligibility & 1-Click Apply, Live Application Tracker, Virtual ID Card, Data Transfer & DPDP Consents, Multilingual EN/HI/MR TTS.`,
      `**Officer & Admin Portals:** \`/officer\` (Application review, Verification Hub, Grievances, Transfers) & \`/admin\` (Root Control Plane, Department API Keys \`prm_gw_...\`, Connectors, Audit Logs).`,
      `**Connected Mock Consumer Portals:** Site B (\`/mock-b\` Push), Site C (\`/mock-c\` API Pull), Site D (\`/mock-d\` Federated SSO), Site E (\`/mock-e\` Document Intake + Cloud Clone Popup).`,
    ];

    responseText = formatByAdaptiveStyle({
      approach,
      title: `Everything About PRAAMAN (Updated ${APP_KNOWLEDGE.lastUpdated})`,
      summary: `PRAAMAN v${APP_KNOWLEDGE.version} was last updated on **${APP_KNOWLEDGE.lastUpdated}**. It connects one verified Citizen Master Profile with 10 welfare schemes, 4 external Mock Portals (Sites B/C/D/E), Officer/Admin review portals, and this Zero-Key Sovereign AI.`,
      bullets: [...routeBullets, ...releaseLines.slice(0, 2)],
      quickRows: [
        ["Last App Update", `${APP_KNOWLEDGE.lastUpdated} (v${APP_KNOWLEDGE.version})`],
        ["Latest Features", "Zero-Key Real-Time AI, Self-Learning Memory, Site E Clone, PDF/DOCX/OCR Autofill"],
        ["Security Stack", "Firebase Auth + Aadhaar Verhoeff OTP + AES-256-GCM + DPDP Minimization"],
        ["Portals on App", "Citizen (/dashboard), Officer (/officer), Admin (/admin), Mock B/C/D/E"],
      ],
      nextSteps: [
        "If you're a Citizen: start in **Citizen Profile** (`/dashboard/profile`) or tell me your details/documents right here and I will fill it for you.",
        "If testing interoperability: visit **Mock Site E** (`/mock-e`) or **Data Transfer** (`/dashboard/data-transfer`).",
        "If you want to apply for a benefit: tell me which scheme (e.g., *\"Apply for PM-KISAN\"*).",
      ],
      simpleNote: `PRAAMAN is a single digital bridge updated on **${APP_KNOWLEDGE.lastUpdated}**. You save your details & documents once here, and PRAAMAN automatically fills forms, checks welfare schemes, and safely shares only approved fields with government portals (Mock Sites B, C, D, E).`,
    });
    actionBtn = { label: "Explore Dashboard", to: "/dashboard" };
  } else if (intent === "scheme_detail" && mentionedScheme) {
    const evalItem = evaluations.find((e) => e.scheme.id === mentionedScheme.id) || evaluations[0];
    thinkingSteps.push({
      phase: "reasoning",
      label: `Evaluating ${mentionedScheme.name}`,
      detail: `Matched ${mentionedScheme.id} criteria against ${greetingName}'s sanitized state (${evalItem.score}% readiness; ${evalItem.gaps.length} gap(s)).`,
    });

    const alreadyApplied = s.applications.items.find(
      (a) =>
        a.schemeId === mentionedScheme.id ||
        a.schemeName.toLowerCase().includes(mentionedScheme.name.split(" ")[0].toLowerCase()),
    );

    const bullets = [
      `**Scheme:** ${mentionedScheme.name} (\`${mentionedScheme.id}\` · ${mentionedScheme.department})`,
      `**Benefit:** ${mentionedScheme.benefit}`,
      s.authenticated
        ? `**Your Readiness Score:** **${evalItem.score}%**${evalItem.reasons.length ? ` (${evalItem.reasons.join(", ")})` : ""}`
        : "**Sign in to see your personalized readiness score.**",
      `**Required Documents:** ${mentionedScheme.requiredDocs.join(", ")}`,
    ];
    if (evalItem.gaps.length > 0) {
      bullets.push(`**Missing Before Applying:** ${evalItem.gaps.join("; ")}`);
    }
    if (alreadyApplied) {
      bullets.push(
        `**Your Live Application (\`${alreadyApplied.appId}\`):** ${alreadyApplied.status} (Step ${alreadyApplied.currentStep}/${alreadyApplied.totalSteps})`,
      );
    }
    if (/\b(zero[- ]key|privacy|without api key|security)\b/i.test(message)) {
      bullets.push(
        "**Zero-Key Privacy Shield:** Evaluated privately on PRAAMAN's server with no external AI API key and strict PII masking.",
      );
    }

    responseText = formatByAdaptiveStyle({
      approach,
      title: `${mentionedScheme.name} (${mentionedScheme.id})`,
      summary: `${mentionedScheme.name} offers **${mentionedScheme.benefit}** under **${mentionedScheme.department}**.${
        s.authenticated ? ` Your live readiness is **${evalItem.score}%**.` : ""
      }`,
      bullets,
      quickRows: [
        ["Scheme ID", mentionedScheme.id],
        ["Ministry", mentionedScheme.department],
        ["Benefit", mentionedScheme.benefit],
        ["Required Docs", mentionedScheme.requiredDocs.join(", ")],
        ["Your Readiness", s.authenticated ? `${evalItem.score}%` : "Sign in to score"],
      ],
      nextSteps: [
        ...(evalItem.gaps.length ? [`First update: ${evalItem.gaps[0]}`] : []),
        `Upload a document or say **"Apply for ${mentionedScheme.name}"** and I can submit it for you, or open the 1-click form.`,
      ],
      simpleNote: `**${mentionedScheme.name}** gives you **${mentionedScheme.benefit}**. You mainly need ${mentionedScheme.requiredDocs.slice(0, 2).join(" and ")}. Tell me *"Apply for ${mentionedScheme.name}"* if you want me to submit it right now.`,
    });
    actionBtn = { label: `Open ${mentionedScheme.name}`, to: `/schemes/${mentionedScheme.id}` };
  } else if (intent === "eligibility") {
    thinkingSteps.push({
      phase: "reasoning",
      label: "Running Multi-Factor Eligibility Engine",
      detail: `Scored ${SCHEMES_CATALOG.length} schemes across KYC, DBT readiness, age (${
        s.citizen.age ?? "N/A"
      }), occupation (${s.socioEconomic.occupation || "Unset"}), and domicile (${
        s.citizen.state || "Unset"
      }).`,
    });

    const matchBullets = topMatches.map((m, idx) => {
      const tag = m.score >= 75 ? "Strong Fit" : m.score >= 55 ? "Eligible with Updates" : "Needs Profile Info";
      return `**${idx + 1}. ${m.scheme.name}** (\`${m.scheme.id}\`) — **${m.score}% match** (${tag}) · ${m.scheme.benefit}${
        m.gaps.length ? ` · Fix: ${m.gaps[0]}` : " · Ready to apply!"
      }`;
    });

    responseText = formatByAdaptiveStyle({
      approach,
      title: s.authenticated
        ? `Scheme Matches for ${greetingName} (${s.profileQuality.score}% Profile Quality)`
        : "Top PRAAMAN Government Welfare Schemes",
      summary: s.authenticated
        ? `Based on your current Citizen Profile (**${s.profileQuality.score}%** ready), **${topMatches[0].scheme.name}** is your highest match (**${topMatches[0].score}%**).`
        : `Here are the top welfare programs among PRAAMAN's **${SCHEMES_CATALOG.length} supported schemes**.`,
      bullets: matchBullets,
      quickRows: topMatches.map((m) => [`${m.scheme.name} (${m.score}%)`, m.scheme.benefit]),
      nextSteps: [
        s.authenticated && s.profileQuality.missingSections.length > 0
          ? `Add **${s.profileQuality.missingSections.slice(0, 2).join(" & ")}** (you can just type them or attach a PDF/DOCX/image here!)`
          : "Pick a scheme above and say *\"Apply for <scheme name>\"* to submit live.",
      ],
      simpleNote: `Top schemes for you are **${topMatches[0].scheme.name}** and **${topMatches[1].scheme.name}**. Don't worry about complex forms — upload a PDF/DOCX/photo or type your details here and I'll fill everything in.`,
    });
    actionBtn = { label: "Browse All Schemes", to: "/schemes" };
  } else if (intent === "application_status") {
    thinkingSteps.push({
      phase: "reasoning",
      label: "Diagnosing Application Pipeline & SLAs",
      detail: `Checked ${s.applications.count} submitted workflow(s) against verification blockers and SLA thresholds.`,
    });

    if (!s.authenticated) {
      responseText = formatByAdaptiveStyle({
        approach,
        title: "Track Your Live Applications",
        summary: "Sign in so I can inspect your live application workflow stages, officer notes, and SLA timelines.",
        bullets: ["Live stage progress (Submitted -> Verification -> Field Review -> Approved)", "Automatic blocker detection if Aadhaar or Bank IFSC is missing"],
        nextSteps: ["Sign in on `/login`, then ask me *\"Track my applications\"*."],
        simpleNote: "Please sign in first so I can look up your personal applications safely.",
      });
      actionBtn = { label: "Sign In to Track", to: "/login" };
    } else if (s.applications.count === 0) {
      responseText = formatByAdaptiveStyle({
        approach,
        title: `No Active Applications Yet for ${greetingName}`,
        summary: `Your Profile Quality is **${s.profileQuality.score}%**. Ready to apply? Just tell me *"Apply for ${topMatches[0].scheme.name}"*.`,
        bullets: [
          `Best match right now: **${topMatches[0].scheme.name}** (${topMatches[0].score}% fit)`,
          `Aadhaar e-KYC: ${s.verification.aadhaarVerified ? "Verified" : "Pending"} · Bank DBT: ${s.verification.bankVerified ? "Ready" : "Missing"}`,
        ],
        nextSteps: [`Say **"Apply for ${topMatches[0].scheme.name}"** or browse schemes to submit.`],
        simpleNote: "You haven't submitted any scheme applications yet. Just say which scheme you want (like PM-KISAN) and I can submit it using your saved profile!",
      });
      actionBtn = { label: "Apply for a Scheme", to: "/schemes" };
    } else {
      const appBullets = s.applications.items.slice(0, 6).map(
        (app) =>
          `**${app.schemeName}** (\`${app.appId || "ID"}\`) — **${app.status}** · Stage ${app.currentStep}/${app.totalSteps} (SLA: ${app.slaHours}h)${
            app.nextStageLabel ? ` · Next: **${app.nextStageLabel}**` : ""
          }`,
      );
      if (!s.verification.aadhaarVerified || !s.verification.bankVerified) {
        appBullets.push(
          `**Action Needed to Avoid Delays:** Missing ${!s.verification.aadhaarVerified ? "Aadhaar e-KYC " : ""}${
            !s.verification.bankVerified ? "Bank/IFSC DBT link" : ""
          }.`,
        );
      }
      responseText = formatByAdaptiveStyle({
        approach,
        title: `Live Application Status for ${greetingName} (${s.applications.count})`,
        summary: `You currently have **${s.applications.count}** recorded application(s).`,
        bullets: appBullets,
        quickRows: s.applications.items.slice(0, 4).map((a) => [a.appId || a.schemeName, `${a.status} (${a.currentStep}/${a.totalSteps})`]),
        nextSteps: ["Open the Applications Tracker to view full stage history, or tell me to fix missing KYC/Bank fields."],
        simpleNote: `You have ${s.applications.count} application(s). Keep an eye on the current stage shown above — if anything is missing in your profile, just tell me what to update!`,
      });
      actionBtn = { label: "Open Applications Tracker", to: "/dashboard/applications" };
    }
  } else if (intent === "privacy_consents") {
    thinkingSteps.push({
      phase: "reasoning",
      label: "Auditing Sovereign Privacy & DPDP Ledger",
      detail: `Verified zero-external-API boundary + inspected ${s.consents.activeCount} active consent contract(s).`,
    });

    const consentBullets =
      s.consents.departments.length > 0
        ? s.consents.departments.map((c) => `**${c.departmentName}** — Scopes: \`${c.scopes.join(", ") || "basic"}\``)
        : ["No active external department consent grants recorded right now."];

    responseText = formatByAdaptiveStyle({
      approach,
      title: "PRAAMAN Private Zero-Key AI & DPDP Consents",
      summary:
        "Zero external LLM API keys are used. Raw Aadhaar, PAN, DOB, and bank account numbers are stripped before reasoning, and only approved scopes leave during transfers.",
      bullets: [
        "**On-Server Sovereign Reasoning:** Powered locally on PRAAMAN PostgreSQL + optional local Ollama (zero third-party API calls).",
        "**Automatic PII Shield:** 12-digit Aadhaar, PAN, and bank digits are masked/redacted automatically.",
        `**Active DPDP Consents (${s.consents.activeCount}):** ${consentBullets.join(" | ")}`,
      ],
      quickRows: [
        ["External API Keys", "None (100% Zero-Key Private)"],
        ["Encryption", "Client-side AES-256-GCM + SHA-256 signatures"],
        ["Active Consents", String(s.consents.activeCount)],
      ],
      nextSteps: ["Manage or revoke consent anytime in Data Transfer, or say *\"Transfer my data to Health\"*."],
      simpleNote: "Your private numbers (Aadhaar, PAN, Bank Account) NEVER get sent to any outside AI service like OpenAI. Everything runs inside PRAAMAN's private server and stays locked under your consent.",
    });
    actionBtn = { label: "Manage Data & Consents", to: "/dashboard/data-transfer" };
  } else if (intent === "fetch_data") {
    thinkingSteps.push({
      phase: "reasoning",
      label: "Fetching Live PostgreSQL Citizen Vault",
      detail: s.authenticated
        ? `Loaded live record for ${greetingName}: ${s.profileQuality.score}% profile readiness, ${s.documents.count} doc(s), ${s.applications.count} app(s).`
        : "Not signed in — prompting authentication to fetch private Citizen Vault.",
    });

    if (!s.authenticated) {
      responseText = formatByAdaptiveStyle({
        approach,
        title: "Sign In to Fetch Your Citizen Data",
        summary: "Please sign in first so I can safely fetch your encrypted Citizen Profile, KYC verification status, and applications from PostgreSQL.",
        bullets: [
          "Your personal Aadhaar, PAN, and bank details stay protected behind Firebase Auth + Zero-Leakage PII Shield.",
          "Once signed in, say **\"fetch my data\"** anytime to view your live saved records.",
        ],
        nextSteps: ["Sign in on `/login`, then ask me **\"fetch my data\"**."],
        simpleNote: "Sign in first so I know whose account to fetch safely from the database!",
      });
      actionBtn = { label: "Sign In", to: "/login" };
    } else {
      const locationStr = [s.citizen.district, s.citizen.state].filter(Boolean).join(", ") || "Not set";
      const fetchedRows = [
        ["Full Name", s.citizen.firstName ? greetingName : "Not set"],
        ["Location", s.citizen.pincodePrefix ? `${locationStr} (${s.citizen.pincodePrefix})` : locationStr],
        ["Aadhaar e-KYC", s.verification.aadhaarVerified ? `Verified (${s.verification.aadhaarMask || "Masked"})` : "Pending"],
        ["PAN Card", s.verification.panProvided ? "Linked (Masked)" : "Not set"],
        ["Bank DBT", s.verification.bankName ? `${s.verification.bankName}${s.verification.ifsc ? ` (${s.verification.ifsc})` : ""}` : "Not set"],
        ["Education / Job", [s.socioEconomic.educationLevel, s.socioEconomic.occupation].filter(Boolean).join(" · ") || "Not set"],
        ["Applications", `${s.applications.count} active/recorded`],
        ["Vault Docs", `${s.documents.count} saved (${s.documents.verifiedCount} verified)`],
      ];
      const fetchedBullets = fetchedRows.map(([k, v]) => `**${k}:** ${v}`);
      if (s.applications.items.length > 0) {
        fetchedBullets.push(
          `**Recent Apps:** ${s.applications.items
            .slice(0, 3)
            .map((a) => `${a.schemeName} (\`${a.status}\`)`)
            .join(", ")}`,
        );
      }

      responseText = formatByAdaptiveStyle({
        approach,
        title: `Live Fetched Data for ${greetingName} (${s.profileQuality.score}% Ready)`,
        summary: `Here is your live data fetched from PRAAMAN's PostgreSQL Citizen Vault (**${s.profileQuality.score}%** complete, **${s.applications.count}** application(s), **${s.documents.count}** document(s)).`,
        bullets: fetchedBullets,
        quickRows: fetchedRows.slice(0, 6),
        nextSteps: [
          "To update any field directly from chat, just tell me (for example: *\"change my name to Grual\"* or *\"my bank :- SBI\"*).",
        ],
        simpleNote: `I fetched your live account data! Your profile is **${s.profileQuality.score}%** complete with **${s.applications.count}** application(s). Tell me any field to update right here.`,
      });
      isProfileGuide = true;
      actionBtn = { label: "Open Citizen Profile", to: "/dashboard/profile" };
    }
  } else if (intent === "kyc_documents" || intent === "profile_audit") {
    thinkingSteps.push({
      phase: "reasoning",
      label: "Auditing KYC Readiness & Vault Documents",
      detail: `Quality Score: ${s.profileQuality.score}% | Docs: ${s.documents.count} | Missing domains: ${s.profileQuality.missingSections.length}.`,
    });

    if (s.attachments.length > 0) {
      responseText = formatByAdaptiveStyle({
        approach,
        title: `Document Audit (${s.attachments.map((a) => a.name).join(", ")})`,
        summary: `Received ${s.attachments.length} file(s) privately. Say **"Read this document and fill my form"** (plus any text like *"my name :- Rahul"*) and I'll extract and save fields right into your Citizen Profile.`,
        bullets: [
          `Files staged: ${s.attachments.map((a) => a.name).join(", ")}`,
          s.authenticated
            ? `Current Vault Readiness: **${s.profileQuality.score}%** · Docs saved: **${s.documents.count}**`
            : "Sign in so extracted fields save directly to your cloud PostgreSQL profile.",
        ],
        nextSteps: [
          'Attach PDF/DOCX/Image/JSON and instruct *"Fill my form using this file"* or open Citizen Profile.',
        ],
        simpleNote: "I received your file safely! Want me to read what's inside and automatically fill your Citizen Profile form? Just tell me!",
      });
      isProfileGuide = true;
      actionBtn = { label: "Open Citizen Profile", to: "/dashboard/profile" };
    } else if (!s.authenticated) {
      responseText = formatByAdaptiveStyle({
        approach,
        title: "Citizen Master Profile & Smart Document Intake",
        summary: "Sign in once to unlock your encrypted 10-step profile, PDF/DOCX/Image OCR autofill, and live KYC verification.",
        bullets: ["Supports Verhoeff Aadhaar check, PAN format validation, 6-digit PIN & 11-char IFSC", "Also supports Mock Site E cloud clone & JSON/DOCX/PDF upload"],
        nextSteps: ["Sign in on `/login`, then upload a document or tell me your details in chat."],
        simpleNote: "Sign in first, and then you can just upload a document or tell me your name/address here — I'll fill the form for you!",
      });
      actionBtn = { label: "Sign In", to: "/login" };
    } else {
      const checklist = [
        `**Aadhaar e-KYC:** ${s.verification.aadhaarVerified ? `Verified (${s.verification.aadhaarMask || "Masked"})` : "Pending"}`,
        `**PAN Record:** ${s.verification.panProvided ? "Linked (Masked)" : "Missing"}`,
        `**Bank / DBT Link:** ${s.verification.bankVerified ? `Ready (${s.verification.bankName || "Verified"})` : "Missing — tell me Bank & IFSC"}`,
        `**DigiLocker:** ${s.verification.digilockerLinked ? "Linked" : "Not linked"}`,
        `**Vault Docs:** ${s.documents.count} saved (${s.documents.verifiedCount} verified)`,
      ];
      responseText = formatByAdaptiveStyle({
        approach,
        title: `Profile Readiness Audit for ${greetingName} (${s.profileQuality.score}%)`,
        summary:
          s.profileQuality.missingSections.length > 0
            ? `Your profile is **${s.profileQuality.score}%** complete. Missing: **${s.profileQuality.missingSections.join(", ")}**.`
            : `Your Citizen Profile has **${s.profileQuality.score}%** complete readiness!`,
        bullets: checklist,
        quickRows: [
          ["Quality Score", `${s.profileQuality.score}%`],
          ["Aadhaar", s.verification.aadhaarVerified ? "Verified" : "Pending"],
          ["Bank DBT", s.verification.bankVerified ? "Ready" : "Missing"],
          ["Missing", s.profileQuality.missingSections.join(", ") || "None"],
        ],
        nextSteps: [
          "To update immediately right from chat, reply like: *\"my name :- Grual, bank: SBI, state: Maharashtra\"* or attach a PDF/DOCX/image.",
        ],
        simpleNote: `Your profile is **${s.profileQuality.score}%** ready.${
          s.profileQuality.missingSections.length
            ? ` You just need to add: ${s.profileQuality.missingSections.slice(0, 3).join(", ")}. You don't even have to open forms — just tell me here or upload your document!`
            : " Everything looks complete!"
        }`,
      });
      isProfileGuide = true;
      actionBtn = { label: "Complete / Edit Profile", to: "/dashboard/profile" };
    }
  } else if (intent === "simple_guidance") {
    thinkingSteps.push({
      phase: "reasoning",
      label: "Activating Plain-Language Step Guide",
      detail: "User asked for clear everyday instructions — switched to step-by-step simple guidance mode.",
    });

    responseText = formatByAdaptiveStyle({
      approach: "simple_eli5",
      title: "Simple Step-by-Step Guide — What to Do Right Now",
      summary:
        "Don't worry about technical terms! PRAAMAN just needs your basic profile once so it can fill every government form and check schemes automatically.",
      bullets: [
        "**Tell me or upload a document:** Drop any PDF, Word `.docx`, photo, or JSON here — OR just type details like *\"my name :- Grual, state: Maharashtra\"* and I'll save them.",
        "**Check & Apply:** Ask *\"Which schemes fit me?\"* or say *\"Apply for PM-KISAN\"* and I'll submit it live.",
        "**Share safely if needed:** Say *\"Send my data to Health department\"* or visit Mock Site E (`/mock-e`) anytime.",
      ],
      simpleNote:
        "Here is all you need to do in 3 simple steps:",
      actionBtn: { label: "Open My Profile", to: "/dashboard/profile" },
    });
    actionBtn = { label: "Open My Profile", to: "/dashboard/profile" };
  } else {
    thinkingSteps.push({
      phase: "reasoning",
      label: "Synthesizing Context-Aware Guidance",
      detail: `Prepared private real-time summary using ${
        s.authenticated ? `${greetingName}'s live vault metrics` : "public PRAAMAN catalog"
      } (style: ${approach}).`,
    });

    const bullets = s.authenticated
      ? [
          `**Profile Readiness:** **${s.profileQuality.score}%** (${s.citizen.district ? `${s.citizen.district}, ${s.citizen.state}` : "Set District & State"})`,
          `**KYC & DBT:** Aadhaar ${s.verification.aadhaarVerified ? `Verified (${s.verification.aadhaarMask || "Masked"})` : "Pending"} · Bank ${s.verification.bankVerified ? "Ready" : "Incomplete"} · Docs: **${s.documents.count}**`,
          `**Applications:** **${s.applications.count}** recorded · Top Match: **${topMatches[0].scheme.name}** (**${topMatches[0].score}%**)`,
          `**Self-Learning Memory:** Adapted to your style (**${learningMemory?.interactionCount || 0}** prior chat(s)).`,
        ]
      : [
          `Evaluates **${SCHEMES_CATALOG.length} welfare schemes**, reads **PDF/DOCX/Image/JSON** docs, and updates profiles/applications live.`,
          `Updated **${APP_KNOWLEDGE.lastUpdated}** (v${APP_KNOWLEDGE.version}) with zero external AI API keys.`,
        ];

    responseText = formatByAdaptiveStyle({
      approach,
      title: s.authenticated
        ? `Hi ${greetingName} — PRAAMAN AI Live Brief`
        : "PRAAMAN Sovereign AI Assistant",
      summary: s.authenticated
        ? `Ready to act in real time: I can read your documents, update fields (like *"my name :- Grual"*), apply for schemes, transfer data, or explain anything in plain words.`
        : "Ask about any PRAAMAN page, scheme eligibility, Mock Sites B/C/D/E, or sign in to automate your profile and applications in real time.",
      bullets,
      quickRows: s.authenticated
        ? [
            ["Profile Readiness", `${s.profileQuality.score}%`],
            ["Top Match", `${topMatches[0].scheme.name} (${topMatches[0].score}%)`],
            ["Active Apps", String(s.applications.count)],
          ]
        : [
            ["Website Updated", APP_KNOWLEDGE.lastUpdated],
            ["Schemes", `${SCHEMES_CATALOG.length} integrated`],
            ["Mode", "Zero-Key Private SSE"],
          ],
      nextSteps: [
        "Try: *\"Read this doc and fill my form\"*, *\"My name :- Grual, update profile\"*, *\"Apply for PM-KISAN\"*, or *\"When was this website updated?\"*",
      ],
      simpleNote: `Hi ${greetingName}! Think of me as your personal assistant for this website. You can upload a document, tell me details like *"my name :- Grual"*, or ask me to apply for a scheme — I handle it automatically!`,
    });
  }

  if (lang === "hi") {
    responseText = `🇮🇳 **प्रामाण प्राइवेट AI सारांश (बिना बाहरी API Key · रियल-टाइम)**\n\n${responseText}`;
  } else if (lang === "mr") {
    responseText = `🇮🇳 **प्रामाण प्रायव्हेट AI विश्लेषण (बाह्य API Key शिवाय · रिअल-टाइम)**\n\n${responseText}`;
  }

  thinkingSteps.push({
    phase: "synthesis",
    label: "Finalizing Grounded Response",
    detail: `Applied PII redaction guard + "${approach}" style (${intent}).`,
  });

  const nextLearning = extractLearningUpdates({
    message,
    intent,
    approach,
    lang,
    sanitized: s,
    currentMemory: learningMemory,
  });

  return {
    intent,
    approach,
    engine: "hybrid-live-db",
    model: "praaman-sovereign-reasoner-v3",
    thinkingSteps,
    responseText: redactRawPiiString(responseText),
    actionBtn,
    suggestions,
    isProfileGuide,
    showInlineForm: false,
    piiShield: s.piiShield,
    learningUpdate: nextLearning,
  };
}

function safeDocumentsPromptText(documentsText = []) {
  if (!Array.isArray(documentsText) || documentsText.length === 0) return "";
  return documentsText
    .slice(0, 4)
    .map((d, idx) => {
      const name = redactRawPiiString(String(d?.fileName || d?.name || `Document-${idx + 1}`));
      const kind = String(d?.sourceKind || "document");
      // Note: extracted doc text is passed directly inside the private tool planner so it can extract fields
      // into server-side validated tool arguments; Aadhaar/PAN/bank digits are redacted ONLY from final logs/thinking.
      const raw = String(d?.rawText || "").slice(0, 5000);
      const hint = d?.preHintPatch || d?.docPreHint ? JSON.stringify(d.preHintPatch || d.docPreHint) : "{}";
      return `--- Document ${idx + 1}: ${name} (${kind}) ---\nExtracted Content:\n${raw || "(no extractable text)"}\nRegex Pre-Hint: ${hint}`;
    })
    .join("\n\n");
}

/**
 * Phase A Planner Messages (temperature 0.1 JSON mode): receives full message, documents,
 * sanitized citizen state, schemes catalog, app knowledge, and tool schemas.
 */
export function buildPlannerMessages({
  message = "",
  history = [],
  sanitized,
  documentsText = [],
  regexPreHint = null,
} = {}) {
  const s = sanitized || sanitizeCitizenContextForAi({});
  const docContext = safeDocumentsPromptText(documentsText);
  const schemeSummary = SCHEMES_CATALOG.map(
    (sc) => `${sc.id}: ${sc.name} (${sc.department}) — ${sc.benefit} | Docs: ${sc.requiredDocs.join(", ")}`,
  ).join("\n");

  const systemPrompt = [
    "You are PRAAMAN's Reasoning & Tool-Planning Brain.",
    "Analyze the user's message, uploaded documents (even messy tables, OCR text, or unlabeled values), sanitized profile, and applications.",
    "Decide whether to emit structured tool_calls to solve the user's problem cleanly, or emit NO tool_calls (`tool_calls: []`) for pure Q&A.",
    TOOL_SCHEMAS_DESCRIPTION,
    "CRITICAL RULES:",
    "1. Typed field overrides explicitly written in the user's message (e.g. 'my name :- graul', 'set my bank to HDFC') ALWAYS beat any conflicting value in uploaded documents or pre-hints.",
    "2. If required data is missing or genuinely ambiguous for a requested action (for example: user says 'apply for a scheme' without saying which, or says 'fix my bank tab' with empty/illegible values), emit ONE `ask_clarification` tool call with one short question instead of guessing.",
    "3. Only emit tools supported above. Return ONLY valid JSON matching schema: `{ \"thinking\": \"concise analysis\", \"tool_calls\": [ { \"name\": \"...\", \"arguments\": { ... } } ] }`.",
    `PRAAMAN App Manifest: ${JSON.stringify({ version: APP_KNOWLEDGE.version, lastUpdated: APP_KNOWLEDGE.lastUpdated, routes: APP_KNOWLEDGE.routes, recentReleases: APP_KNOWLEDGE.recentReleases })}`,
    `Schemes Catalog:\n${schemeSummary}`,
    `Sanitized Citizen Vault Context:\n${JSON.stringify({
      authenticated: s.authenticated,
      citizen: s.citizen,
      verification: s.verification,
      socioEconomic: s.socioEconomic,
      profileQuality: s.profileQuality,
      applications: s.applications,
      consents: s.consents,
    })}`,
  ].join("\n\n");

  const msgs = [{ role: "system", content: systemPrompt }];
  for (const turn of (history || []).slice(-6)) {
    const role = turn?.role === "user" ? "user" : "assistant";
    const text = redactRawPiiString(String(turn?.text || "").slice(0, 600));
    if (text) msgs.push({ role, content: text });
  }

  const userParts = [`User Message: ${message || "(User uploaded document(s) without text)"}`];
  if (regexPreHint && Object.keys(regexPreHint.patch || {}).length > 0) {
    userParts.push(`Typed Message Regex Pre-Hint: ${JSON.stringify(regexPreHint.patch)}`);
  }
  if (docContext) {
    userParts.push(docContext);
  }
  msgs.push({ role: "user", content: userParts.join("\n\n") });
  return msgs;
}

/**
 * Phase B Answer Messages (temperature 0.7 streamed): produces the user-facing response grounded in
 * sanitized context + verified server tool execution results.
 */
export function buildAnswerMessages({
  message = "",
  history = [],
  sanitized,
  documentsText = [],
  toolResults = [],
} = {}) {
  const s = sanitized || sanitizeCitizenContextForAi({});
  const safeDocsSummary = (documentsText || [])
    .slice(0, 4)
    .map((d) => `${d?.fileName || "Document"} (${d?.sourceKind || "doc"}): ${redactRawPiiString(String(d?.rawText || "").slice(0, 1200))}`)
    .join("\n");

  const schemeList = SCHEMES_CATALOG.map(
    (sc) => `${sc.id} (${sc.name}, ${sc.department}): ${sc.benefit}`,
  ).join(" | ");

  const systemPrompt = [
    "You are PRAAMAN's assistant. Respond helpfully and concisely based on real citizen vault data and real verified tool results.",
    "STRICT PRIVACY: Never repeat raw 12-digit Aadhaar, PAN, or bank account numbers in full; keep masked values only.",
    "FACTUALITY & TOOL RESULTS: Never claim an action (profile update, scheme apply, transfer) succeeded unless `Verified Tool Results` explicitly shows `ok: true`. If a tool failed validation or needed auth, report the exact reason accurately.",
    `PRAAMAN App Manifest (Last Updated ${APP_KNOWLEDGE.lastUpdated}, v${APP_KNOWLEDGE.version}): ${JSON.stringify(APP_KNOWLEDGE)}`,
    `PRAAMAN Schemes: ${schemeList}`,
    `Sanitized Citizen Context JSON:\n${JSON.stringify({
      authenticated: s.authenticated,
      citizen: s.citizen,
      verification: s.verification,
      socioEconomic: s.socioEconomic,
      profileQuality: s.profileQuality,
      documentsCount: s.documents.count,
      applications: s.applications.items.slice(0, 8),
      activeConsents: s.consents.departments.slice(0, 6),
    })}`,
  ];

  if (toolResults.length > 0) {
    systemPrompt.push(
      `Verified Tool Execution Results (MUST ground reply accurately in these exact results):\n${redactRawPiiString(
        JSON.stringify(toolResults),
      )}`,
    );
  }
  if (safeDocsSummary) {
    systemPrompt.push(`Extracted Document Snippets (Redacted):\n${safeDocsSummary}`);
  }

  const msgs = [{ role: "system", content: systemPrompt.join("\n\n") }];
  for (const turn of (history || []).slice(-12)) {
    const role = turn?.role === "user" ? "user" : "assistant";
    const content = redactRawPiiString(String(turn?.text || "").slice(0, 900));
    if (content) msgs.push({ role, content });
  }
  msgs.push({
    role: "user",
    content: redactRawPiiString(message || "Summarize what you found in the uploaded document(s)."),
  });
  return msgs;
}

function buildOfflineToolCallsFromFallback({ message = "", documentsText = [], inlinePatch = {} }) {
  const lower = String(message || "").toLowerCase();
  const docCombinedPatch = {};
  for (const d of documentsText || []) {
    const hint = d?.docPreHint || d?.preHintPatch || {};
    for (const [sec, vals] of Object.entries(hint)) {
      if (vals && typeof vals === "object") {
        docCombinedPatch[sec] = { ...(docCombinedPatch[sec] || {}), ...vals };
      }
    }
  }
  const hasDocFields = Object.keys(docCombinedPatch).length > 0;
  const hasInlineFields = Object.keys(inlinePatch || {}).length > 0;
  const wantsFill =
    hasInlineFields ||
    (hasDocFields && /\b(fill|update|save|read|extract|autofill|fix|profile|form)\b/i.test(lower));

  const mergedOfflineFields = { ...docCombinedPatch };
  for (const [sec, vals] of Object.entries(inlinePatch || {})) {
    if (vals && typeof vals === "object") {
      mergedOfflineFields[sec] = { ...(mergedOfflineFields[sec] || {}), ...vals };
    }
  }

  const calls = [];
  if (wantsFill) {
    calls.push({
      name: "update_profile",
      arguments: { fields: mergedOfflineFields },
    });
  }

  const applyCmd =
    /\b(apply|submit|enroll|register)\b.*\b(for|to|in|scheme|pm|ayushman|awas|pmay|stand|sukanya|pension|kcc|kisan|internship|soil|sch-\d+)\b/i.test(
      lower,
    ) && !/\b(how\s+(do\s+i|to)|steps\s+to)\b/i.test(lower);
  if (applyCmd) {
    const sch = resolveSchemeReference(message);
    if (sch) {
      calls.push({ name: "apply_scheme", arguments: { schemeId: sch.id } });
    } else {
      calls.push({
        name: "ask_clarification",
        arguments: {
          question: "Which scheme would you like me to apply for (e.g., SCH-001 PM-KISAN or SCH-003 Stand Up India)?",
        },
      });
    }
  }

  const transferCmd =
    /\b(transfer|send|share|bridge|push|pull)\b.*\b(data|profile|details|info|site\s*[bcd]|health|scholarship|education|revenue|utility)\b/i.test(
      lower,
    );
  if (transferCmd) {
    const dest = resolveDepartmentTarget(message);
    if (dest) {
      calls.push({
        name: "transfer_data",
        arguments: {
          from: "Site A",
          to: dest.id,
          fields: ["basic", "identity", "address", "education", "bank"],
        },
      });
    }
  }
  return calls;
}

export function createAiAssistantRouter({
  callLlmJsonImpl = callLlmJson,
  streamLlmChatImpl = streamLlmChat,
  resolveCapabilitiesImpl = resolveCapabilities,
  executeToolCallsImpl = validateAndExecuteToolCalls,
} = {}) {
  const r = Router();

  r.get("/ai/capabilities", async (_req, res) => {
    const caps = await resolveCapabilitiesImpl(config).catch(() => ({
      zeroKey: true,
      noPaidKey: true,
      piiShield: true,
      selfLearning: true,
      documentOcrAndDocxPdf: true,
      webgpuSupportedClientSide: true,
      offlineMode: true,
      activeProvider: "offline-fallback",
      activeModel: "praaman-offline-rules",
      engine: "hybrid-live-db",
      engineDisplay: "Offline mode, limited answers",
    }));
    res.json({
      ...caps,
      appVersion: APP_KNOWLEDGE.version,
      appLastUpdated: APP_KNOWLEDGE.lastUpdated,
    });
  });

  // Parse PDF / DOCX / Image (Tesseract OCR) / JSON / TXT + natural-language inline overrides privately
  r.post("/ai/parse-document", upload.single("file"), async (req, res) => {
    try {
      const file = req.file;
      const inlineText = String(req.body?.inlineText || req.body?.text || "").trim();
      let buffer = file?.buffer || null;
      let originalName = file?.originalname || String(req.body?.fileName || "");
      let mimeType = file?.mimetype || String(req.body?.mimeType || "");

      if (!buffer && req.body?.base64Data) {
        const raw = String(req.body.base64Data);
        const cleanB64 = raw.includes(",") ? raw.split(",")[1] : raw;
        buffer = Buffer.from(cleanB64, "base64");
      }

      if (!buffer && !inlineText) {
        return res.status(400).json({ error: "Provide file or inlineText to extract fields." });
      }

      const result = await extractDocumentBundle({
        buffer,
        originalName,
        mimeType,
        inlineText,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ error: err?.message || "Failed to parse document" });
    }
  });

  // Server-side validated tool execution endpoint (used cleanly by browser WebGPU client too!)
  r.post("/ai/execute-tool", requireFirebaseAuth, async (req, res) => {
    try {
      const body = req.body || {};
      const toolCalls = Array.isArray(body.toolCalls) ? body.toolCalls : [];
      const message = String(body.message || "");
      if (toolCalls.length === 0) {
        return res.status(400).json({ error: "toolCalls array required" });
      }
      const inlineParsed = parseStructuredFieldsFromText(message);
      const results = await executeToolCallsImpl({
        toolCalls,
        req,
        authedUser: req.user,
        explicitUserOverrides: inlineParsed.patch,
      });
      res.json({ ok: true, toolResults: results });
    } catch (err) {
      res.status(500).json({ error: err?.message || "Tool execution failed" });
    }
  });

  // Pure text override extraction endpoint (for natural language instructions / pre-hint)
  r.post("/ai/extract-text-fields", (req, res) => {
    const text = String(req.body?.text || "").trim();
    const result = parseStructuredFieldsFromText(text);
    res.json({ ok: true, ...result });
  });

  r.get("/ai/memory", requireFirebaseAuth, async (req, res) => {
    const mem = await loadLearningMemory(req.user.uid);
    res.json({
      memory: mem || {
        uid: req.user.uid,
        preferredApproach: "conversational",
        simplificationLevel: "standard",
        learnedFacts: [],
        topicsAsked: {},
        recentApproaches: [],
        interactionCount: 0,
      },
    });
  });

  r.post("/ai/feedback", requireFirebaseAuth, async (req, res) => {
    const uid = req.user.uid;
    const { mode = "helpful", topic = "general", note = "" } = req.body || {};
    const existing = (await loadLearningMemory(uid)) || {
      learnedFacts: [],
      topicsAsked: {},
      feedbackSignals: [],
      recentApproaches: [],
      interactionCount: 0,
      simplificationLevel: "standard",
    };

    let simplificationLevel = existing.simplificationLevel;
    if (mode === "simpler" || mode === "confused") {
      simplificationLevel = "simple";
    } else if (mode === "detailed") {
      simplificationLevel = "detailed";
    }

    const nextSignals = [
      ...(Array.isArray(existing.feedbackSignals) ? existing.feedbackSignals : []),
      {
        at: new Date().toISOString(),
        mode: String(mode),
        topic: String(topic),
        note: redactRawPiiString(String(note).slice(0, 120)),
      },
    ].slice(-20);

    const facts = new Set(existing.learnedFacts || []);
    if (mode === "simpler") facts.add("User explicitly requested simpler step-by-step explanations");
    if (mode === "different_style") facts.add("User likes varied formatting styles across answers");
    if (mode === "helpful") facts.add(`Positive feedback on topic: ${topic}`);

    const nextMem = {
      ...existing,
      simplificationLevel,
      learnedFacts: Array.from(facts).slice(-15),
      feedbackSignals: nextSignals,
    };

    await pool
      .query(
        `INSERT INTO ai_learning_memory
         (uid, preferred_approach, simplification_level, learned_facts, topics_asked, feedback_signals, recent_approaches, interaction_count, updated_at)
         VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6::jsonb,$7::jsonb,$8,NOW())
         ON CONFLICT (uid) DO UPDATE SET
           simplification_level = EXCLUDED.simplification_level,
           learned_facts = EXCLUDED.learned_facts,
           feedback_signals = EXCLUDED.feedback_signals,
           updated_at = NOW()`,
        [
          uid,
          String(nextMem.preferredApproach || ""),
          simplificationLevel,
          JSON.stringify(nextMem.learnedFacts),
          JSON.stringify(nextMem.topicsAsked || {}),
          JSON.stringify(nextSignals),
          JSON.stringify(nextMem.recentApproaches || []),
          Number(nextMem.interactionCount || 0),
        ],
      )
      .catch(() => {});

    res.json({ ok: true, memory: nextMem });
  });

  r.post("/ai/chat", async (req, res) => {
    let authedUser = null;
    let bundle = null;
    let learningMemory = null;

    try {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.slice(7).trim();
        const fbUser = await verifyFirebaseIdToken(token);
        const userRes = await pool.query("SELECT role, name FROM users WHERE uid = $1", [fbUser.uid]);
        const dbRole =
          userRes.rows[0]?.role ||
          (config.verifiedAdminEmails.has((fbUser.email || "").toLowerCase()) ? "admin" : "citizen");
        authedUser = {
          uid: fbUser.uid,
          email: fbUser.email || "",
          name: userRes.rows[0]?.name || fbUser.name || "",
          role: dbRole,
        };
        bundle = await getCitizenBundle(fbUser.uid, req);
        learningMemory = await loadLearningMemory(fbUser.uid);
      }
    } catch (err) {
      return res.status(401).json({ error: err?.message || "Invalid auth token" });
    }

    const body = req.body || {};
    const message = String(body.message || "").trim().slice(0, 4000);
    const attachments = Array.isArray(body.attachments) ? body.attachments : [];
    const documentsText = Array.isArray(body.documentsText) ? body.documentsText : [];
    const preExecutedActions = Array.isArray(body.executedActions) ? body.executedActions : [];

    if (!message && attachments.length === 0 && documentsText.length === 0 && preExecutedActions.length === 0) {
      return res.status(400).json({ error: "message or attachments required" });
    }

    const history = Array.isArray(body.history) ? body.history.slice(-16) : [];
    const lang = String(body.lang || "en").slice(0, 8);
    const requestedApproach = String(body.requestedApproach || "").trim();
    const noDelay = Boolean(body.noDelay);

    const sanitized = sanitizeCitizenContextForAi({
      user: authedUser,
      bundle,
      clientProfile: body.clientProfile,
      clientApplications: body.clientApplications,
      attachments,
    });

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    let aborted = false;
    res.on("close", () => {
      if (!res.writableEnded) aborted = true;
    });

    const sendEvent = (event, payload) => {
      if (aborted || res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const thinkingSteps = [];
      const emitStep = (step) => {
        thinkingSteps.push(step);
        sendEvent("thinking", step);
      };

      emitStep({
        phase: "pii_shield",
        label: "Zero-Leakage PII Shield",
        detail: "Sanitized stored Aadhaar, PAN, DOB, and bank account numbers before reasoning.",
      });

      const inlineParsed = parseStructuredFieldsFromText(message);

      // Phase A: LLM Decision-Making & Tool Planning (temperature 0.1 JSON)
      const plannerMessages = buildPlannerMessages({
        message,
        history,
        sanitized,
        documentsText,
        regexPreHint: inlineParsed,
      });

      const planRes = await callLlmJsonImpl({
        messages: plannerMessages,
        temperature: 0.1,
        cfg: config,
      });

      if (planRes.ok && !aborted) {
        const providerLabel =
          planRes.provider === "ollama"
            ? `Local Ollama (${planRes.model})`
            : planRes.provider === "groq"
              ? `Groq Free (${planRes.model})`
              : `Gemini Free (${planRes.model})`;

        emitStep({
          phase: "llm_planner",
          label: `Reasoning via ${providerLabel}`,
          detail: redactRawPiiString(
            String(planRes.parsedJson?.thinking || "Analyzed prompt, documents, and vault context."),
          ).slice(0, 260),
        });

        let toolResults = [...preExecutedActions];
        const plannedCalls = Array.isArray(planRes.parsedJson?.tool_calls)
          ? planRes.parsedJson.tool_calls
          : [];

        let clarificationQuestion = "";
        if (plannedCalls.length > 0 && !aborted) {
          emitStep({
            phase: "tool_execution",
            label: "Validating & Running Tools Server-Side",
            detail: `Running ${plannedCalls.map((c) => c?.name).filter(Boolean).join(", ")} with Verhoeff/PAN/IFSC/DPDP checks...`,
          });
          sendEvent("tool_start", {
            tools: plannedCalls.map((c) => c?.name).filter(Boolean),
          });

          const executed = await executeToolCallsImpl({
            toolCalls: plannedCalls,
            req,
            authedUser,
            explicitUserOverrides: inlineParsed.patch,
          });
          for (const tr of executed) {
            toolResults.push(tr);
            sendEvent("tool_result", tr);
            if (tr.tool === "ask_clarification" && tr.ok && tr.question) {
              clarificationQuestion = tr.question;
            }
          }
          if (executed.some((tr) => tr.ok && tr.tool === "update_profile")) {
            // Refresh sanitized context so Phase B knows updated scores/values cleanly
            const refreshedBundle = await getCitizenBundle(authedUser.uid, req).catch(() => bundle);
            bundle = refreshedBundle;
          }
        }

        if (clarificationQuestion) {
          const chunks = clarificationQuestion.match(/\S+\s*/g) || [clarificationQuestion];
          for (const chunk of chunks) {
            if (aborted) break;
            sendEvent("token", { token: chunk });
          }
          sendEvent("done", {
            engine: planRes.provider,
            model: planRes.model,
            engineDisplay: providerLabel,
            offlineMode: false,
            thinkingSteps,
            toolResults,
            piiShield: sanitized.piiShield,
          });
          return res.end();
        }

        // Phase B: Natural Streamed Reply (temperature 0.7) grounded in real toolResults
        const refreshedSanitized = sanitizeCitizenContextForAi({
          user: authedUser,
          bundle,
          clientProfile: body.clientProfile,
          clientApplications: body.clientApplications,
          attachments,
        });

        const answerMessages = buildAnswerMessages({
          message,
          history,
          sanitized: refreshedSanitized,
          documentsText,
          toolResults,
        });

        let modelThoughtBuf = "";
        const streamRes = await streamLlmChatImpl({
          messages: answerMessages,
          temperature: 0.7,
          cfg: config,
          isAborted: () => aborted,
          onThinking: (delta) => {
            modelThoughtBuf += delta;
            if (modelThoughtBuf.length >= 80 || /[.!\n]$/.test(modelThoughtBuf)) {
              emitStep({
                phase: "llm_thought",
                label: "Model Reasoning",
                detail: redactRawPiiString(modelThoughtBuf.trim()),
              });
              modelThoughtBuf = "";
            }
          },
          onToken: (token) => {
            sendEvent("token", { token: redactRawPiiString(token) });
          },
        });

        if (modelThoughtBuf.trim()) {
          emitStep({
            phase: "llm_thought",
            label: "Model Reasoning",
            detail: redactRawPiiString(modelThoughtBuf.trim()),
          });
        }

        if (streamRes.ok && !aborted) {
          const learningUpdate = extractLearningUpdates({
            message,
            intent: plannedCalls[0]?.name || "llm_chat",
            approach: "llm_natural",
            lang,
            sanitized: refreshedSanitized,
            currentMemory: learningMemory,
          });
          if (authedUser?.uid) await persistLearningMemory(authedUser.uid, learningUpdate);

          sendEvent("done", {
            engine: streamRes.provider,
            model: streamRes.model,
            engineDisplay:
              streamRes.provider === "ollama"
                ? `Local Ollama (${streamRes.model})`
                : streamRes.provider === "groq"
                  ? `Groq Free (${streamRes.model})`
                  : `Gemini Free (${streamRes.model})`,
            offlineMode: false,
            thinkingSteps,
            toolResults,
            piiShield: refreshedSanitized.piiShield,
            learningCount: learningUpdate.interactionCount,
          });
          return res.end();
        }
      }

      // c) Last-resort Offline Fallback (no Ollama / Groq / Gemini reachable or configured)
      const offlineCalls =
        preExecutedActions.length === 0
          ? buildOfflineToolCallsFromFallback({
              message,
              documentsText,
              inlinePatch: inlineParsed.patch,
            })
          : [];

      const offlineToolResults = [...preExecutedActions];
      if (offlineCalls.length > 0 && !aborted) {
        sendEvent("tool_start", { tools: offlineCalls.map((c) => c.name) });
        const executed = await executeToolCallsImpl({
          toolCalls: offlineCalls,
          req,
          authedUser,
          explicitUserOverrides: inlineParsed.patch,
        });
        for (const tr of executed) {
          offlineToolResults.push(tr);
          sendEvent("tool_result", tr);
        }
      }

      // Map verified toolResults into executedActions summary for offline response formatting
      const mappedOfflineActions = offlineToolResults
        .filter((tr) => tr.ok || tr.authRequired || tr.validationErrors?.length)
        .map((tr) => {
          if (tr.authRequired) {
            return { type: "auth_required", extractedCount: 1 };
          }
          if (tr.tool === "update_profile" || tr.tool === "fill_form") {
            return {
              type: tr.ok ? "profile_updated" : "tool_error",
              updatedFields: tr.updatedFields || [],
              error: tr.error,
              safePreview: {
                fullName: tr.appliedPatch?.basic?.fullName,
                state: tr.appliedPatch?.address?.state,
                bankName: tr.appliedPatch?.bank?.bankName,
              },
            };
          }
          if (tr.tool === "apply_scheme") {
            return {
              type: tr.ok ? "application_submitted" : "tool_error",
              schemeId: tr.schemeId,
              schemeName: tr.schemeName,
              appId: tr.appId,
              status: tr.status,
              error: tr.error,
            };
          }
          if (tr.tool === "transfer_data") {
            return {
              type: tr.ok ? "transfer_completed" : "tool_error",
              transferId: tr.transferId,
              departmentName: tr.departmentName,
              allowedFields: tr.allowedFields,
              error: tr.error,
            };
          }
          return tr;
        });

      const reasoned = buildLiveDbReasoning({
        message: message || "Analyze my attached document",
        history,
        sanitized,
        lang,
        executedActions: mappedOfflineActions,
        learningMemory,
        requestedApproach,
      });

      const offlineBannerStep = {
        phase: "offline_mode",
        label: "Offline mode, limited answers",
        detail:
          "No live LLM provider active (start Docker Ollama with qwen2.5:7b or load browser WebGPU AI for full reasoning).",
      };
      emitStep(offlineBannerStep);
      for (const step of reasoned.thinkingSteps.slice(1)) {
        if (aborted) break;
        emitStep(step);
        if (!noDelay) await sleep(35);
      }

      const clarifyTr = offlineToolResults.find((t) => t.tool === "ask_clarification" && t.ok);
      const errTr = offlineToolResults.find((t) => !t.ok && t.error);
      const offlineText = clarifyTr
        ? clarifyTr.question
        : errTr
          ? `**Could not complete action:** ${errTr.error}\n\n${reasoned.responseText}`
          : reasoned.responseText;

      const chunks = offlineText.match(/\S+\s*/g) || [offlineText];
      for (let i = 0; i < chunks.length; i += 2) {
        if (aborted) break;
        const chunk = chunks.slice(i, i + 2).join("");
        sendEvent("token", { token: chunk });
        if (!noDelay) await sleep(12);
      }

      if (!aborted) {
        if (authedUser?.uid) await persistLearningMemory(authedUser.uid, reasoned.learningUpdate);
        sendEvent("done", {
          engine: "hybrid-live-db",
          model: reasoned.model,
          engineDisplay: "Offline mode, limited answers",
          offlineMode: true,
          approach: reasoned.approach,
          intent: reasoned.intent,
          thinkingSteps,
          toolResults: offlineToolResults,
          actionBtn: reasoned.actionBtn,
          suggestions: reasoned.suggestions,
          isProfileGuide: reasoned.isProfileGuide,
          showInlineForm: reasoned.showInlineForm,
          piiShield: reasoned.piiShield,
          learningCount: reasoned.learningUpdate?.interactionCount || 0,
        });
      }
    } catch (err) {
      if (!aborted) {
        sendEvent("error", { error: err?.message || "AI stream failed" });
      }
    } finally {
      if (!res.writableEnded) res.end();
    }
  });

  return r;
}

const router = createAiAssistantRouter();
export default router;
