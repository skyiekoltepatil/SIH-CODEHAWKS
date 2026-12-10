import { pool } from "./db.js";
import { getPublicBaseUrl, signDocumentUrl } from "./interoperability.js";

const sseClients = new Map(); // res -> { uid, channel }

export function registerSseClient(res, meta = {}) {
  sseClients.set(res, meta);
  return () => sseClients.delete(res);
}

export function broadcastSse(eventName, payload, targetUid = null) {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const [res, meta] of sseClients.entries()) {
    if (targetUid && meta.uid && meta.uid !== targetUid && meta.channel !== "global") {
      continue;
    }
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

export function formatDocumentRow(row, req) {
  const baseUrl = getPublicBaseUrl(req);
  const hasBinary = Boolean(row.file_bytes || row.object_key);
  const url = hasBinary
    ? signDocumentUrl(row.id, baseUrl)
    : row.external_url || "";
  return {
    id: row.id,
    name: row.file_name,
    label: row.label,
    docName: row.label,
    docType: row.label,
    mimeType: row.mime_type,
    size: Number(row.size_bytes || 0),
    sizeBytes: Number(row.size_bytes || 0),
    url,
    docNumber: row.doc_number || "",
    sha256: row.sha256 || "",
    verified: Boolean(row.verified),
    status: row.status || "Uploaded",
    storage: hasBinary ? "docker-postgres" : "external",
    uploadedAt: row.uploaded_at
      ? new Date(row.uploaded_at).toISOString()
      : new Date().toISOString(),
  };
}

export function formatSchemeRow(row) {
  return {
    id: row.id,
    schemeName: row.scheme_name,
    name: row.scheme_name,
    department: row.department || "",
    category: row.category || "",
    status: row.status || "Active",
    benefit: row.benefit || "",
    referenceId: row.reference_id || "",
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : "",
  };
}

export function formatTransferRow(row) {
  return {
    id: row.transfer_id,
    transferId: row.transfer_id,
    citizenUid: row.citizen_uid,
    citizenName: row.citizen_name,
    sourcePortal: row.source_portal,
    targetDepartmentId: row.target_department_id,
    targetDepartmentName: row.target_department_name,
    apiKeyId: row.api_key_id,
    apiKeyPrefix: row.api_key_prefix,
    consentToken: row.consent_token,
    allowedFields: Array.isArray(row.allowed_fields) ? row.allowed_fields : [],
    blockedFields: Array.isArray(row.blocked_fields) ? row.blocked_fields : [],
    payloadPreview: row.payload_preview || {},
    signature: row.signature || "",
    direction: row.direction || "push",
    protocol: row.connector_protocol || "praaman.exchange.v1",
    latencyMs: Number(row.latency_ms || 18),
    status: row.status || "Completed",
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : "",
    updatedAt: row.created_at ? new Date(row.created_at).toISOString() : "",
  };
}

export async function getCitizenBundle(uid, req) {
  const [
    userRes,
    profileRes,
    docsRes,
    schemesRes,
    appsRes,
    consentsRes,
    transfersRes,
    eventsRes,
    adminRes,
    officerRes,
  ] = await Promise.all([
    pool.query("SELECT * FROM users WHERE uid = $1", [uid]),
    pool.query("SELECT * FROM citizen_profiles WHERE uid = $1", [uid]),
    pool.query(
      "SELECT id, uid, label, file_name, mime_type, size_bytes, (file_bytes IS NOT NULL) AS has_bytes, object_key, external_url, doc_number, sha256, verified, status, uploaded_at FROM citizen_documents WHERE uid = $1 ORDER BY uploaded_at DESC",
      [uid],
    ),
    pool.query(
      "SELECT * FROM citizen_schemes WHERE uid = $1 ORDER BY updated_at DESC",
      [uid],
    ),
    pool.query(
      "SELECT * FROM applications WHERE citizen_uid = $1 ORDER BY submitted_at DESC",
      [uid],
    ),
    pool.query(
      "SELECT * FROM citizen_consents WHERE uid = $1 ORDER BY granted_at DESC",
      [uid],
    ),
    pool.query(
      "SELECT * FROM department_transfers WHERE citizen_uid = $1 ORDER BY created_at DESC LIMIT 30",
      [uid],
    ),
    pool.query(
      "SELECT * FROM citizen_events WHERE uid = $1 ORDER BY created_at DESC LIMIT 50",
      [uid],
    ),
    pool.query("SELECT * FROM admins WHERE id = $1 OR uid = $1 LIMIT 1", [uid]),
    pool.query("SELECT * FROM officers WHERE id = $1 OR uid = $1 LIMIT 1", [uid]),
  ]);

  const userRow = userRes.rows[0] || null;
  const profileRow = profileRes.rows[0] || null;
  const adminRow = adminRes.rows[0] || null;
  const officerRow = officerRes.rows[0] || null;
  const baseUrl = getPublicBaseUrl(req);

  const documents = docsRes.rows.map((row) => {
    const hasBinary = Boolean(row.has_bytes || row.object_key);
    return {
      id: row.id,
      name: row.file_name,
      label: row.label,
      docName: row.label,
      docType: row.label,
      mimeType: row.mime_type,
      size: Number(row.size_bytes || 0),
      sizeBytes: Number(row.size_bytes || 0),
      url: hasBinary ? signDocumentUrl(row.id, baseUrl) : row.external_url || "",
      docNumber: row.doc_number || "",
      sha256: row.sha256 || "",
      verified: Boolean(row.verified),
      status: row.status || "Uploaded",
      storage: hasBinary ? "docker-postgres" : "external",
      uploadedAt: row.uploaded_at ? new Date(row.uploaded_at).toISOString() : "",
    };
  });

  const schemes = schemesRes.rows.map(formatSchemeRow);
  const applications = appsRes.rows.map((r) => ({
    id: r.app_id,
    appId: r.app_id,
    uid: r.citizen_uid,
    citizenUid: r.citizen_uid,
    citizenName: r.citizen_name,
    schemeId: r.scheme_id,
    schemeName: r.scheme_name,
    department: r.department,
    status: r.status,
    currentStep: r.current_step,
    totalSteps: r.total_steps,
    steps: r.steps || [],
    remarks: r.remarks || "",
    desc: r.remarks || "",
    reviewedBy: r.reviewed_by || "",
    reviewHistory: r.review_history || [],
    dpdpScope: r.dpdp_scope || [],
    slaHours: r.sla_hours || 72,
    ...(r.payload || {}),
    dateApplied: r.submitted_at ? new Date(r.submitted_at).toISOString() : "",
    timestamp: r.updated_at ? new Date(r.updated_at).toISOString() : "",
  }));

  const consents = consentsRes.rows.map((r) => ({
    id: r.id,
    uid: r.uid,
    dept: r.dept,
    purpose: r.purpose,
    fields: r.fields || [],
    durationDays: r.duration_days,
    status: r.status,
    grantedAt: r.granted_at ? new Date(r.granted_at).toISOString() : "",
    revokedAt: r.revoked_at ? new Date(r.revoked_at).toISOString() : null,
  }));

  const transfers = transfersRes.rows.map(formatTransferRow);
  const events = eventsRes.rows.map((e) => ({
    id: e.id,
    uid: e.uid,
    type: e.type,
    title: e.title,
    body: e.body,
    tone: e.tone,
    department: e.department,
    departmentId: e.department_id,
    requested: e.requested,
    purpose: e.purpose,
    status: e.status,
    read: Boolean(e.read),
    createdAt: e.created_at ? new Date(e.created_at).toISOString() : "",
  }));

  if (!userRow && !profileRow && documents.length === 0 && schemes.length === 0 && applications.length === 0) {
    const dirRow = adminRow || officerRow;
    if (!dirRow) {
      return null;
    }
    const dirRole = adminRow ? "admin" : "officer";
    return {
      exists: true,
      uid,
      email: dirRow.email || "",
      name: dirRow.name || "",
      fullName: dirRow.name || "",
      role: dirRole,
      authMethod: "Firebase Auth (Directory)",
      photoURL: "",
      userMeta: {},
      personalDetails: {
        fullName: dirRow.name || "",
        officialEmail: dirRow.email || "",
        mobile: dirRow.mobile || "",
      },
      contactDetails: {
        phoneNumber: dirRow.mobile || "",
      },
      identityDetails: {},
      educationEmployment: {
        employer: dirRow.department || "",
        occupation: dirRow.designation || "",
      },
      bankDetails: {},
      familyDetails: {},
      citizenProfile: null,
      rawProfile: {},
      qualityScore: 40,
      qualityIssues: [],
      digilockerLinked: false,
      aadhaarMask: "",
      isProfileLocked: false,
      documents,
      schemes,
      applications,
      consents,
      transfers,
      events,
      updatedAt: dirRow.updated_at ? new Date(dirRow.updated_at).toISOString() : new Date().toISOString(),
    };
  }

  return {
    exists: true,
    uid,
    email: profileRow?.email || userRow?.email || "",
    name: profileRow?.full_name || userRow?.name || userRow?.display_name || "",
    fullName: profileRow?.full_name || userRow?.name || "",
    role: userRow?.role || "citizen",
    authMethod: userRow?.auth_method || "Email & Password",
    photoURL: userRow?.photo_url || "",
    userMeta: userRow?.user_meta || {},
    personalDetails: profileRow?.personal_details || userRow?.user_meta?.personalDetails || {},
    contactDetails: profileRow?.contact_details || userRow?.user_meta?.contactDetails || {},
    identityDetails: profileRow?.identity_details || userRow?.user_meta?.identityDetails || {},
    educationEmployment: profileRow?.education_employment || userRow?.user_meta?.educationDetails || {},
    bankDetails: profileRow?.bank_details || {},
    familyDetails: profileRow?.family_details || {},
    citizenProfile: userRow?.user_meta?.citizenProfile || profileRow?.raw_profile || null,
    rawProfile: profileRow?.raw_profile || {},
    qualityScore: Number(profileRow?.quality_score || 0),
    qualityIssues: profileRow?.quality_issues || [],
    digilockerLinked: Boolean(profileRow?.digilocker_linked || userRow?.user_meta?.digilockerLinked),
    aadhaarMask: profileRow?.aadhaar_mask || userRow?.user_meta?.aadhaarMask || "",
    isProfileLocked: Boolean(profileRow?.is_profile_locked || userRow?.user_meta?.isProfileLocked),
    documents,
    schemes,
    applications,
    consents,
    transfers,
    events,
    updatedAt:
      profileRow?.updated_at
        ? new Date(profileRow.updated_at).toISOString()
        : userRow?.updated_at
          ? new Date(userRow.updated_at).toISOString()
          : new Date().toISOString(),
  };
}
