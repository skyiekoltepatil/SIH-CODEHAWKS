-- ============================================================================
-- PRAAMAN PORTAL - DATABASE 1: CITIZENS / USERS SQL DATABASE (USERS_DB)
-- Isolated relational database exclusively for Citizen PII vaults & records.
-- Target: Cloudflare D1 (SQLite) - database name: praaman-users-db
-- ============================================================================

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users_profiles (
  uid TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  aadhaar_mask TEXT,
  aadhaar_sha256 TEXT,
  auth_method TEXT NOT NULL DEFAULT 'Email & Password',
  encrypted_profile_json TEXT NOT NULL DEFAULT '{}',
  digilocker_linked INTEGER NOT NULL DEFAULT 0,
  esign_hash TEXT,
  is_profile_locked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_users_profiles_email ON users_profiles(email);
CREATE INDEX IF NOT EXISTS idx_users_profiles_aadhaar_hash ON users_profiles(aadhaar_sha256);

CREATE TABLE IF NOT EXISTS user_applications (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL UNIQUE,
  citizen_uid TEXT NOT NULL REFERENCES users_profiles(uid) ON DELETE CASCADE,
  scheme_id TEXT NOT NULL,
  scheme_name TEXT NOT NULL,
  department TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Pending', 'Applied', 'In Review', 'Under Review', 'Approved', 'Rejected', 'Escalated')),
  assigned_officer_uid TEXT,
  encrypted_payload TEXT NOT NULL DEFAULT '{}',
  remarks TEXT,
  submitted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_user_apps_citizen ON user_applications(citizen_uid, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_apps_status ON user_applications(status);

CREATE TABLE IF NOT EXISTS user_documents (
  id TEXT PRIMARY KEY,
  citizen_uid TEXT NOT NULL REFERENCES users_profiles(uid) ON DELETE CASCADE,
  name TEXT NOT NULL,
  doc_type TEXT NOT NULL DEFAULT 'Identity',
  storage_provider TEXT NOT NULL DEFAULT 'cloudflare-r2',
  object_key_or_url TEXT NOT NULL,
  sha256_checksum TEXT,
  size_bytes INTEGER,
  verified INTEGER NOT NULL DEFAULT 0,
  uploaded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_user_docs_citizen ON user_documents(citizen_uid);

CREATE TABLE IF NOT EXISTS user_consents (
  id TEXT PRIMARY KEY,
  citizen_uid TEXT NOT NULL REFERENCES users_profiles(uid) ON DELETE CASCADE,
  department_id TEXT NOT NULL,
  department_name TEXT NOT NULL,
  purpose TEXT,
  fields_shared_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL CHECK (status IN ('Authorized', 'Revoked')),
  granted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_user_consents_citizen ON user_consents(citizen_uid, status);

CREATE TABLE IF NOT EXISTS user_access_history (
  id TEXT PRIMARY KEY,
  citizen_uid TEXT NOT NULL REFERENCES users_profiles(uid) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  department TEXT,
  status TEXT NOT NULL DEFAULT 'Completed',
  details TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_user_history_citizen ON user_access_history(citizen_uid, created_at DESC);

CREATE TABLE IF NOT EXISTS user_notifications (
  id TEXT PRIMARY KEY,
  citizen_uid TEXT NOT NULL REFERENCES users_profiles(uid) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'info',
  title TEXT,
  message TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_user_notifs_citizen ON user_notifications(citizen_uid, is_read);
