import pg from "pg";
import { config } from "./config.js";

const { Pool } = pg;

function createPool() {
  if (config.databaseUrl) {
    const useSsl =
      config.databaseSsl ||
      !/localhost|127\.0\.0\.1|postgres/i.test(config.databaseUrl);
    return new Pool({
      connectionString: config.databaseUrl,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    });
  }
  return new Pool({
    host: config.pg.host,
    port: config.pg.port,
    user: config.pg.user,
    password: config.pg.password,
    database: config.pg.database,
  });
}

export const pool = createPool();

export async function checkDbHealth() {
  const started = Date.now();
  const res = await pool.query("SELECT 1 AS ok");
  return {
    ok: res.rows[0]?.ok === 1,
    latencyMs: Date.now() - started,
  };
}

const DEFAULT_CONNECTORS = [
  {
    id: "scholarship",
    code: "NSP-SCH",
    name: "Scholarship Department",
    ministry: "Ministry of Education · NSP Portal (Mock Site B)",
    connectorType: "Event-Driven Push + SSE",
    protocol: "REST JSON / SSE / Webhook",
    endpoint: "/api/middleware/inbox",
    defaultScopes: ["basic", "identity", "education", "employment", "bank", "documents", "schemes"],
    allowedDirections: ["push", "pull"],
  },
  {
    id: "education",
    code: "EDU-CERT",
    name: "Education Department",
    ministry: "Department of Higher Education (Academic Registry)",
    connectorType: "On-Demand API Pull",
    protocol: "REST JSON · praaman.citizen.v1",
    endpoint: "/api/middleware/pull",
    defaultScopes: ["basic", "identity", "education", "documents"],
    allowedDirections: ["push", "pull"],
  },
  {
    id: "health",
    code: "MOHFW-AB",
    name: "Health Department (MoHFW)",
    ministry: "Ministry of Health & Family Welfare (Mock Site D SSO)",
    connectorType: "Federated SSO Consumer",
    protocol: "OIDC / Firebase JWT",
    endpoint: "/api/citizen/me",
    defaultScopes: ["basic", "identity", "address", "family", "documents"],
    allowedDirections: ["push", "pull"],
  },
  {
    id: "revenue",
    code: "REV-EDIST",
    name: "Revenue / Income Department",
    ministry: "State e-District Service Registry (Mock Site C)",
    connectorType: "On-Demand Citizen Pull",
    protocol: "REST JSON / Legacy CSV Adapter",
    endpoint: "/api/connectors/legacy-export",
    defaultScopes: ["basic", "identity", "address", "family", "employment", "bank", "documents", "schemes"],
    allowedDirections: ["push", "pull"],
  },
  {
    id: "utility",
    code: "UTIL-DBT",
    name: "Utility Services Board",
    ministry: "State Electricity & Water Subsidy Bridge",
    connectorType: "Legacy Adapter Bridge",
    protocol: "XML / CSV <-> Canonical JSON",
    endpoint: "/api/connectors/legacy-import",
    defaultScopes: ["basic", "address", "bank"],
    allowedDirections: ["push", "pull"],
  },
  {
    id: "pmkisan",
    code: "AGRI-DBT",
    name: "PM-KISAN (Agriculture Ministry)",
    ministry: "Ministry of Agriculture & Farmers Welfare",
    connectorType: "Event-Driven Push + DBT Sync",
    protocol: "REST JSON · praaman.exchange.v1",
    endpoint: "/api/middleware/transfer",
    defaultScopes: ["basic", "identity", "bank", "land", "address"],
    allowedDirections: ["push", "pull"],
  },
];

const DEFAULT_WORKFLOWS = [
  {
    departmentId: "scholarship",
    departmentName: "Scholarship Department",
    slaHours: 72,
    requiredScopes: ["basic", "education", "bank"],
    stages: [
      { key: "submitted", label: "Submitted", slaHours: 4 },
      { key: "doc_verification", label: "Document Verification", slaHours: 24 },
      { key: "field_review", label: "Institute & Merit Review", slaHours: 24 },
      { key: "final_approval", label: "PFMS / DBT Approval", slaHours: 20 },
    ],
  },
  {
    departmentId: "revenue",
    departmentName: "Revenue / Income Department",
    slaHours: 48,
    requiredScopes: ["basic", "address", "family"],
    stages: [
      { key: "submitted", label: "Submitted", slaHours: 2 },
      { key: "doc_verification", label: "Identity & Residence Check", slaHours: 18 },
      { key: "field_review", label: "Tehsildar Field Review", slaHours: 18 },
      { key: "final_approval", label: "Digitally Signed Certificate", slaHours: 10 },
    ],
  },
  {
    departmentId: "health",
    departmentName: "Health Department (MoHFW)",
    slaHours: 24,
    requiredScopes: ["basic", "identity", "family"],
    stages: [
      { key: "submitted", label: "Submitted", slaHours: 1 },
      { key: "doc_verification", label: "SECC / Aadhaar Verification", slaHours: 8 },
      { key: "field_review", label: "Eligibility Review", slaHours: 9 },
      { key: "final_approval", label: "Golden e-Card Issuance", slaHours: 6 },
    ],
  },
  {
    departmentId: "default",
    departmentName: "Unified Welfare Standard Workflow",
    slaHours: 72,
    requiredScopes: ["basic", "identity", "address"],
    stages: [
      { key: "submitted", label: "Submitted", slaHours: 4 },
      { key: "doc_verification", label: "Document Verification", slaHours: 24 },
      { key: "field_review", label: "Department Officer Review", slaHours: 28 },
      { key: "final_approval", label: "Final Approval", slaHours: 16 },
    ],
  },
];

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  uid TEXT PRIMARY KEY,
  email TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL DEFAULT 'Citizen',
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'citizen',
  auth_method TEXT NOT NULL DEFAULT 'Email & Password',
  photo_url TEXT NOT NULL DEFAULT '',
  account_status TEXT NOT NULL DEFAULT 'Active',
  user_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admins (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  badge_id TEXT NOT NULL DEFAULT 'ADM-ROOT',
  designation TEXT NOT NULL DEFAULT 'Portal Administrator',
  department TEXT NOT NULL DEFAULT 'National Identity Middleware Control Plane',
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  account_status TEXT NOT NULL DEFAULT 'Active',
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS officers (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  officer_id TEXT NOT NULL,
  badge_id TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  mobile TEXT NOT NULL DEFAULT '',
  designation TEXT NOT NULL DEFAULT 'Department Officer',
  department TEXT NOT NULL DEFAULT 'General Administration',
  jurisdiction TEXT NOT NULL DEFAULT 'Statewide',
  assignments JSONB NOT NULL DEFAULT '[]'::jsonb,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  account_status TEXT NOT NULL DEFAULT 'Active',
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS officer_onboarding (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL DEFAULT '',
  officer_id TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  mobile TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT 'Department Verification Cell',
  jurisdiction TEXT NOT NULL DEFAULT 'Statewide',
  role_requested TEXT NOT NULL DEFAULT 'Department Officer',
  status TEXT NOT NULL DEFAULT 'Pending Verification',
  remarks TEXT NOT NULL DEFAULT '',
  history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS citizen_profiles (
  uid TEXT PRIMARY KEY,
  email TEXT NOT NULL DEFAULT '',
  full_name TEXT NOT NULL DEFAULT '',
  personal_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  contact_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  identity_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  education_employment JSONB NOT NULL DEFAULT '{}'::jsonb,
  bank_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  family_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  raw_profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  quality_score INT NOT NULL DEFAULT 0,
  quality_issues JSONB NOT NULL DEFAULT '[]'::jsonb,
  digilocker_linked BOOLEAN NOT NULL DEFAULT FALSE,
  aadhaar_mask TEXT NOT NULL DEFAULT '',
  is_profile_locked BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS citizen_documents (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT 'Document',
  file_name TEXT NOT NULL DEFAULT 'document.bin',
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes BIGINT NOT NULL DEFAULT 0,
  file_bytes BYTEA,
  object_key TEXT NOT NULL DEFAULT '',
  external_url TEXT NOT NULL DEFAULT '',
  doc_number TEXT NOT NULL DEFAULT '',
  sha256 TEXT NOT NULL DEFAULT '',
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'Uploaded',
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS citizen_schemes (
  uid TEXT NOT NULL,
  id TEXT NOT NULL,
  scheme_name TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Active',
  benefit TEXT NOT NULL DEFAULT '',
  reference_id TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (uid, id)
);

CREATE TABLE IF NOT EXISTS applications (
  app_id TEXT PRIMARY KEY,
  citizen_uid TEXT NOT NULL,
  citizen_name TEXT NOT NULL DEFAULT 'Citizen',
  scheme_id TEXT NOT NULL DEFAULT 'SCH-001',
  scheme_name TEXT NOT NULL DEFAULT 'Government Welfare Scheme',
  department TEXT NOT NULL DEFAULT 'Ministry of Electronics & IT',
  aadhaar_mask TEXT NOT NULL DEFAULT '',
  district TEXT NOT NULL DEFAULT '',
  amount TEXT NOT NULL DEFAULT '',
  assigned_officer_uid TEXT NOT NULL DEFAULT 'OFFICER_UID_001',
  assigned_officer_name TEXT NOT NULL DEFAULT 'Department Verifying Officer',
  status TEXT NOT NULL DEFAULT 'Pending',
  current_step INT NOT NULL DEFAULT 1,
  total_steps INT NOT NULL DEFAULT 4,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  remarks TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  review_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  dpdp_scope JSONB NOT NULL DEFAULT '["basic","identity","address"]'::jsonb,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  sla_hours INT NOT NULL DEFAULT 72,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workflow_definitions (
  department_id TEXT PRIMARY KEY,
  department_name TEXT NOT NULL,
  stages JSONB NOT NULL DEFAULT '[]'::jsonb,
  sla_hours INT NOT NULL DEFAULT 72,
  required_scopes JSONB NOT NULL DEFAULT '[]'::jsonb,
  auto_prefill BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT NOT NULL DEFAULT 'System',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS citizen_consents (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  dept TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'Scheme verification',
  fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  duration_days INT NOT NULL DEFAULT 90,
  status TEXT NOT NULL DEFAULT 'Active',
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS department_connectors (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  ministry TEXT NOT NULL DEFAULT '',
  connector_type TEXT NOT NULL DEFAULT 'REST Adapter',
  protocol TEXT NOT NULL DEFAULT 'REST JSON',
  endpoint TEXT NOT NULL DEFAULT '',
  default_scopes JSONB NOT NULL DEFAULT '[]'::jsonb,
  allowed_directions JSONB NOT NULL DEFAULT '["push","pull"]'::jsonb,
  access_policies JSONB NOT NULL DEFAULT '{"requireExplicitConsent":true,"dpdpMinimization":true,"aes256PayloadEncryption":true,"rateLimitPerMin":120}'::jsonb,
  status TEXT NOT NULL DEFAULT 'Connected',
  latency_ms INT NOT NULL DEFAULT 24,
  uptime TEXT NOT NULL DEFAULT '99.98%',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS department_api_keys (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  department_id TEXT NOT NULL,
  department_name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  scopes JSONB NOT NULL DEFAULT '[]'::jsonb,
  allowed_directions JSONB NOT NULL DEFAULT '["push","pull"]'::jsonb,
  rate_limit_per_min INT NOT NULL DEFAULT 120,
  status TEXT NOT NULL DEFAULT 'Active',
  created_by TEXT NOT NULL DEFAULT 'Admin',
  usage_count INT NOT NULL DEFAULT 0,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  saved_secret TEXT NOT NULL DEFAULT ''
);
ALTER TABLE department_api_keys ADD COLUMN IF NOT EXISTS saved_secret TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS department_transfers (
  transfer_id TEXT PRIMARY KEY,
  citizen_uid TEXT NOT NULL DEFAULT '',
  citizen_name TEXT NOT NULL DEFAULT 'Citizen',
  source_portal TEXT NOT NULL DEFAULT 'Site A · PRAAMAN Interoperability Hub',
  target_department_id TEXT NOT NULL,
  target_department_name TEXT NOT NULL,
  api_key_id TEXT NOT NULL DEFAULT 'KEY-BRIDGE',
  api_key_prefix TEXT NOT NULL DEFAULT 'prm_gw_bridge',
  consent_token TEXT NOT NULL DEFAULT '',
  allowed_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  blocked_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  payload_preview JSONB NOT NULL DEFAULT '{}'::jsonb,
  signature TEXT NOT NULL DEFAULT '',
  direction TEXT NOT NULL DEFAULT 'push',
  connector_protocol TEXT NOT NULL DEFAULT 'praaman.exchange.v1',
  latency_ms INT NOT NULL DEFAULT 18,
  status TEXT NOT NULL DEFAULT 'Completed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transfer_exceptions (
  id TEXT PRIMARY KEY,
  transfer_id TEXT NOT NULL DEFAULT '',
  citizen_uid TEXT NOT NULL DEFAULT '',
  department_id TEXT NOT NULL DEFAULT '',
  department_name TEXT NOT NULL DEFAULT '',
  error_code TEXT NOT NULL,
  error_message TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  retry_count INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS grievances (
  id TEXT PRIMARY KEY,
  citizen_uid TEXT NOT NULL DEFAULT '',
  citizen_name TEXT NOT NULL DEFAULT 'Citizen',
  category TEXT NOT NULL DEFAULT 'Interoperability',
  priority TEXT NOT NULL DEFAULT 'Medium',
  subject TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Open',
  sla TEXT NOT NULL DEFAULT '24h SLA',
  officer_note TEXT NOT NULL DEFAULT '',
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS citizen_events (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  title TEXT NOT NULL DEFAULT 'Event',
  body TEXT NOT NULL DEFAULT '',
  tone TEXT NOT NULL DEFAULT 'blue',
  department TEXT NOT NULL DEFAULT '',
  department_id TEXT NOT NULL DEFAULT '',
  requested TEXT NOT NULL DEFAULT '',
  purpose TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Completed',
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS citizen_notifications (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  title TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_chat_sessions (
  uid TEXT NOT NULL,
  session_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT 'Chat Session',
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (uid, session_id)
);

CREATE TABLE IF NOT EXISTS ai_learning_memory (
  uid TEXT PRIMARY KEY,
  preferred_approach TEXT NOT NULL DEFAULT '',
  simplification_level TEXT NOT NULL DEFAULT 'standard',
  learned_facts JSONB NOT NULL DEFAULT '[]'::jsonb,
  topics_asked JSONB NOT NULL DEFAULT '{}'::jsonb,
  feedback_signals JSONB NOT NULL DEFAULT '[]'::jsonb,
  recent_approaches JSONB NOT NULL DEFAULT '[]'::jsonb,
  interaction_count INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL DEFAULT 'System',
  actor_uid TEXT NOT NULL DEFAULT 'system',
  actor_role TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT 'System',
  what_changed TEXT NOT NULL DEFAULT '',
  changes JSONB NOT NULL DEFAULT '{}'::jsonb,
  severity TEXT NOT NULL DEFAULT 'Info',
  prev_hash TEXT NOT NULL DEFAULT '0000000000000000',
  hash TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS portal_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS site_e_submissions (
  sync_code TEXT PRIMARY KEY,
  target_uid TEXT NOT NULL DEFAULT '',
  target_email TEXT NOT NULL DEFAULT '',
  full_name TEXT NOT NULL DEFAULT '',
  profile_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_files JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'Staged',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_apps_citizen ON applications (citizen_uid);
CREATE INDEX IF NOT EXISTS idx_docs_uid ON citizen_documents (uid);
CREATE INDEX IF NOT EXISTS idx_events_uid ON citizen_events (uid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notif_uid ON citizen_notifications (uid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transfers_created ON department_transfers (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at DESC);
`;

export async function ensureSchema() {
  await pool.query(SCHEMA_SQL);

  // Seed default root custodians
  await pool.query(
    `INSERT INTO admins (id, uid, name, email, badge_id, designation, department, permissions)
     VALUES
       ('ADMIN_UID_001', 'ADMIN_UID_001', 'Bhushan Kolte', 'bhushankolte20@gmail.com', 'ADM-ROOT-0001', 'Chief Systems Architect & Root Custodian', 'National Identity Middleware Control Plane', '{"dashboard":true,"applications":true,"verification":true,"citizens":true,"schemes":true,"departments":true,"auditLogs":true,"usersAndRoles":true,"apiKeys":true}'::jsonb),
       ('ADMIN_UID_002', 'ADMIN_UID_002', 'Root Security Custodian', 'thatskyie7@gmail.com', 'ADM-ROOT-0002', 'Security Governance & KMS Custodian', 'DPDP Compliance & Security Directorate', '{"dashboard":true,"applications":true,"verification":true,"citizens":true,"schemes":true,"departments":true,"auditLogs":true,"usersAndRoles":true,"apiKeys":true}'::jsonb)
     ON CONFLICT (id) DO NOTHING`,
  );

  // Seed default interoperable department connectors (reusable modern + legacy adapters)
  for (const c of DEFAULT_CONNECTORS) {
    await pool.query(
      `INSERT INTO department_connectors
       (id, code, name, ministry, connector_type, protocol, endpoint, default_scopes, allowed_directions, status, latency_ms, uptime)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,'Connected',22,'99.98%')
       ON CONFLICT (id) DO NOTHING`,
      [
        c.id,
        c.code,
        c.name,
        c.ministry,
        c.connectorType,
        c.protocol,
        c.endpoint,
        JSON.stringify(c.defaultScopes),
        JSON.stringify(c.allowedDirections),
      ],
    );
  }

  // Seed configurable multi-stage workflows
  for (const wf of DEFAULT_WORKFLOWS) {
    await pool.query(
      `INSERT INTO workflow_definitions
       (department_id, department_name, stages, sla_hours, required_scopes, auto_prefill, updated_by)
       VALUES ($1,$2,$3::jsonb,$4,$5::jsonb,TRUE,'PRAAMAN Standard Config')
       ON CONFLICT (department_id) DO NOTHING`,
      [
        wf.departmentId,
        wf.departmentName,
        JSON.stringify(wf.stages),
        wf.slaHours,
        JSON.stringify(wf.requiredScopes),
      ],
    );
  }
}
