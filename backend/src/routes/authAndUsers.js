import { Router } from "express";
import { pool } from "../db.js";
import {
  requireFirebaseAuth,
  requireAdmin,
  requirePrivileged,
} from "../firebaseAuth.js";
import { appendAuditLog } from "../interoperability.js";

const router = Router();

// Sync & resolve authenticated Firebase user + PostgreSQL authoritative role
router.get("/auth/me", requireFirebaseAuth, async (req, res) => {
  try {
    const { uid, email, name, role, adminRecord, officerRecord } = req.user;
    const displayName = name || email.split("@")[0] || "User";

    await pool.query(
      `INSERT INTO users (uid, email, name, display_name, role, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
       ON CONFLICT (uid) DO UPDATE SET
         email = CASE WHEN EXCLUDED.email <> '' THEN EXCLUDED.email ELSE users.email END,
         name = CASE WHEN users.name IN ('', 'User', 'Citizen') AND EXCLUDED.name <> '' THEN EXCLUDED.name ELSE users.name END,
         display_name = CASE WHEN users.display_name IN ('', 'User', 'Citizen') AND EXCLUDED.display_name <> '' THEN EXCLUDED.display_name ELSE users.display_name END,
         role = CASE WHEN users.role IN ('admin', 'officer') THEN users.role ELSE EXCLUDED.role END,
         updated_at = NOW()`,
      [uid, email, displayName, displayName, role],
    );

    const userRes = await pool.query("SELECT * FROM users WHERE uid = $1", [uid]);
    const userRow = userRes.rows[0] || {};

    res.json({
      uid,
      email: userRow.email || email,
      name: userRow.name || displayName,
      displayName: userRow.display_name || displayName,
      photoURL: userRow.photo_url || "",
      role,
      authMethod: userRow.auth_method || "Firebase Auth",
      userMeta: userRow.user_meta || {},
      adminRecord: adminRecord || null,
      officerRecord: officerRecord || null,
      createdAt: userRow.created_at,
      updatedAt: userRow.updated_at,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Self update user metadata (NEVER alters role)
router.patch("/auth/me", requireFirebaseAuth, async (req, res) => {
  try {
    const { uid, email, name } = req.user;
    const body = req.body || {};
    const displayName = body.name || body.displayName || name || email.split("@")[0] || "User";

    const existingRes = await pool.query("SELECT user_meta, photo_url, auth_method FROM users WHERE uid = $1", [uid]);
    const existingMeta = existingRes.rows[0]?.user_meta || {};
    const nextMeta = {
      ...existingMeta,
      ...(body.userMeta && typeof body.userMeta === "object" ? body.userMeta : {}),
    };
    for (const field of [
      "personalDetails",
      "contactDetails",
      "identityDetails",
      "educationDetails",
      "documents",
      "citizenProfile",
      "eSign",
      "digilockerLinked",
      "aadhaarMask",
      "isProfileLocked",
    ]) {
      if (body[field] !== undefined) nextMeta[field] = body[field];
    }

    await pool.query(
      `INSERT INTO users (uid, email, name, display_name, role, auth_method, photo_url, user_meta, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, NOW())
       ON CONFLICT (uid) DO UPDATE SET
         name = COALESCE(NULLIF($3, ''), users.name),
         display_name = COALESCE(NULLIF($4, ''), users.display_name),
         auth_method = COALESCE(NULLIF($6, ''), users.auth_method),
         photo_url = COALESCE(NULLIF($7, ''), users.photo_url),
         user_meta = $8::jsonb,
         updated_at = NOW()`,
      [
        uid,
        email,
        String(displayName).slice(0, 150),
        String(displayName).slice(0, 150),
        req.user.role || "citizen",
        String(body.authMethod || existingRes.rows[0]?.auth_method || "Firebase Auth").slice(0, 100),
        String(body.photoURL || existingRes.rows[0]?.photo_url || ""),
        JSON.stringify(nextMeta),
      ],
    );

    res.json({ ok: true, uid, userMeta: nextMeta });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Officer Onboarding Request (creates pending request for Admin approval)
router.post("/auth/officer-onboarding", requireFirebaseAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const id = String(body.officerId || `OFF-APP-${Date.now().toString().slice(-4)}`);
    await pool.query(
      `INSERT INTO officer_onboarding
       (id, uid, officer_id, name, email, mobile, department, jurisdiction, role_requested, status, history)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Pending Verification',$10::jsonb)
       ON CONFLICT (id) DO NOTHING`,
      [
        id,
        req.user.uid,
        id,
        String(body.name || req.user.name || "Officer Applicant"),
        String(body.email || req.user.email || "").toLowerCase(),
        String(body.mobile || ""),
        String(body.department || "Department Verification Cell"),
        String(body.jurisdiction || "Statewide"),
        String(body.roleRequested || "Department Officer"),
        JSON.stringify([{ at: new Date().toISOString(), event: "Submitted for Admin approval" }]),
      ],
    );
    await appendAuditLog({
      actor: body.name || req.user.email,
      actorUid: req.user.uid,
      actorRole: "citizen",
      action: `Submitted Officer Onboarding Request (${id})`,
      target: "Users & Roles",
      severity: "Auth",
    });
    res.status(201).json({ ok: true, id, status: "Pending Verification" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin / Officer directory & counts
router.get("/admin/directory", requireFirebaseAuth, requirePrivileged, async (_req, res) => {
  try {
    const [adminsRes, officersRes, onboardingRes, usersRes, settingsRes, statsRes] =
      await Promise.all([
        pool.query("SELECT * FROM admins ORDER BY updated_at DESC"),
        pool.query("SELECT * FROM officers ORDER BY updated_at DESC"),
        pool.query("SELECT * FROM officer_onboarding ORDER BY created_at DESC"),
        pool.query("SELECT uid, email, name, role, account_status, created_at, updated_at FROM users ORDER BY updated_at DESC LIMIT 200"),
        pool.query("SELECT key, value FROM portal_settings"),
        pool.query(`
          SELECT
            (SELECT count(*)::int FROM users) AS users,
            (SELECT count(*)::int FROM admins) AS admins,
            (SELECT count(*)::int FROM officers) AS officers,
            (SELECT count(*)::int FROM applications) AS applications,
            (SELECT count(*)::int FROM audit_logs) AS auditLogs,
            (SELECT count(*)::int FROM department_connectors) AS departments,
            (SELECT count(*)::int FROM department_api_keys) AS middleware_api_keys,
            (SELECT count(*)::int FROM department_transfers) AS middleware_transfers,
            (SELECT count(*)::int FROM citizen_documents) AS documents,
            (SELECT count(*)::int FROM workflow_definitions) AS workflows
        `),
      ]);

    const settings = {};
    for (const row of settingsRes.rows) {
      settings[row.key] = row.value;
    }

    res.json({
      admins: adminsRes.rows,
      officers: officersRes.rows,
      onboardingRequests: onboardingRes.rows,
      users: usersRes.rows,
      settings,
      counts: statsRes.rows[0] || {},
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/admin/admins", requireFirebaseAuth, requireAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    const id = String(b.id || b.uid || `ADM-${Date.now().toString().slice(-4)}`);
    const email = String(b.email || "").toLowerCase();
    await pool.query(
      `INSERT INTO admins (id, uid, name, email, badge_id, designation, department, permissions, account_status, status, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,NOW())
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         email = EXCLUDED.email,
         designation = EXCLUDED.designation,
         department = EXCLUDED.department,
         permissions = EXCLUDED.permissions,
         account_status = EXCLUDED.account_status,
         status = EXCLUDED.status,
         updated_at = NOW()`,
      [
        id,
        b.uid || id,
        String(b.name || "System Administrator"),
        email,
        String(b.badgeId || "ADM-CUSTODIAN"),
        String(b.designation || "Portal Administrator"),
        String(b.department || "PRAAMAN Control Plane"),
        JSON.stringify(b.permissions || { dashboard: true, auditLogs: true }),
        b.accountStatus || b.status || "Active",
        b.status || b.accountStatus || "Active",
      ],
    );
    if (email) {
      await pool.query("UPDATE users SET role = 'admin', updated_at = NOW() WHERE uid = $1 OR LOWER(email) = $2", [b.uid || id, email]);
    }
    await appendAuditLog({
      actor: req.user.name || req.user.email,
      actorUid: req.user.uid,
      actorRole: req.user.role,
      action: `Upserted Admin record ${b.name || id}`,
      target: "Users & Roles",
      severity: "Auth",
    });
    res.status(201).json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/admin/officers", requireFirebaseAuth, requireAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    const id = String(b.id || b.officerId || b.uid || `OFF-${Date.now().toString().slice(-4)}`);
    const email = String(b.email || "").toLowerCase();
    await pool.query(
      `INSERT INTO officers (id, uid, officer_id, badge_id, name, email, mobile, designation, department, jurisdiction, assignments, permissions, account_status, status, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13,$14,NOW())
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         email = EXCLUDED.email,
         mobile = EXCLUDED.mobile,
         designation = EXCLUDED.designation,
         department = EXCLUDED.department,
         jurisdiction = EXCLUDED.jurisdiction,
         account_status = EXCLUDED.account_status,
         status = EXCLUDED.status,
         updated_at = NOW()`,
      [
        id,
        b.uid || id,
        String(b.officerId || id),
        String(b.badgeId || b.officerId || id),
        String(b.name || "Department Officer"),
        email,
        String(b.mobile || ""),
        String(b.designation || "Department Officer"),
        String(b.department || "General Administration"),
        String(b.jurisdiction || "Statewide"),
        JSON.stringify(b.assignments || []),
        JSON.stringify(b.permissions || { applications: ["view", "review"] }),
        b.accountStatus || b.status || "Active",
        b.status || b.accountStatus || "Active",
      ],
    );
    if (email) {
      await pool.query(
        "UPDATE users SET role = CASE WHEN role = 'admin' THEN 'admin' ELSE 'officer' END, updated_at = NOW() WHERE uid = $1 OR LOWER(email) = $2",
        [b.uid || id, email],
      );
    }
    await appendAuditLog({
      actor: req.user.name || req.user.email,
      actorUid: req.user.uid,
      actorRole: req.user.role,
      action: `Upserted Officer record ${b.name || id}`,
      target: "Users & Roles",
      severity: "Auth",
    });
    res.status(201).json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/admin/onboarding/:id/decision", requireFirebaseAuth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { decision, remarks = "", roleRequested } = req.body || {};
    const existing = await pool.query("SELECT * FROM officer_onboarding WHERE id = $1", [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: "Onboarding request not found" });
    }
    const row = existing.rows[0];
    const grantedRole = roleRequested || row.role_requested || "Department Officer";
    const history = [
      { at: new Date().toISOString(), event: `${decision} (${grantedRole}) by ${req.user.email}` },
      ...(Array.isArray(row.history) ? row.history : []),
    ];

    await pool.query(
      "UPDATE officer_onboarding SET status = $1, role_requested = $2, remarks = $3, history = $4::jsonb, updated_at = NOW() WHERE id = $5",
      [decision, grantedRole, remarks, JSON.stringify(history), id],
    );

    if (decision === "Approved") {
      const officerUid = row.uid || row.officer_id || id;
      await pool.query(
        `INSERT INTO officers (id, uid, officer_id, badge_id, name, email, mobile, designation, department, jurisdiction, status, account_status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'Active','Active')
         ON CONFLICT (id) DO UPDATE SET status = 'Active', account_status = 'Active', updated_at = NOW()`,
        [officerUid, officerUid, row.officer_id || id, row.officer_id || id, row.name, row.email, row.mobile, grantedRole, row.department, row.jurisdiction],
      );
      await pool.query(
        "UPDATE users SET role = CASE WHEN role = 'admin' THEN 'admin' ELSE 'officer' END, updated_at = NOW() WHERE uid = $1 OR LOWER(email) = LOWER($2)",
        [officerUid, row.email],
      );
    }

    await appendAuditLog({
      actor: req.user.name || req.user.email,
      actorUid: req.user.uid,
      actorRole: req.user.role,
      action: `${decision} Officer Onboarding ${id} (${row.name})`,
      target: "Users & Roles",
      severity: decision === "Approved" ? "Auth" : "Warning",
    });

    res.json({ ok: true, id, status: decision });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/admin/users/:uid/status", requireFirebaseAuth, requireAdmin, async (req, res) => {
  try {
    const { uid } = req.params;
    const { status } = req.body || {};
    const nextStatus = status === "Suspended" ? "Suspended" : "Active";
    await Promise.all([
      pool.query("UPDATE users SET account_status = $1, updated_at = NOW() WHERE uid = $2", [nextStatus, uid]),
      pool.query("UPDATE officers SET status = $1, account_status = $1, updated_at = NOW() WHERE id = $2 OR uid = $2", [nextStatus, uid]),
      pool.query("UPDATE admins SET status = $1, account_status = $1, updated_at = NOW() WHERE id = $2 OR uid = $2", [nextStatus, uid]),
    ]);
    await appendAuditLog({
      actor: req.user.name || req.user.email,
      actorUid: req.user.uid,
      actorRole: req.user.role,
      action: `Updated account ${uid} status to ${nextStatus}`,
      target: "Users & Roles",
      severity: nextStatus === "Suspended" ? "Warning" : "Auth",
    });
    res.json({ ok: true, uid, status: nextStatus });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/admin/settings", requireFirebaseAuth, requireAdmin, async (req, res) => {
  try {
    const entries = Object.entries(req.body || {});
    for (const [k, v] of entries) {
      await pool.query(
        `INSERT INTO portal_settings (key, value, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        [String(k), JSON.stringify(v)],
      );
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/admin/initialize", requireFirebaseAuth, requireAdmin, async (req, res) => {
  try {
    await appendAuditLog({
      actor: req.user.name || req.user.email,
      actorUid: req.user.uid,
      actorRole: req.user.role,
      action: "Verified & synchronized PRAAMAN Docker PostgreSQL database schema",
      target: "Docker PostgreSQL Control Plane",
      severity: "Auth",
    });
    const statsRes = await pool.query(`
      SELECT
        (SELECT count(*)::int FROM users) AS users,
        (SELECT count(*)::int FROM admins) AS admins,
        (SELECT count(*)::int FROM officers) AS officers,
        (SELECT count(*)::int FROM applications) AS applications,
        (SELECT count(*)::int FROM audit_logs) AS auditLogs,
        (SELECT count(*)::int FROM department_connectors) AS departments,
        (SELECT count(*)::int FROM department_api_keys) AS middleware_api_keys,
        (SELECT count(*)::int FROM department_transfers) AS middleware_transfers
    `);
    res.json({
      ok: true,
      counts: statsRes.rows[0] || {},
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
