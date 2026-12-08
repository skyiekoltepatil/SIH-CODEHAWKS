import crypto from "node:crypto";
import { Router } from "express";
import { pool } from "../db.js";
import {
  requireAdmin,
  requireFirebaseAuth,
  requirePrivileged,
} from "../firebaseAuth.js";
import { appendAuditLog } from "../interoperability.js";
import { broadcastSse } from "../events.js";

const router = Router();

function inferDepartmentKey(deptName = "") {
  const s = String(deptName).toLowerCase();
  if (s.includes("scholar")) return "scholarship";
  if (s.includes("revenue") || s.includes("income")) return "revenue";
  if (s.includes("health") || s.includes("mohfw")) return "health";
  return "default";
}

function formatAppRow(r) {
  return {
    id: r.app_id,
    appId: r.app_id,
    uid: r.citizen_uid,
    citizenUid: r.citizen_uid,
    citizenName: r.citizen_name,
    schemeId: r.scheme_id,
    schemeName: r.scheme_name,
    department: r.department,
    aadhaarMask: r.aadhaar_mask || "",
    district: r.district || "",
    amount: r.amount || "",
    assignedOfficerUid: r.assigned_officer_uid,
    assignedOfficerName: r.assigned_officer_name,
    status: r.status,
    currentStep: r.current_step,
    totalSteps: r.total_steps,
    steps: Array.isArray(r.steps) ? r.steps : [],
    remarks: r.remarks || "",
    desc: r.remarks || "",
    reviewedBy: r.reviewed_by || "",
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : null,
    reviewHistory: Array.isArray(r.review_history) ? r.review_history : [],
    history: Array.isArray(r.review_history) ? r.review_history : [],
    dpdpScope: Array.isArray(r.dpdp_scope) ? r.dpdp_scope : ["basic", "identity", "address"],
    slaHours: Number(r.sla_hours || 72),
    ...(r.payload || {}),
    dateApplied: r.submitted_at ? new Date(r.submitted_at).toISOString() : "",
    timestamp: r.updated_at ? new Date(r.updated_at).toISOString() : "",
  };
}

// Unified application list (Citizen = own, Officer/Admin = cross-department view)
router.get("/applications", requireFirebaseAuth, async (req, res) => {
  try {
    const isPrivileged = req.user.role === "admin" || req.user.role === "officer";
    const result = isPrivileged && req.query.scope !== "self"
      ? await pool.query("SELECT * FROM applications ORDER BY updated_at DESC LIMIT 300")
      : await pool.query("SELECT * FROM applications WHERE citizen_uid = $1 ORDER BY submitted_at DESC", [req.user.uid]);

    res.json({ applications: result.rows.map(formatAppRow) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Submit application (eliminates duplicate re-entry by pre-hydrating from workflow + master profile)
router.post("/applications", requireFirebaseAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    const b = req.body || {};
    const countRes = await pool.query("SELECT count(*)::int AS cnt FROM applications WHERE citizen_uid = $1", [uid]);
    const nextNum = 1001 + Number(countRes.rows[0]?.cnt || 0);
    const appId = String(b.appId || `APP-2026-${nextNum}-${crypto.randomBytes(1).toString("hex").toUpperCase()}`);

    const wfKey = inferDepartmentKey(b.department || b.schemeName);
    const wfRes = await pool.query("SELECT * FROM workflow_definitions WHERE department_id = $1", [wfKey]);
    const wf = wfRes.rows[0] || (await pool.query("SELECT * FROM workflow_definitions WHERE department_id = 'default'")).rows[0];
    const configuredStages = Array.isArray(wf?.stages) && wf.stages.length > 0
      ? wf.stages
      : [
          { label: "Submitted" },
          { label: "Document Verification" },
          { label: "Field Review" },
          { label: "Final Approval" },
        ];

    const nowIso = new Date().toISOString();
    const steps = Array.isArray(b.steps) && b.steps.length > 0
      ? b.steps
      : configuredStages.map((st, idx) => ({
          label: st.label || st.key,
          done: idx === 0,
          ...(idx === 0 ? { at: nowIso } : {}),
        }));

    const schemeName = String(b.schemeName || b.name || "Government Welfare Scheme");
    const department = String(b.department || wf?.department_name || "Government of India");
    const status = String(b.status || "Pending");
    const remarks = String(b.remarks || b.desc || "Application submitted cleanly via PRAAMAN Interoperability Hub.");

    await pool.query(
      `INSERT INTO applications (
         app_id, citizen_uid, citizen_name, scheme_id, scheme_name, department,
         aadhaar_mask, district, amount, status, current_step, total_steps, steps,
         remarks, review_history, dpdp_scope, payload, sla_hours, submitted_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,$15::jsonb,$16::jsonb,$17::jsonb,$18,NOW(),NOW())
       ON CONFLICT (app_id) DO UPDATE SET
         status = EXCLUDED.status,
         remarks = EXCLUDED.remarks,
         payload = EXCLUDED.payload,
         updated_at = NOW()`,
      [
        appId,
        uid,
        String(b.citizenName || b.applicantName || req.user.name || "Citizen"),
        String(b.schemeId || "SCH-001"),
        schemeName,
        department,
        String(b.aadhaarMask || ""),
        String(b.district || ""),
        String(b.amount || ""),
        status,
        Number(b.currentStep || 1),
        steps.length,
        JSON.stringify(steps),
        remarks,
        JSON.stringify([{ at: nowIso, event: `Application recorded with status ${status}` }]),
        JSON.stringify(b.dpdpScope || wf?.required_scopes || ["basic", "identity", "address"]),
        JSON.stringify(b),
        Number(wf?.sla_hours || 72),
      ],
    );

    // Mirror into citizen_schemes so linked mock portals (Site B/C/D) stay consistent
    await pool.query(
      `INSERT INTO citizen_schemes (uid, id, scheme_name, department, category, status, benefit, reference_id, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
       ON CONFLICT (uid, id) DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()`,
      [uid, String(b.schemeId || appId), schemeName, department, "Government Scheme", status, String(b.amount || ""), appId],
    );

    await Promise.all([
      pool.query(
        `INSERT INTO citizen_events (id, uid, type, title, body, tone, department, status)
         VALUES ($1,$2,'application-submitted','Application submitted',$3,'blue',$4,'Completed')`,
        [`EVT-${crypto.randomBytes(3).toString("hex")}`, uid, `${schemeName} (${appId}) queued in workflow engine.`, department],
      ),
      pool.query(
        `INSERT INTO citizen_notifications (id, uid, type, title, message, read)
         VALUES ($1,$2,'info','Application Submitted',$3,FALSE)`,
        [`NTF-${crypto.randomBytes(3).toString("hex")}`, uid, `Your application for ${schemeName} (${appId}) was submitted.`],
      ),
      appendAuditLog({
        actor: b.citizenName || req.user.name || req.user.email,
        actorUid: uid,
        actorRole: req.user.role || "citizen",
        action: `Submitted application ${appId} (${schemeName})`,
        target: "Applications",
        whatChanged: `Created unified application under ${department}`,
        severity: "Info",
      }),
    ]);

    const saved = await pool.query("SELECT * FROM applications WHERE app_id = $1", [appId]);
    const formatted = formatAppRow(saved.rows[0]);
    broadcastSse("application-updated", formatted, uid);
    res.status(201).json({ ok: true, application: formatted });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Officer / Admin workflow status transition
router.patch("/applications/:appId/status", requireFirebaseAuth, requirePrivileged, async (req, res) => {
  try {
    const { appId } = req.params;
    const { status, remarks } = req.body || {};
    const existing = await pool.query("SELECT * FROM applications WHERE app_id = $1", [appId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: "Application not found" });
    }
    const row = existing.rows[0];
    const nowIso = new Date().toISOString();
    const actor = req.user.name || req.user.email || "Officer Desk";

    const steps = Array.isArray(row.steps) ? [...row.steps] : [];
    let currentStep = Number(row.current_step || 1);
    if (status === "In Review" || status === "Under Review") currentStep = Math.min(steps.length || 4, 2);
    else if (status === "Escalated") currentStep = Math.min(steps.length || 4, 3);
    else if (status === "Approved" || status === "Rejected") currentStep = steps.length || 4;

    const updatedSteps = steps.map((st, idx) => ({
      ...st,
      done: idx < currentStep || status === "Approved",
      ...(idx + 1 === currentStep ? { at: nowIso } : {}),
    }));

    const reviewHistory = [
      { at: nowIso, event: `Status updated to ${status} by ${actor}${remarks ? ` (${remarks})` : ""}` },
      ...(Array.isArray(row.review_history) ? row.review_history : []),
    ].slice(0, 50);

    await pool.query(
      `UPDATE applications
       SET status = $1,
           remarks = COALESCE($2, remarks),
           reviewed_by = $3,
           reviewed_at = NOW(),
           current_step = $4,
           steps = $5::jsonb,
           review_history = $6::jsonb,
           assigned_officer_uid = $7,
           updated_at = NOW()
       WHERE app_id = $8`,
      [
        status,
        remarks !== undefined ? String(remarks) : null,
        actor,
        currentStep,
        JSON.stringify(updatedSteps),
        JSON.stringify(reviewHistory),
        req.user.uid,
        appId,
      ],
    );

    await pool.query(
      "UPDATE citizen_schemes SET status = $1, updated_at = NOW() WHERE uid = $2 AND (reference_id = $3 OR id = $4)",
      [status, row.citizen_uid, appId, row.scheme_id],
    );

    await Promise.all([
      pool.query(
        `INSERT INTO citizen_notifications (id, uid, type, title, message, read)
         VALUES ($1,$2,$3,$4,$5,FALSE)`,
        [
          `NTF-${crypto.randomBytes(3).toString("hex")}`,
          row.citizen_uid,
          status === "Rejected" ? "warning" : "success",
          `Application ${status}`,
          `${row.scheme_name} (${appId}) is now ${status}.${remarks ? ` Note: ${remarks}` : ""}`,
        ],
      ),
      appendAuditLog({
        actor,
        actorUid: req.user.uid,
        actorRole: req.user.role,
        action: `${status} Application ${appId} (${row.scheme_name})`,
        target: "Applications",
        severity: status === "Approved" ? "Auth" : status === "Rejected" ? "Warning" : "Info",
      }),
    ]);

    const updated = await pool.query("SELECT * FROM applications WHERE app_id = $1", [appId]);
    const formatted = formatAppRow(updated.rows[0]);
    broadcastSse("application-updated", formatted, row.citizen_uid);
    res.json({ ok: true, application: formatted });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/applications/:appId", requireFirebaseAuth, async (req, res) => {
  try {
    const del = await pool.query(
      "DELETE FROM applications WHERE app_id = $1 AND citizen_uid = $2 RETURNING scheme_name",
      [req.params.appId, req.user.uid],
    );
    if (del.rows.length === 0) return res.status(404).json({ error: "Application not found" });
    await pool.query("DELETE FROM citizen_schemes WHERE uid = $1 AND reference_id = $2", [
      req.user.uid,
      req.params.appId,
    ]);
    res.json({ ok: true, deletedId: req.params.appId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Configurable Workflow Orchestration
router.get("/workflows", requireFirebaseAuth, async (_req, res) => {
  try {
    const result = await pool.query("SELECT * FROM workflow_definitions ORDER BY department_name ASC");
    res.json({
      workflows: result.rows.map((w) => ({
        departmentId: w.department_id,
        departmentName: w.department_name,
        stages: w.stages || [],
        slaHours: Number(w.sla_hours || 72),
        requiredScopes: w.required_scopes || [],
        autoPrefill: Boolean(w.auto_prefill),
        updatedBy: w.updated_by,
        updatedAt: w.updated_at ? new Date(w.updated_at).toISOString() : "",
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/workflows/:departmentId", requireFirebaseAuth, requireAdmin, async (req, res) => {
  try {
    const { departmentId } = req.params;
    const { departmentName, stages = [], slaHours = 72, requiredScopes = [], autoPrefill = true } = req.body || {};
    await pool.query(
      `INSERT INTO workflow_definitions (department_id, department_name, stages, sla_hours, required_scopes, auto_prefill, updated_by, updated_at)
       VALUES ($1,$2,$3::jsonb,$4,$5::jsonb,$6,$7,NOW())
       ON CONFLICT (department_id) DO UPDATE SET
         department_name = EXCLUDED.department_name,
         stages = EXCLUDED.stages,
         sla_hours = EXCLUDED.sla_hours,
         required_scopes = EXCLUDED.required_scopes,
         auto_prefill = EXCLUDED.auto_prefill,
         updated_by = EXCLUDED.updated_by,
         updated_at = NOW()`,
      [
        departmentId,
        departmentName || departmentId,
        JSON.stringify(stages),
        Number(slaHours || 72),
        JSON.stringify(requiredScopes),
        Boolean(autoPrefill),
        req.user.email || req.user.uid,
      ],
    );
    await appendAuditLog({
      actor: req.user.name || req.user.email,
      actorUid: req.user.uid,
      actorRole: req.user.role,
      action: `Updated configurable workflow for ${departmentName || departmentId}`,
      target: "Workflow Orchestration",
      severity: "Info",
    });
    res.json({ ok: true, departmentId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Grievances / Interoperability Redressal
router.get("/grievances", requireFirebaseAuth, async (req, res) => {
  try {
    const isPriv = req.user.role === "admin" || req.user.role === "officer";
    const result = isPriv
      ? await pool.query("SELECT * FROM grievances ORDER BY updated_at DESC LIMIT 100")
      : await pool.query("SELECT * FROM grievances WHERE citizen_uid = $1 ORDER BY updated_at DESC", [req.user.uid]);
    res.json({
      grievances: result.rows.map((g) => ({
        id: g.id,
        citizenUid: g.citizen_uid,
        citizenName: g.citizen_name,
        category: g.category,
        priority: g.priority,
        subject: g.subject,
        description: g.description,
        status: g.status,
        sla: g.sla,
        officerNote: g.officer_note,
        openedAt: g.opened_at ? new Date(g.opened_at).toLocaleString("en-IN") : "",
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/grievances", requireFirebaseAuth, async (req, res) => {
  try {
    const b = req.body || {};
    const id = `GRV-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    await pool.query(
      `INSERT INTO grievances (id, citizen_uid, citizen_name, category, priority, subject, description, status, sla)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'Open',$8)`,
      [
        id,
        req.user.uid,
        b.citizenName || req.user.name || "Citizen",
        b.category || "Interoperability",
        b.priority || "Medium",
        b.subject || "Cross-department record mismatch",
        b.description || "",
        b.sla || "24h SLA",
      ],
    );
    res.status(201).json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/grievances/:id", requireFirebaseAuth, requirePrivileged, async (req, res) => {
  try {
    const { status = "Resolved", officerNote = "" } = req.body || {};
    const sla = status === "Resolved" ? "Closed within SLA" : "Active SLA";
    await pool.query(
      "UPDATE grievances SET status = $1, officer_note = $2, sla = $3, updated_at = NOW() WHERE id = $4",
      [status, officerNote, sla, req.params.id],
    );
    await appendAuditLog({
      actor: req.user.name || req.user.email,
      actorUid: req.user.uid,
      actorRole: req.user.role,
      action: `Grievance ${req.params.id} updated to ${status}`,
      target: "Grievances",
      severity: "Info",
    });
    res.json({ ok: true, id: req.params.id, status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
