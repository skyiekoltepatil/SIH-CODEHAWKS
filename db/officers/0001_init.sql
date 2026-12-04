-- ============================================================================
-- PRAAMAN PORTAL - DATABASE 2: OFFICERS SQL DATABASE (OFFICERS_DB)
-- Isolated relational database for Department Officers, assignments & reviews.
-- Target: Cloudflare D1 (SQLite) - database name: praaman-officers-db
-- ============================================================================

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS officers_accounts (
  uid TEXT PRIMARY KEY,
  officer_id TEXT NOT NULL UNIQUE,
  badge_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  mobile TEXT,
  designation TEXT NOT NULL DEFAULT 'Department Officer',
  department TEXT NOT NULL,
  jurisdiction TEXT NOT NULL DEFAULT 'Statewide',
  account_status TEXT NOT NULL CHECK (account_status IN ('Active', 'Pending Verification', 'Suspended')),
  permissions_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_officers_email ON officers_accounts(email);
CREATE INDEX IF NOT EXISTS idx_officers_dept_status ON officers_accounts(department, account_status);

CREATE TABLE IF NOT EXISTS officer_assignments (
  id TEXT PRIMARY KEY,
  officer_uid TEXT NOT NULL REFERENCES officers_accounts(uid) ON DELETE CASCADE,
  app_id TEXT NOT NULL,
  citizen_uid TEXT NOT NULL,
  scheme_id TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'Standard',
  sla_deadline TEXT,
  status TEXT NOT NULL CHECK (status IN ('Pending', 'In Review', 'Approved', 'Rejected', 'Escalated')),
  assigned_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_officer_assign_uid ON officer_assignments(officer_uid, status);
CREATE INDEX IF NOT EXISTS idx_officer_assign_app ON officer_assignments(app_id);

CREATE TABLE IF NOT EXISTS officer_review_logs (
  id TEXT PRIMARY KEY,
  officer_uid TEXT NOT NULL REFERENCES officers_accounts(uid) ON DELETE CASCADE,
  app_id TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('In Review', 'Approved', 'Rejected', 'Escalated', 'KYC Verified')),
  remarks TEXT,
  reviewed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_officer_reviews_app ON officer_review_logs(app_id, reviewed_at DESC);

CREATE TABLE IF NOT EXISTS officer_onboarding_requests (
  req_id TEXT PRIMARY KEY,
  applicant_uid TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  department TEXT NOT NULL,
  designation TEXT NOT NULL DEFAULT 'Department Officer',
  jurisdiction TEXT,
  status TEXT NOT NULL CHECK (status IN ('Pending Verification', 'Approved', 'Rejected', 'Needs Info')),
  reviewed_by TEXT,
  remarks TEXT,
  submitted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_onboarding_status ON officer_onboarding_requests(status);
