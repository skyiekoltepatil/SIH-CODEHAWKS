import crypto from "node:crypto";
import { pool } from "./db.js";
import {
  appendAuditLog,
  isValidAadhaarVerhoeff,
  maskAadhaar,
  runDataQualityChecks,
} from "./interoperability.js";
import { broadcastSse, getCitizenBundle } from "./events.js";
import { executeTransferPipeline } from "./routes/middlewareAndConnectors.js";

export const SCHEMES_CATALOG = [
  {
    id: "SCH-001",
    name: "PM-KISAN Samman Nidhi",
    department: "Ministry of Agriculture",
    category: "Agriculture",
    benefit: "₹6,000/year direct bank transfer",
    requiredDocs: ["Aadhaar e-KYC", "Land Record / Patta", "DBT-linked Bank Account"],
    criteria: { occupationKeywords: ["farm", "agri", "kisan"], requiresLand: true, needsBank: true, needsAadhaar: true },
  },
  {
    id: "SCH-002",
    name: "Ayushman Bharat PM-JAY",
    department: "Ministry of Health",
    category: "Health",
    benefit: "₹5,00,000/year cashless health insurance per family",
    requiredDocs: ["Aadhaar e-KYC", "Family / Ration Card", "Income Verification"],
    criteria: { maxIncome: 500000, needsFamily: true, needsAadhaar: true },
  },
  {
    id: "SCH-003",
    name: "Stand Up India",
    department: "Ministry of Finance",
    category: "Business",
    benefit: "Bank loans from ₹10 Lakh to ₹1 Crore for greenfield enterprises",
    requiredDocs: ["PAN Card", "Aadhaar e-KYC", "Business Project Report", "Bank Account"],
    criteria: { minAge: 18, needsPan: true, needsBank: true, needsAadhaar: true, occupationKeywords: ["business", "self", "entrepreneur", "startup", "msme"] },
  },
  {
    id: "SCH-004",
    name: "PM Awas Yojana (PMAY)",
    department: "Ministry of Housing",
    category: "Housing",
    benefit: "Affordable housing credit-linked interest subsidy",
    requiredDocs: ["Aadhaar e-KYC", "Domicile / Address Proof", "Income Certificate", "Bank Account"],
    criteria: { maxIncome: 1800000, needsAadhaar: true, needsBank: true, needsAddress: true },
  },
  {
    id: "SCH-005",
    name: "Atal Pension Yojana",
    department: "Ministry of Finance",
    category: "Finance",
    benefit: "Guaranteed pension of ₹1,000 to ₹5,000/month after age 60",
    requiredDocs: ["Aadhaar e-KYC", "Savings Bank Account & IFSC"],
    criteria: { minAge: 18, maxAge: 40, needsAadhaar: true, needsBank: true },
  },
  {
    id: "SCH-006",
    name: "Sukanya Samriddhi Yojana",
    department: "Ministry of Women & Child Development",
    category: "Education",
    benefit: "Tax-free high-interest savings account for girl child education & future",
    requiredDocs: ["Parent Aadhaar e-KYC", "Girl Child Birth Certificate", "Family Record"],
    criteria: { needsFamily: true, needsAadhaar: true, needsBank: true },
  },
  {
    id: "SCH-007",
    name: "PM Shram Yogi Maandhan",
    department: "Ministry of Labour & Employment",
    category: "Labour",
    benefit: "₹3,000/month assured pension for unorganized sector workers",
    requiredDocs: ["Aadhaar e-KYC", "Bank Savings Account", "Self-Employment / Worker Declaration"],
    criteria: { minAge: 18, maxAge: 40, maxIncome: 180000, needsAadhaar: true, needsBank: true },
  },
  {
    id: "SCH-008",
    name: "Kisan Credit Card (KCC)",
    department: "Ministry of Agriculture",
    category: "Agriculture",
    benefit: "Subsidized agricultural credit up to ₹3 Lakh at 4% effective interest",
    requiredDocs: ["Aadhaar e-KYC", "Land Holding Proof", "Bank Account & IFSC"],
    criteria: { occupationKeywords: ["farm", "agri", "kisan"], requiresLand: true, needsBank: true, needsAadhaar: true },
  },
  {
    id: "SCH-009",
    name: "Digital India Internship",
    department: "Ministry of Electronics & IT",
    category: "Education",
    benefit: "Paid technical internship stipend & certificate under MeitY mentors",
    requiredDocs: ["College / University ID", "Aadhaar e-KYC", "Academic Transcript", "Bank Account"],
    criteria: { minAge: 18, maxAge: 30, studentOrEducated: true, needsAadhaar: true, needsBank: true },
  },
  {
    id: "SCH-010",
    name: "Soil Health Card Scheme",
    department: "Ministry of Agriculture",
    category: "Agriculture",
    benefit: "Free soil testing and crop-specific nutrient advisory",
    requiredDocs: ["Address / District Registration", "Farmer Basic Details"],
    criteria: { needsAddress: true, occupationKeywords: ["farm", "agri", "kisan"] },
  },
];

export const TOOL_SCHEMAS_DESCRIPTION = `Available Tools (emit ONLY when the user asks for an action, form/profile fill from documents or text, scheme application, data transfer, or needs clarification before acting):
1. update_profile({ "fields": { "basic"?: { "fullName"?, "dob"?, "gender"?, "email"?, "mobile"?, "domicile"?, "preferredLanguage"? }, "identity"?: { "docNumber"?, "panNumber"? }, "address"?: { "line1"?, "district"?, "state"?, "pincode"? }, "bank"?: { "bankName"?, "ifsc"?, "accountNumber"? }, "education"?: { "highestQualification"?, "institution"?, "passingYear"? }, "employment"?: { "jobRole"?, "annualIncome"?, "status"? }, "family"?: { "fatherName"?, "motherName"? } } })
2. fill_form({ "formId": "citizen_profile | SCH-001..SCH-010 | site_e", "fields": { ...same structure... } })
3. apply_scheme({ "schemeId": "SCH-001..SCH-010", "fields"?: { ...optional profile/application fields... } })
4. transfer_data({ "from": "Site A", "to": "health | education | revenue | utility | Site B | Site C | Site D", "fields": ["basic", "identity", "address", "education", "employment", "bank", "documents", "schemes"] })
5. ask_clarification({ "question": "one short single clarifying question" })`;

const ALLOWED_TOOLS = new Set([
  "update_profile",
  "fill_form",
  "apply_scheme",
  "transfer_data",
  "ask_clarification",
]);

const VALID_SCOPES = new Set([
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
]);

function flattenAndNormalizeFields(rawFields = {}) {
  const out = {
    basic: {},
    identity: {},
    address: {},
    bank: {},
    education: {},
    employment: {},
    family: {},
  };

  if (!rawFields || typeof rawFields !== "object") return out;

  // Merge nested canonical sections first
  for (const sec of Object.keys(out)) {
    if (rawFields[sec] && typeof rawFields[sec] === "object") {
      Object.assign(out[sec], rawFields[sec]);
    }
  }
  if (rawFields.personalDetails && typeof rawFields.personalDetails === "object") {
    Object.assign(out.basic, rawFields.personalDetails);
  }
  if (rawFields.contactDetails && typeof rawFields.contactDetails === "object") {
    Object.assign(out.address, rawFields.contactDetails);
  }
  if (rawFields.identityDetails && typeof rawFields.identityDetails === "object") {
    Object.assign(out.identity, rawFields.identityDetails);
  }
  if (rawFields.bankDetails && typeof rawFields.bankDetails === "object") {
    Object.assign(out.bank, rawFields.bankDetails);
  }
  if (rawFields.educationEmployment && typeof rawFields.educationEmployment === "object") {
    Object.assign(out.education, rawFields.educationEmployment);
    Object.assign(out.employment, rawFields.educationEmployment);
  }
  if (rawFields.familyDetails && typeof rawFields.familyDetails === "object") {
    Object.assign(out.family, rawFields.familyDetails);
  }

  // Flat alias mapping (handles LLM outputs that pass flat keys like { fullName, bankName, ifsc })
  const flatMap = {
    fullName: ["basic", "fullName"],
    name: ["basic", "fullName"],
    dob: ["basic", "dob"],
    gender: ["basic", "gender"],
    email: ["basic", "email"],
    officialEmail: ["basic", "email"],
    mobile: ["basic", "mobile"],
    phone: ["basic", "mobile"],
    phoneNumber: ["basic", "mobile"],
    domicile: ["basic", "domicile"],
    preferredLanguage: ["basic", "preferredLanguage"],
    aadhaar: ["identity", "docNumber"],
    aadhaarNumber: ["identity", "docNumber"],
    docNumber: ["identity", "docNumber"],
    pan: ["identity", "panNumber"],
    panNumber: ["identity", "panNumber"],
    line1: ["address", "line1"],
    addressLine: ["address", "line1"],
    street: ["address", "line1"],
    district: ["address", "district"],
    city: ["address", "district"],
    state: ["address", "state"],
    pincode: ["address", "pincode"],
    pin: ["address", "pincode"],
    bankName: ["bank", "bankName"],
    bank: ["bank", "bankName"],
    ifsc: ["bank", "ifsc"],
    ifscCode: ["bank", "ifsc"],
    accountNumber: ["bank", "accountNumber"],
    accountHolder: ["bank", "accountHolder"],
    highestQualification: ["education", "highestQualification"],
    qualification: ["education", "highestQualification"],
    education: ["education", "highestQualification"],
    institution: ["education", "institution"],
    collegeName: ["education", "institution"],
    passingYear: ["education", "passingYear"],
    occupation: ["employment", "jobRole"],
    jobRole: ["employment", "jobRole"],
    employer: ["employment", "organization"],
    organization: ["employment", "organization"],
    annualIncome: ["employment", "annualIncome"],
    income: ["employment", "annualIncome"],
    fatherName: ["family", "fatherName"],
    motherName: ["family", "motherName"],
  };

  for (const [k, [sec, targetKey]] of Object.entries(flatMap)) {
    const val = rawFields[k];
    if (val !== undefined && val !== null && typeof val !== "object" && String(val).trim() !== "") {
      out[sec][targetKey] = String(val).trim();
    }
  }

  // Also map nested alias names inside sections
  if (out.basic.name && !out.basic.fullName) {
    out.basic.fullName = String(out.basic.name).trim();
    delete out.basic.name;
  }
  if (out.basic.officialEmail && !out.basic.email) {
    out.basic.email = String(out.basic.officialEmail).trim();
  }
  if (out.address.phoneNumber && !out.basic.mobile) {
    out.basic.mobile = String(out.address.phoneNumber).trim();
  }
  if (out.identity.aadhaarNumber && !out.identity.docNumber) {
    out.identity.docNumber = String(out.identity.aadhaarNumber).trim();
  }
  if (out.identity.pan && !out.identity.panNumber) {
    out.identity.panNumber = String(out.identity.pan).trim();
  }
  if (out.bank.ifscCode && !out.bank.ifsc) {
    out.bank.ifsc = String(out.bank.ifscCode).trim();
  }

  for (const sec of Object.keys(out)) {
    for (const [k, v] of Object.entries(out[sec])) {
      if (v === undefined || v === null || String(v).trim() === "") {
        delete out[sec][k];
      }
    }
    if (Object.keys(out[sec]).length === 0) delete out[sec];
  }
  return out;
}

/**
 * Normalizes LLM + document patch, forces explicit typed overrides to win, and validates formats.
 */
export function normalizeAndValidateToolFields(rawFields = {}, explicitUserOverrides = {}) {
  const basePatch = flattenAndNormalizeFields(rawFields);
  const overridePatch = flattenAndNormalizeFields(explicitUserOverrides);

  const merged = { ...basePatch };
  for (const [sec, fields] of Object.entries(overridePatch)) {
    merged[sec] = { ...(merged[sec] || {}), ...fields };
  }

  const validationErrors = [];
  const updatedKeys = [];

  if (merged.basic?.email) {
    const email = String(merged.basic.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      validationErrors.push(`Invalid email format: "${email}"`);
      delete merged.basic.email;
    } else {
      merged.basic.email = email;
    }
  }

  if (merged.basic?.mobile) {
    const digits = String(merged.basic.mobile).replace(/\D/g, "").slice(-10);
    if (!/^[6-9]\d{9}$/.test(digits)) {
      validationErrors.push(`Mobile must be a valid 10-digit Indian number starting with 6–9 (got "${merged.basic.mobile}")`);
      delete merged.basic.mobile;
    } else {
      merged.basic.mobile = digits;
    }
  }

  if (merged.identity?.docNumber) {
    const digits = String(merged.identity.docNumber).replace(/\D/g, "");
    if (!/^\d{12}$/.test(digits) || !isValidAadhaarVerhoeff(digits)) {
      validationErrors.push("Aadhaar number failed 12-digit Verhoeff checksum validation.");
      delete merged.identity.docNumber;
    } else {
      merged.identity.docNumber = digits;
      merged.identity.docType = "Aadhaar";
      merged.identity.verified = true;
    }
  }

  if (merged.identity?.panNumber) {
    const pan = String(merged.identity.panNumber).trim().toUpperCase();
    if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) {
      validationErrors.push(`Invalid PAN format "${pan}" (expected ABCDE1234F).`);
      delete merged.identity.panNumber;
    } else {
      merged.identity.panNumber = pan;
    }
  }

  if (merged.address?.pincode) {
    const pin = String(merged.address.pincode).replace(/\D/g, "");
    if (!/^\d{6}$/.test(pin)) {
      validationErrors.push(`Invalid 6-digit PIN code "${merged.address.pincode}".`);
      delete merged.address.pincode;
    } else {
      merged.address.pincode = pin;
    }
  }

  if (merged.bank?.ifsc) {
    const ifsc = String(merged.bank.ifsc).trim().toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      validationErrors.push(`Invalid IFSC code "${ifsc}" (expected 11 chars like SBIN0000454).`);
      delete merged.bank.ifsc;
    } else {
      merged.bank.ifsc = ifsc;
    }
  }

  if (merged.bank?.accountNumber) {
    const acct = String(merged.bank.accountNumber).replace(/[\s-]/g, "");
    if (!/^\d{6,20}$/.test(acct)) {
      validationErrors.push("Bank account number must be 6 to 20 digits.");
      delete merged.bank.accountNumber;
    } else {
      merged.bank.accountNumber = acct;
    }
  }

  for (const [sec, fields] of Object.entries(merged)) {
    const entries = Object.keys(fields);
    if (entries.length === 0) {
      delete merged[sec];
    } else {
      entries.forEach((k) => updatedKeys.push(`${sec}.${k}`));
    }
  }

  return {
    ok: validationErrors.length === 0 && updatedKeys.length > 0,
    patch: merged,
    updatedKeys,
    validationErrors,
  };
}

export function resolveSchemeReference(schemeRef = "") {
  const q = String(schemeRef || "").trim().toLowerCase();
  if (!q) return null;

  const byId = SCHEMES_CATALOG.find((s) => s.id.toLowerCase() === q);
  if (byId) return byId;

  const aliasRules = [
    ["SCH-001", /\bpm[- ]?kisan\b/i],
    ["SCH-002", /\b(ayushman|pm[- ]?jay)\b/i],
    ["SCH-003", /\bstand ?up india\b/i],
    ["SCH-004", /\b(pmay|awas)\b/i],
    ["SCH-005", /\batal pension\b/i],
    ["SCH-006", /\bsukanya\b/i],
    ["SCH-007", /\b(shram yogi|maandhan)\b/i],
    ["SCH-008", /\b(kcc|kisan credit)\b/i],
    ["SCH-009", /\b(digital india|internship)\b/i],
    ["SCH-010", /\bsoil health\b/i],
  ];
  for (const [id, re] of aliasRules) {
    if (re.test(q)) return SCHEMES_CATALOG.find((s) => s.id === id) || null;
  }

  return (
    SCHEMES_CATALOG.find(
      (s) => s.name.toLowerCase().includes(q) || q.includes(s.name.toLowerCase()),
    ) || null
  );
}

export function resolveDepartmentTarget(to = "") {
  const s = String(to || "").trim().toLowerCase();
  if (!s) return null;
  if (/\b(site\s*b|scholar|education|edu|college|university|internship)\b/i.test(s)) {
    return { id: "education", name: "Department of Higher Education & Scholarships (Site B)" };
  }
  if (/\b(site\s*c|revenue|land|kisan|agri|income|domicile)\b/i.test(s)) {
    return { id: "revenue", name: "Revenue, Land & Citizen Income Directorate (Site C)" };
  }
  if (/\b(health|ayushman|medical|hospital|mohfw)\b/i.test(s)) {
    return { id: "health", name: "Ministry of Health & Family Welfare" };
  }
  if (/\b(site\s*d|utility|transport|aadhaar|uidai|sso|citizen)\b/i.test(s)) {
    return { id: "utility", name: "Unified Civic Utility & SSO Portal (Site D)" };
  }
  return null;
}

async function applyProfilePatchToPostgres({ uid, user, patch, req }) {
  const existing = (await getCitizenBundle(uid, req)) || {};
  const pd = {
    ...(existing.personalDetails || {}),
    ...(patch.basic || {}),
    ...(patch.basic?.email ? { officialEmail: patch.basic.email } : {}),
  };
  const cd = {
    ...(existing.contactDetails || {}),
    ...(patch.address || {}),
    ...(patch.address?.line1 ? { address: patch.address.line1 } : {}),
    ...(patch.basic?.mobile ? { phoneNumber: patch.basic.mobile } : {}),
  };
  const idd = {
    ...(existing.identityDetails || {}),
    ...(patch.identity || {}),
    ...(patch.identity?.docNumber ? { aadhaarNumber: patch.identity.docNumber, aadhaarVerified: true } : {}),
  };
  const ee = {
    ...(existing.educationEmployment || {}),
    ...(patch.education || {}),
    ...(patch.employment || {}),
  };
  const bank = {
    ...(existing.bankDetails || {}),
    ...(patch.bank || {}),
  };
  if (bank.bankName && bank.ifsc) bank.verified = true;
  const fam = {
    ...(existing.familyDetails || {}),
    ...(patch.family || {}),
  };

  const fullName =
    pd.fullName ||
    existing.fullName ||
    user?.name ||
    "";
  const email = String(pd.officialEmail || pd.email || existing.email || user?.email || "").toLowerCase();
  const aadhaarMask =
    maskAadhaar(idd.docNumber || idd.aadhaarNumber) ||
    existing.aadhaarMask ||
    "";

  const quality = runDataQualityChecks({
    fullName,
    email,
    personalDetails: pd,
    contactDetails: cd,
    identityDetails: idd,
    educationEmployment: ee,
    bankDetails: bank,
    familyDetails: fam,
    aadhaarMask,
  });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const uRes = await client.query("SELECT user_meta FROM users WHERE uid = $1", [uid]);
    const prevMeta = uRes.rows[0]?.user_meta || {};
    const nextMeta = {
      ...prevMeta,
      ...(aadhaarMask ? { aadhaarMask } : {}),
      lastAiProfilePatchAt: Date.now(),
    };

    await client.query(
      `INSERT INTO users (uid, email, name, display_name, role, user_meta, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,NOW())
       ON CONFLICT (uid) DO UPDATE SET
         email = CASE WHEN EXCLUDED.email <> '' THEN EXCLUDED.email ELSE users.email END,
         name = CASE WHEN EXCLUDED.name <> '' THEN EXCLUDED.name ELSE users.name END,
         display_name = CASE WHEN EXCLUDED.display_name <> '' THEN EXCLUDED.display_name ELSE users.display_name END,
         user_meta = $6::jsonb,
         updated_at = NOW()`,
      [uid, email, fullName || "Citizen", fullName || "Citizen", user?.role || "citizen", JSON.stringify(nextMeta)],
    );

    await client.query(
      `INSERT INTO citizen_profiles (
         uid, email, full_name, personal_details, contact_details,
         identity_details, education_employment, bank_details, family_details,
         quality_score, quality_issues, aadhaar_mask, updated_at
       ) VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6::jsonb,$7::jsonb,$8::jsonb,$9::jsonb,$10,$11::jsonb,$12,NOW())
       ON CONFLICT (uid) DO UPDATE SET
         email = CASE WHEN EXCLUDED.email <> '' THEN EXCLUDED.email ELSE citizen_profiles.email END,
         full_name = CASE WHEN EXCLUDED.full_name <> '' THEN EXCLUDED.full_name ELSE citizen_profiles.full_name END,
         personal_details = EXCLUDED.personal_details,
         contact_details = EXCLUDED.contact_details,
         identity_details = EXCLUDED.identity_details,
         education_employment = EXCLUDED.education_employment,
         bank_details = EXCLUDED.bank_details,
         family_details = EXCLUDED.family_details,
         quality_score = EXCLUDED.quality_score,
         quality_issues = EXCLUDED.quality_issues,
         aadhaar_mask = CASE WHEN EXCLUDED.aadhaar_mask <> '' THEN EXCLUDED.aadhaar_mask ELSE citizen_profiles.aadhaar_mask END,
         updated_at = NOW()`,
      [
        uid,
        email,
        fullName,
        JSON.stringify(pd),
        JSON.stringify(cd),
        JSON.stringify(idd),
        JSON.stringify(ee),
        JSON.stringify(bank),
        JSON.stringify(fam),
        quality.score,
        JSON.stringify(quality.issues),
        aadhaarMask,
      ],
    );

    await client.query(
      `INSERT INTO citizen_events (id, uid, type, title, body, tone, status)
       VALUES ($1,$2,'profile-saved','AI updated Citizen Profile',$3,'green','Completed')`,
      [
        `EVT-${crypto.randomBytes(3).toString("hex")}`,
        uid,
        `PRAAMAN AI updated ${Object.keys(patch).join(", ")} cleanly in PostgreSQL.`,
      ],
    );
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  await appendAuditLog({
    actor: fullName || user?.email || uid,
    actorUid: uid,
    actorRole: user?.role || "citizen",
    action: "AI Tool: update_profile",
    target: "Citizen Master Profile",
    whatChanged: `Updated validated sections (${Object.keys(patch).join(", ")}); DQ ${quality.score}%`,
    severity: "Info",
  }).catch(() => {});

  const refreshed = await getCitizenBundle(uid, req);
  broadcastSse("profile-updated", { uid, qualityScore: quality.score, updatedAt: new Date().toISOString() }, uid);
  return { quality, refreshedBundle: refreshed };
}

async function createSchemeApplicationInPostgres({ uid, user, scheme, req }) {
  const bundle = (await getCitizenBundle(uid, req)) || {};
  const countRes = await pool.query("SELECT count(*)::int AS cnt FROM applications WHERE citizen_uid = $1", [uid]);
  const nextNum = 1001 + Number(countRes.rows[0]?.cnt || 0);
  const appId = `APP-2026-${nextNum}-${crypto.randomBytes(1).toString("hex").toUpperCase()}`;
  const nowIso = new Date().toISOString();

  const steps = [
    { label: "Submitted", done: true, at: nowIso },
    { label: "Document Verification", done: false },
    { label: "Field Review", done: false },
    { label: "Final Approval", done: false },
  ];
  const citizenName =
    bundle.personalDetails?.fullName ||
    bundle.fullName ||
    user?.name ||
    "Citizen";
  const aadhaarMask = bundle.aadhaarMask || "";
  const district = bundle.contactDetails?.district || "";
  const remarks = `Submitted via PRAAMAN AI Assistant for ${scheme.name}.`;

  await pool.query(
    `INSERT INTO applications (
       app_id, citizen_uid, citizen_name, scheme_id, scheme_name, department,
       aadhaar_mask, district, amount, status, current_step, total_steps, steps,
       remarks, review_history, dpdp_scope, payload, sla_hours, submitted_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Pending',1,$10,$11::jsonb,$12,$13::jsonb,$14::jsonb,$15::jsonb,72,NOW(),NOW())`,
    [
      appId,
      uid,
      citizenName,
      scheme.id,
      scheme.name,
      scheme.department,
      aadhaarMask,
      district,
      scheme.benefit,
      steps.length,
      JSON.stringify(steps),
      remarks,
      JSON.stringify([{ at: nowIso, event: "Submitted via AI Tool Calling" }]),
      JSON.stringify(["basic", "identity", "address", "bank"]),
      JSON.stringify({ schemeId: scheme.id, schemeName: scheme.name, viaAiTool: true }),
    ],
  );

  await pool.query(
    `INSERT INTO citizen_schemes (uid, id, scheme_name, department, category, status, benefit, reference_id, updated_at)
     VALUES ($1,$2,$3,$4,$5,'Pending',$6,$7,NOW())
     ON CONFLICT (uid, id) DO UPDATE SET status = 'Pending', reference_id = EXCLUDED.reference_id, updated_at = NOW()`,
    [uid, scheme.id, scheme.name, scheme.department, scheme.category || "Welfare", scheme.benefit, appId],
  );

  await Promise.all([
    pool.query(
      `INSERT INTO citizen_events (id, uid, type, title, body, tone, department, status)
       VALUES ($1,$2,'application-submitted','AI submitted scheme application',$3,'blue',$4,'Completed')`,
      [`EVT-${crypto.randomBytes(3).toString("hex")}`, uid, `${scheme.name} (${appId}) submitted via AI Assistant.`, scheme.department],
    ),
    appendAuditLog({
      actor: citizenName,
      actorUid: uid,
      actorRole: user?.role || "citizen",
      action: `AI Tool: apply_scheme ${appId} (${scheme.id})`,
      target: "Applications",
      whatChanged: `Submitted ${scheme.name}`,
      severity: "Info",
    }),
  ]).catch(() => {});

  const application = {
    id: appId,
    appId,
    uid,
    citizenUid: uid,
    citizenName,
    schemeId: scheme.id,
    schemeName: scheme.name,
    department: scheme.department,
    aadhaarMask,
    district,
    amount: scheme.benefit,
    status: "Pending",
    currentStep: 1,
    totalSteps: steps.length,
    steps,
    remarks,
    dateApplied: nowIso,
    timestamp: nowIso,
  };
  broadcastSse("application-updated", application, uid);
  return application;
}

/**
 * Validates and executes LLM-proposed tool calls server-side before returning verified tool results.
 * Never runs raw/unvalidated LLM arguments blindly.
 */
export async function validateAndExecuteToolCalls({
  toolCalls = [],
  req = null,
  authedUser = null,
  explicitUserOverrides = {},
} = {}) {
  const results = [];
  const safeCalls = Array.isArray(toolCalls) ? toolCalls.slice(0, 4) : [];

  for (const call of safeCalls) {
    const name = String(call?.name || "").trim();
    const args = call?.arguments && typeof call.arguments === "object" ? call.arguments : {};

    if (!ALLOWED_TOOLS.has(name)) {
      results.push({
        tool: name || "unknown",
        ok: false,
        error: `Rejected unsupported tool "${name}".`,
      });
      continue;
    }

    if (name === "ask_clarification") {
      const q = String(args.question || "").trim();
      results.push({
        tool: "ask_clarification",
        ok: true,
        question: q || "Could you clarify which details or scheme you would like me to update?",
        stopExecution: true,
      });
      break;
    }

    // Mutating tools strictly require verified Firebase user ownership
    if (!authedUser?.uid) {
      results.push({
        tool: name,
        ok: false,
        authRequired: true,
        error: "You must be signed in before PRAAMAN AI can save profile updates, submit scheme applications, or transfer data.",
      });
      continue;
    }

    if (name === "update_profile" || name === "fill_form") {
      const validation = normalizeAndValidateToolFields(
        args.fields || {},
        explicitUserOverrides,
      );

      if (validation.validationErrors.length > 0 && validation.updatedKeys.length === 0) {
        results.push({
          tool: name,
          ok: false,
          validationErrors: validation.validationErrors,
          error: `Validation failed: ${validation.validationErrors.join(" ")}`,
        });
        continue;
      }

      if (validation.updatedKeys.length === 0) {
        results.push({
          tool: name,
          ok: false,
          error: "No valid profile or form fields were provided to update.",
        });
        continue;
      }

      try {
        const saved = await applyProfilePatchToPostgres({
          uid: authedUser.uid,
          user: authedUser,
          patch: validation.patch,
          req,
        });
        results.push({
          tool: name,
          ok: true,
          formId: args.formId || "citizen_profile",
          updatedFields: validation.updatedKeys,
          validationWarnings: validation.validationErrors,
          qualityScore: saved.quality.score,
          appliedPatch: validation.patch,
        });
      } catch (err) {
        results.push({
          tool: name,
          ok: false,
          error: `Database save failed: ${err?.message || "Unknown error"}`,
        });
      }
    } else if (name === "apply_scheme") {
      const scheme = resolveSchemeReference(args.schemeId || args.schemeName);
      if (!scheme) {
        results.push({
          tool: "apply_scheme",
          ok: false,
          error: `Unknown scheme "${args.schemeId || ""}". Supported IDs: SCH-001 through SCH-010.`,
        });
        continue;
      }

      // If optional extra fields came with apply_scheme, validate & save them first
      if (args.fields && typeof args.fields === "object" && Object.keys(args.fields).length > 0) {
        const validation = normalizeAndValidateToolFields(args.fields, explicitUserOverrides);
        if (validation.validationErrors.length > 0) {
          results.push({
            tool: "apply_scheme",
            ok: false,
            validationErrors: validation.validationErrors,
            error: `Cannot apply to ${scheme.name}: ${validation.validationErrors.join(" ")}`,
          });
          continue;
        }
        if (validation.updatedKeys.length > 0) {
          await applyProfilePatchToPostgres({
            uid: authedUser.uid,
            user: authedUser,
            patch: validation.patch,
            req,
          });
        }
      }

      try {
        const created = await createSchemeApplicationInPostgres({
          uid: authedUser.uid,
          user: authedUser,
          scheme,
          req,
        });
        results.push({
          tool: "apply_scheme",
          ok: true,
          schemeId: scheme.id,
          schemeName: scheme.name,
          appId: created.appId,
          status: created.status,
          application: created,
        });
      } catch (err) {
        results.push({
          tool: "apply_scheme",
          ok: false,
          error: `Application submission failed: ${err?.message || "Unknown error"}`,
        });
      }
    } else if (name === "transfer_data") {
      const dept = resolveDepartmentTarget(args.to || args.departmentId);
      if (!dept) {
        results.push({
          tool: "transfer_data",
          ok: false,
          error: `Target portal/department "${args.to || ""}" not recognized. Use Site B (Education), Site C (Revenue), Health, or Site D (Utility).`,
        });
        continue;
      }

      const rawScopes = Array.isArray(args.fields) && args.fields.length > 0
        ? args.fields
        : ["basic", "identity", "address", "education", "bank"];
      const safeScopes = rawScopes
        .map((s) => String(s).trim().toLowerCase())
        .filter((s) => VALID_SCOPES.has(s));

      if (safeScopes.length === 0) {
        results.push({
          tool: "transfer_data",
          ok: false,
          error: "No valid DPDP scopes specified for data transfer.",
        });
        continue;
      }

      try {
        // Ensure citizen consent record is logged cleanly first
        const consentId = `CON-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
        await pool.query(
          `INSERT INTO citizen_consents (id, uid, dept, purpose, fields, duration_days, status, granted_at)
           VALUES ($1,$2,$3,'AI Assistant DPDP-Verified Data Transfer',$4::jsonb,90,'Active',NOW())`,
          [consentId, authedUser.uid, dept.name, JSON.stringify(safeScopes)],
        );

        const transferReq = {
          user: authedUser,
          headers: req?.headers || {},
          protocol: req?.protocol || "https",
          get: req?.get ? req.get.bind(req) : () => "",
          body: {
            citizenUid: authedUser.uid,
            citizenName: authedUser.name || "Citizen",
            departmentId: dept.id,
            departmentName: dept.name,
            sourcePortal: String(args.from || "Site A · PRAAMAN Interoperability Hub"),
            requestedScopes: safeScopes,
            direction: "push",
          },
        };
        const record = await executeTransferPipeline(transferReq, "push");
        results.push({
          tool: "transfer_data",
          ok: true,
          transferId: record.transferId,
          departmentId: dept.id,
          departmentName: dept.name,
          allowedFields: record.allowedFields,
          blockedFields: record.blockedFields,
          signature: record.signature,
          transfer: record,
        });
      } catch (err) {
        results.push({
          tool: "transfer_data",
          ok: false,
          error: `Transfer blocked/failed: ${err?.message || "Unknown error"}`,
        });
      }
    }
  }

  return results;
}
