-- ============================================================================
-- PRAAMAN PORTAL - DATABASE 3: ROOT ADMINS & SECURITY SQL DATABASE (ADMINS_DB)
-- Strictly isolated relational database for Root Custodians, RBAC, API keys & audit chain.
-- Target: Cloudflare D1 (SQLite) - database name: praaman-admins-db
-- ============================================================================

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS admins_accounts (
  uid TEXT PRIMARY KEY,
  badge_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  designation TEXT NOT NULL DEFAULT 'Root Custodian',
  department TEXT NOT NULL DEFAULT 'PRAAMAN Control Plane',
  account_status TEXT NOT NULL CHECK (account_status IN ('Active', 'Suspended', 'Invite Pending')),
  mfa_enforced INTEGER NOT NULL DEFAULT 1,
  permissions_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_admins_email ON admins_accounts(email);

CREATE TABLE IF NOT EXISTS departments_registry (
  dept_id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  ministry TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Connected', 'Syncing', 'Active', 'Maintenance', 'Degraded')),
  latency_ms INTEGER NOT NULL DEFAULT 25,
  head_officer_uid TEXT,
  access_policies_json TEXT NOT NULL DEFAULT '{}',
  allowed_scopes_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS middleware_api_keys (
  key_id TEXT PRIMARY KEY,
  key_hash TEXT NOT NULL UNIQUE,
  key_prefix TEXT NOT NULL,
  name TEXT NOT NULL,
  department_id TEXT NOT NULL REFERENCES departments_registry(dept_id),
  scopes_json TEXT NOT NULL DEFAULT '[]',
  rate_limit_per_min INTEGER NOT NULL DEFAULT 120,
  status TEXT NOT NULL CHECK (status IN ('Active', 'Revoked', 'Expired', 'Suspended')),
  created_by_uid TEXT NOT NULL,
  expires_at TEXT,
  last_used_at TEXT,
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_mw_keys_dept ON middleware_api_keys(department_id, status);

CREATE TABLE IF NOT EXISTS middleware_transfers (
  transfer_id TEXT PRIMARY KEY,
  citizen_uid TEXT NOT NULL,
  target_department_id TEXT NOT NULL,
  api_key_id TEXT,
  allowed_fields_json TEXT NOT NULL DEFAULT '[]',
  blocked_fields_json TEXT NOT NULL DEFAULT '[]',
  signature_sha256 TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT 'push',
  status TEXT NOT NULL CHECK (status IN ('Pending', 'Transferred', 'Completed', 'Verified', 'Blocked', 'Failed', 'Revoked')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_mw_transfers_citizen ON middleware_transfers(citizen_uid, created_at DESC);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  log_id TEXT PRIMARY KEY,
  actor_uid TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  what_changed TEXT,
  severity TEXT NOT NULL CHECK (severity IN ('Info', 'Auth', 'Consent', 'Warning', 'Critical')),
  prev_hash TEXT,
  entry_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_time ON admin_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_actor ON admin_audit_logs(actor_uid);

CREATE TABLE IF NOT EXISTS portal_workspace_state (
  id TEXT PRIMARY KEY,
  state_json TEXT NOT NULL DEFAULT '{}',
  updated_by TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
