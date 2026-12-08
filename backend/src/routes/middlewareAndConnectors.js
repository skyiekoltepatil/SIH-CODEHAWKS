import crypto from "node:crypto";
import { Router } from "express";
import { pool, checkDbHealth } from "../db.js";
import {
  requireAdmin,
  requireDeptOrFirebase,
  requireFirebaseAuth,
  requirePrivileged,
  sha256Hex,
  verifyDepartmentApiKey,
} from "../firebaseAuth.js";
import {
  appendAuditLog,
  extractScopedPayload,
  fromLegacyCsvOrKv,
  normalizeToCanonicalCitizen,
  runDataQualityChecks,
  toLegacyCsvRow,
} from "../interoperability.js";
import {
  broadcastSse,
  formatTransferRow,
  getCitizenBundle,
  registerSseClient,
} from "../events.js";

const router = Router();

// Reusable Linked Connectors Directory
router.get("/middleware/departments", async (_req, res) => {
  try {
    const result = await pool.query("SELECT * FROM department_connectors ORDER BY name ASC");
    res.json({
      departments: result.rows.map((d) => ({
        id: d.id,
        deptId: d.id,
        code: d.code,
        name: d.name,
        ministry: d.ministry,
        connectorType: d.connector_type,
        protocol: d.protocol,
        endpoint: d.endpoint,
        defaultScopes: d.default_scopes || [],
        allowedDirections: d.allowed_directions || ["push", "pull"],
        accessPolicies: d.access_policies || {},
        status: d.status,
        latencyMs: Number(d.latency_ms || 22),
        uptime: d.uptime || "99.98%",
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/middleware/departments/:id", requireFirebaseAuth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const b = req.body || {};
    await pool.query(
      `INSERT INTO department_connectors
       (id, code, name, ministry, connector_type, protocol, endpoint, default_scopes, allowed_directions, access_policies, status, latency_ms, uptime, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb,$11,$12,$13,NOW())
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         ministry = EXCLUDED.ministry,
         endpoint = EXCLUDED.endpoint,
         access_policies = EXCLUDED.access_policies,
         status = EXCLUDED.status,
         updated_at = NOW()`,
      [
        id,
        b.code || id.toUpperCase(),
        b.name || id,
        b.ministry || b.name || "Government Department",
        b.connectorType || "REST Adapter",
        b.protocol || "REST JSON",
        b.endpoint || "/api/middleware/transfer",
        JSON.stringify(b.defaultScopes || b.allowedScopes || ["basic", "identity"]),
        JSON.stringify(b.allowedDirections || ["push", "pull"]),
        JSON.stringify(b.accessPolicies || { requireExplicitConsent: true, dpdpMinimization: true }),
        b.status || "Connected",
        Number(b.latencyMs || 24),
        String(b.uptime || "99.98%"),
      ],
    );
    res.json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Scoped Department API Key Registry
router.get("/middleware/keys", async (_req, res) => {
  try {
    const result = await pool.query("SELECT * FROM department_api_keys ORDER BY created_at DESC");
    res.json({
      keys: result.rows.map((k) => ({
        id: k.id,
        name: k.name,
        departmentId: k.department_id,
        departmentName: k.department_name,
        keyPrefix: k.key_prefix,
        keyHash: k.key_hash,
        scopes: k.scopes || [],
        allowedDirections: k.allowed_directions || ["push", "pull"],
        rateLimitPerMin: k.rate_limit_per_min || 120,
        status: k.status,
        createdBy: k.created_by,
        usageCount: Number(k.usage_count || 0),
        lastUsedAt: k.last_used_at ? new Date(k.last_used_at).toISOString() : null,
        createdAt: k.created_at ? new Date(k.created_at).toISOString() : "",
        expiresAt: k.expires_at ? new Date(k.expires_at).toISOString() : null,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/middleware/keys", requireFirebaseAuth, requireAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    const deptId = String(b.departmentId || "scholarship");
    const deptName = String(b.departmentName || "Linked Department");
    const rawSecret = String(
      b.rawSecret || `prm_gw_${deptId.slice(0, 4)}_${crypto.randomBytes(16).toString("hex")}`,
    );
    const keyHash = sha256Hex(rawSecret);
    const keyPrefix = `${rawSecret.slice(0, 14)}••••${rawSecret.slice(-4)}`;
    const id = String(b.id || `KEY-${deptId.toUpperCase().slice(0, 6)}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`);
    const ttlDays = Math.max(1, Number(b.ttlDays || 180));
    const expiresAt = new Date(Date.now() + ttlDays * 86400000).toISOString();
    const scopes = Array.isArray(b.scopes) && b.scopes.length > 0 ? b.scopes : ["basic", "identity", "education", "documents"];
    const allowedDirections = Array.isArray(b.allowedDirections) && b.allowedDirections.length > 0 ? b.allowedDirections : ["push", "pull"];

    await pool.query(
      `INSERT INTO department_api_keys
       (id, name, department_id, department_name, key_prefix, key_hash, scopes, allowed_directions, rate_limit_per_min, status, created_by, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,'Active',$10,$11)`,
      [
        id,
        String(b.name || `${deptName} Interop Key`),
        deptId,
        deptName,
        keyPrefix,
        keyHash,
        JSON.stringify(scopes),
        JSON.stringify(allowedDirections),
        Number(b.rateLimitPerMin || 120),
        b.createdBy || req.user.email || "Admin",
        expiresAt,
      ],
    );

    const keyRecord = {
      id,
      name: String(b.name || `${deptName} Interop Key`),
      departmentId: deptId,
      departmentName: deptName,
      keyPrefix,
      keyHash,
      scopes,
      allowedDirections,
      rateLimitPerMin: Number(b.rateLimitPerMin || 120),
      status: "Active",
      createdBy: b.createdBy || req.user.email || "Admin",
      createdAt: new Date().toISOString(),
      expiresAt,
      usageCount: 0,
      lastUsedAt: null,
    };

    await appendAuditLog({
      actor: req.user.name || req.user.email,
      actorUid: req.user.uid,
      actorRole: req.user.role,
      action: `Created Scoped API Key ${keyRecord.name} (${keyPrefix})`,
      target: "API Middleware",
      severity: "Auth",
    });

    res.status(201).json({ ok: true, keyRecord, rawSecret });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/middleware/keys/:id/status", requireFirebaseAuth, requireAdmin, async (req, res) => {
  try {
    const nextStatus = req.body?.status === "Revoked" ? "Revoked" : "Active";
    const upd = await pool.query(
      "UPDATE department_api_keys SET status = $1 WHERE id = $2 RETURNING *",
      [nextStatus, req.params.id],
    );
    if (upd.rows.length === 0) return res.status(404).json({ error: "API key not found" });
    await appendAuditLog({
      actor: req.user.name || req.user.email,
      actorUid: req.user.uid,
      actorRole: req.user.role,
      action: `Set API Key ${req.params.id} status to ${nextStatus}`,
      target: "API Middleware",
      severity: nextStatus === "Revoked" ? "Warning" : "Auth",
    });
    res.json({ ok: true, id: req.params.id, status: nextStatus });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/middleware/keys/:id", requireFirebaseAuth, requireAdmin, async (req, res) => {
  try {
    await pool.query("DELETE FROM department_api_keys WHERE id = $1", [req.params.id]);
    res.json({ ok: true, deletedId: req.params.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/middleware/keys/verify", async (req, res) => {
  try {
    const rawKey = req.headers["x-praaman-api-key"] || req.body?.apiKey;
    const result = await verifyDepartmentApiKey(rawKey, {
      requiredDirection: req.body?.requiredDirection || null,
      departmentId: req.body?.departmentId || null,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ valid: false, reason: err.message });
  }
});

// List citizens (for Admin/Officer console & Mock Site C Pull)
router.get("/middleware/citizens", requireDeptOrFirebase, async (req, res) => {
  try {
    const isAdminOrOfficer =
      req.user?.role === "admin" || req.user?.role === "officer" || Boolean(req.departmentKey);
    if (!isAdminOrOfficer) {
      const own = await getCitizenBundle(req.user.uid, req);
      return res.json({ source: "docker-postgresql", citizens: own ? [own] : [] });
    }

    const q = String(req.query.q || "").trim().toLowerCase();
    const rows = q
      ? (
          await pool.query(
            `SELECT uid FROM users
             WHERE role = 'citizen' AND (LOWER(uid) LIKE $1 OR LOWER(email) LIKE $1 OR LOWER(name) LIKE $1)
             ORDER BY updated_at DESC LIMIT 50`,
            [`%${q}%`],
          )
        ).rows
      : (
          await pool.query(
            "SELECT uid FROM users WHERE role = 'citizen' ORDER BY updated_at DESC LIMIT 100",
          )
        ).rows;

    // Also include citizen_profiles not yet in users if any
    const profileOnly = await pool.query(
      "SELECT uid FROM citizen_profiles WHERE uid NOT IN (SELECT uid FROM users) ORDER BY updated_at DESC LIMIT 50",
    );
    const allUids = Array.from(new Set([...rows.map((r) => r.uid), ...profileOnly.rows.map((r) => r.uid)]));

    const bundles = (await Promise.all(allUids.map((uid) => getCitizenBundle(uid, req)))).filter(Boolean);
    res.json({ source: "docker-postgresql", citizens: bundles });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/middleware/citizens/:uid", requireDeptOrFirebase, async (req, res) => {
  try {
    const targetUid = req.params.uid;
    const isAllowed =
      Boolean(req.departmentKey) ||
      req.user?.role === "admin" ||
      req.user?.role === "officer" ||
      req.user?.uid === targetUid;
    if (!isAllowed) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const bundle = await getCitizenBundle(targetUid, req);
    if (!bundle) {
      return res.status(404).json({ error: "Citizen not found in PostgreSQL registry" });
    }
    res.json({ source: "docker-postgresql", citizen: bundle });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Interoperability Transfer Execution (Push / Pull) + Consent Enforcement + Exception Handling
async function executeTransferPipeline(req, directionOverride = null) {
  const started = Date.now();
  const b = req.body || {};
  const departmentId = String(
    b.departmentId || b.targetDepartmentId || req.departmentKey?.departmentId || "scholarship",
  );
  const direction = directionOverride || b.direction || "push";
  const rawKey = req.headers["x-praaman-api-key"] || b.rawApiKey || null;

  let keyRecord = req.departmentKey || null;
  if (rawKey && !keyRecord) {
    const check = await verifyDepartmentApiKey(rawKey, {
      requiredDirection: direction,
      departmentId,
    });
    if (!check.valid) {
      const excId = `EXC-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      await pool.query(
        `INSERT INTO transfer_exceptions (id, citizen_uid, department_id, department_name, error_code, error_message, payload, status)
         VALUES ($1,$2,$3,$4,'ERR_API_KEY_INVALID',$5,$6::jsonb,'Open')`,
        [excId, b.citizenUid || "", departmentId, b.departmentName || departmentId, check.reason, JSON.stringify(b)],
      );
      const err = new Error(check.reason);
      err.statusCode = 403;
      err.exceptionId = excId;
      throw err;
    }
    keyRecord = check.keyRecord;
  }

  const connRes = await pool.query("SELECT * FROM department_connectors WHERE id = $1", [departmentId]);
  const dept = connRes.rows[0] || {
    id: departmentId,
    name: b.departmentName || b.targetDepartmentName || "Scholarship Department",
    default_scopes: ["basic", "identity", "education", "documents"],
    protocol: "praaman.exchange.v1",
  };

  const citizenUid = String(b.citizenUid || req.user?.uid || "citizen-local");
  const serverBundle = citizenUid && !citizenUid.startsWith("citizen-")
    ? await getCitizenBundle(citizenUid, req)
    : null;

  const baseProfile = serverBundle || b.citizenProfile || {};
  const quality = runDataQualityChecks(baseProfile);

  const keyScopes = Array.isArray(keyRecord?.scopes) && keyRecord.scopes.length > 0
    ? keyRecord.scopes
    : Array.isArray(dept.default_scopes)
      ? dept.default_scopes
      : ["basic", "identity", "documents"];

  const requestedScopes = Array.isArray(b.requestedScopes) && b.requestedScopes.length > 0
    ? b.requestedScopes
    : keyScopes;
  const effectiveScopes = requestedScopes.filter((s) => keyScopes.includes(s));

  if (effectiveScopes.length === 0) {
    const excId = `EXC-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const msg = `Scope policy denied: requested scopes [${requestedScopes.join(",")}] overlap none of permitted scopes [${keyScopes.join(",")}]`;
    await pool.query(
      `INSERT INTO transfer_exceptions (id, citizen_uid, department_id, department_name, error_code, error_message, payload, status)
       VALUES ($1,$2,$3,$4,'ERR_SCOPE_MISMATCH',$5,$6::jsonb,'Open')`,
      [excId, citizenUid, dept.id, dept.name, msg, JSON.stringify(b)],
    );
    const err = new Error(msg);
    err.statusCode = 403;
    err.exceptionId = excId;
    throw err;
  }

  const { shared, blocked } = extractScopedPayload(baseProfile, effectiveScopes);
  const transferId = b.transferId || `TRF-MW-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const consentToken = `tok_${dept.id}_${crypto.randomBytes(4).toString("hex")}`;
  const signature = sha256Hex(`${transferId}|${citizenUid}|${dept.id}|${JSON.stringify(shared)}`);
  const latencyMs = Math.max(4, Date.now() - started);
  const citizenName = b.citizenName || serverBundle?.fullName || shared.basic?.fullName || "Citizen";

  const result = await pool.query(
    `INSERT INTO department_transfers (
       transfer_id, citizen_uid, citizen_name, source_portal,
       target_department_id, target_department_name, api_key_id, api_key_prefix,
       consent_token, allowed_fields, blocked_fields, payload_preview,
       signature, direction, connector_protocol, latency_ms, status, created_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12::jsonb,$13,$14,$15,$16,'Completed',NOW())
     ON CONFLICT (transfer_id) DO UPDATE SET
       payload_preview = EXCLUDED.payload_preview,
       allowed_fields = EXCLUDED.allowed_fields,
       created_at = NOW()
     RETURNING *`,
    [
      transferId,
      citizenUid,
      citizenName,
      b.sourcePortal || "Site A · PRAAMAN Interoperability Hub",
      dept.id,
      dept.name,
      keyRecord?.id || "KEY-BRIDGE",
      keyRecord?.keyPrefix || "prm_gw_bridge",
      consentToken,
      JSON.stringify(effectiveScopes),
      JSON.stringify(blocked),
      JSON.stringify(shared),
      signature,
      direction,
      dept.protocol || "praaman.exchange.v1",
      latencyMs,
    ],
  );

  if (keyRecord?.id) {
    await pool.query(
      "UPDATE department_api_keys SET usage_count = usage_count + 1, last_used_at = NOW() WHERE id = $1",
      [keyRecord.id],
    ).catch(() => {});
  }

  if (citizenUid && !citizenUid.startsWith("citizen-")) {
    await pool.query(
      `INSERT INTO citizen_events (id, uid, type, title, body, tone, department, department_id, requested, status)
       VALUES ($1,$2,'data-transferred','Inter-department exchange',$3,'blue',$4,$5,$6,'Completed')`,
      [
        `EVT-${crypto.randomBytes(3).toString("hex")}`,
        citizenUid,
        `${direction.toUpperCase()} exchange (${effectiveScopes.join(", ")}) with ${dept.name}`,
        dept.name,
        dept.id,
        effectiveScopes.join(", "),
      ],
    ).catch(() => {});
  }

  await appendAuditLog({
    actor: req.user?.email || keyRecord?.name || dept.name,
    actorUid: req.user?.uid || keyRecord?.id || "connector",
    actorRole: req.user?.role || "connector",
    action: `${direction.toUpperCase()} Transfer ${transferId} -> ${dept.name} (DQ ${quality.score}%)`,
    target: "Interoperability Middleware",
    severity: "Consent",
  });

  const record = { ...formatTransferRow(result.rows[0]), qualityScore: quality.score };
  broadcastSse("transfer", record);
  return record;
}

router.post("/middleware/transfer", requireDeptOrFirebase, async (req, res) => {
  try {
    const record = await executeTransferPipeline(req, req.body?.direction || "push");
    res.status(201).json({ ok: true, transfer: record });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message, exceptionId: err.exceptionId || null });
  }
});

router.post("/middleware/pull", requireDeptOrFirebase, async (req, res) => {
  try {
    const record = await executeTransferPipeline(req, "pull");
    res.status(200).json({ ok: true, transfer: record });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message, exceptionId: err.exceptionId || null });
  }
});

router.get("/middleware/transfers", requireDeptOrFirebase, async (_req, res) => {
  try {
    const result = await pool.query("SELECT * FROM department_transfers ORDER BY created_at DESC LIMIT 100");
    res.json({ transfers: result.rows.map(formatTransferRow) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/middleware/inbox", async (_req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM department_transfers WHERE direction = 'push' ORDER BY created_at DESC LIMIT 50",
    );
    res.json(result.rows.map(formatTransferRow));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Real-Time Event-Driven SSE Stream (Site B & Citizen Portal)
router.get("/events/stream", async (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const channel = req.query.uid ? String(req.query.uid) : "global";
  const unregister = registerSseClient(res, {
    uid: req.query.uid ? String(req.query.uid) : null,
    channel: req.query.uid ? "user" : "global",
  });

  try {
    const result = await pool.query(
      "SELECT * FROM department_transfers WHERE direction = 'push' ORDER BY created_at DESC LIMIT 50",
    );
    res.write(`event: snapshot\ndata: ${JSON.stringify(result.rows.map(formatTransferRow))}\n\n`);
  } catch {
    res.write("event: snapshot\ndata: []\n\n");
  }

  const ping = setInterval(() => {
    try {
      res.write(`: ping ${channel}\n\n`);
    } catch {
      clearInterval(ping);
    }
  }, 20000);

  req.on("close", () => {
    clearInterval(ping);
    unregister();
  });
});

// Reusable Legacy CSV / Key-Value System Connector
router.get("/connectors/legacy-export", requireDeptOrFirebase, async (req, res) => {
  try {
    const uid = String(req.query.uid || req.user?.uid || "");
    const bundle = uid ? await getCitizenBundle(uid, req) : null;
    if (!bundle) return res.status(404).json({ error: "Citizen record not found" });
    const csv = toLegacyCsvRow(bundle);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    return res.send(csv);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post("/connectors/legacy-import", requireFirebaseAuth, async (req, res) => {
  try {
    const { rawText } = req.body || {};
    const canonical = fromLegacyCsvOrKv(rawText);
    const quality = runDataQualityChecks(canonical);
    res.json({ ok: true, canonical, quality });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Master Data Quality Check Endpoint
router.post("/data-quality/validate", requireFirebaseAuth, async (req, res) => {
  try {
    const quality = runDataQualityChecks(req.body || {});
    res.json({
      canonical: normalizeToCanonicalCitizen(req.body || {}),
      quality,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Exception Handling & Retry Queue
router.get("/exceptions", requireFirebaseAuth, requirePrivileged, async (_req, res) => {
  try {
    const result = await pool.query("SELECT * FROM transfer_exceptions ORDER BY created_at DESC LIMIT 100");
    res.json({ exceptions: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/exceptions/:id/retry", requireFirebaseAuth, requirePrivileged, async (req, res) => {
  try {
    const excRes = await pool.query("SELECT * FROM transfer_exceptions WHERE id = $1", [req.params.id]);
    if (excRes.rows.length === 0) return res.status(404).json({ error: "Exception not found" });
    await pool.query(
      "UPDATE transfer_exceptions SET retry_count = retry_count + 1, status = 'Retried', resolved_at = NOW() WHERE id = $1",
      [req.params.id],
    );
    await appendAuditLog({
      actor: req.user.email || req.user.uid,
      actorUid: req.user.uid,
      actorRole: req.user.role,
      action: `Retried failed exchange exception ${req.params.id}`,
      target: "Exception Handling",
      severity: "Info",
    });
    res.json({ ok: true, id: req.params.id, status: "Retried" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/exceptions/:id/resolve", requireFirebaseAuth, requirePrivileged, async (req, res) => {
  try {
    await pool.query("UPDATE transfer_exceptions SET status = 'Resolved', resolved_at = NOW() WHERE id = $1", [
      req.params.id,
    ]);
    res.json({ ok: true, id: req.params.id, status: "Resolved" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Hash-Chained Audit Ledger
router.get("/audit-logs", requireFirebaseAuth, requirePrivileged, async (_req, res) => {
  try {
    const result = await pool.query("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200");
    res.json({
      auditLogs: result.rows.map((r) => ({
        id: r.id,
        actor: r.actor,
        actorUid: r.actor_uid,
        actorRole: r.actor_role,
        action: r.action,
        target: r.target,
        whatChanged: r.what_changed,
        changes: r.changes,
        severity: r.severity,
        prevHash: r.prev_hash,
        hash: r.hash,
        timestamp: r.timestamp,
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : "",
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/audit-logs", requireFirebaseAuth, async (req, res) => {
  try {
    const b = req.body || {};
    const entry = await appendAuditLog({
      actor: b.actor || req.user.name || req.user.email,
      actorUid: req.user.uid,
      actorRole: req.user.role,
      action: b.action || "Audit event",
      target: b.target || "Portal",
      whatChanged: b.whatChanged || b.action || "",
      changes: b.changes || {},
      severity: b.severity || "Info",
    });
    res.status(201).json({ ok: true, entry });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Interoperability Monitoring Dashboard Metrics (SIH 26129)
router.get("/monitoring/metrics", requireFirebaseAuth, requirePrivileged, async (_req, res) => {
  try {
    const [dbHealth, summaryRes, perfRes] = await Promise.all([
      checkDbHealth(),
      pool.query(`
        SELECT
          (SELECT count(*)::int FROM users WHERE role = 'citizen') AS citizens,
          (SELECT count(*)::int FROM admins) AS admins,
          (SELECT count(*)::int FROM officers) AS officers,
          (SELECT count(*)::int FROM applications) AS applications,
          (SELECT count(*)::int FROM applications WHERE status IN ('Pending','In Review','Under Review')) AS active_applications,
          (SELECT count(*)::int FROM applications WHERE status = 'Approved') AS approved_applications,
          (SELECT count(*)::int FROM citizen_documents) AS documents,
          (SELECT count(*)::int FROM citizen_consents WHERE status = 'Active') AS active_consents,
          (SELECT count(*)::int FROM department_connectors WHERE status = 'Connected') AS connected_portals,
          (SELECT count(*)::int FROM department_api_keys WHERE status = 'Active') AS active_api_keys,
          (SELECT count(*)::int FROM department_transfers) AS total_transfers,
          (SELECT count(*)::int FROM transfer_exceptions WHERE status = 'Open') AS open_exceptions,
          (SELECT count(*)::int FROM audit_logs) AS audit_entries,
          (SELECT COALESCE(ROUND(AVG(quality_score)), 100)::int FROM citizen_profiles) AS avg_data_quality_score,
          (SELECT COALESCE(ROUND(AVG(latency_ms)), 18)::int FROM department_transfers) AS avg_exchange_latency_ms
      `),
      pool.query(
        "SELECT target_department_name, count(*)::int AS transfers FROM department_transfers GROUP BY target_department_name ORDER BY transfers DESC LIMIT 10",
      ),
    ]);

    res.json({
      ok: true,
      dbHealth,
      metrics: summaryRes.rows[0] || {},
      byDepartment: perfRes.rows,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
