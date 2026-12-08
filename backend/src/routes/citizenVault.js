import crypto from "node:crypto";
import { Router } from "express";
import multer from "multer";
import { pool } from "../db.js";
import {
  requireFirebaseAuth,
  verifyDepartmentApiKey,
  verifyFirebaseIdToken,
  sha256Hex,
} from "../firebaseAuth.js";
import {
  appendAuditLog,
  getPublicBaseUrl,
  maskAadhaar,
  runDataQualityChecks,
  signDocumentUrl,
  verifyDocumentSig,
} from "../interoperability.js";
import {
  broadcastSse,
  formatDocumentRow,
  getCitizenBundle,
} from "../events.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

function decodeDataUrl(dataUrl) {
  const m = String(dataUrl || "").match(/^data:([^;]+);base64,(.+)$/s);
  if (!m) return null;
  return {
    mimeType: m[1] || "application/octet-stream",
    buffer: Buffer.from(m[2], "base64"),
  };
}

// Fetch citizen own complete PostgreSQL bundle
router.get("/citizen/me", requireFirebaseAuth, async (req, res) => {
  try {
    const bundle = await getCitizenBundle(req.user.uid, req);
    if (!bundle) {
      return res.json({ exists: false, uid: req.user.uid });
    }
    return res.json(bundle);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Save/upsert citizen master profile into PostgreSQL MDM
router.put("/citizen/me", requireFirebaseAuth, async (req, res) => {
  const uid = req.user.uid;
  const body = req.body || {};
  const pd = body.personalDetails || {};
  const cd = body.contactDetails || {};
  const idd = body.identityDetails || {};
  const ee = body.educationEmployment || {};
  const bank = body.bankDetails || {};
  const fam = body.familyDetails || {};
  const rawProfile = body.rawProfile || body.citizenProfile || body;

  const fullName =
    pd.fullName ||
    [pd.firstName, pd.middleName, pd.lastName].filter(Boolean).join(" ").trim() ||
    req.user.name ||
    "";
  const email = String(pd.officialEmail || body.email || req.user.email || "").toLowerCase();
  const aadhaarMask = body.aadhaarMask || maskAadhaar(idd.docNumber || idd.aadhaarNumber || "");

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

    const userRes = await client.query("SELECT user_meta FROM users WHERE uid = $1", [uid]);
    const prevMeta = userRes.rows[0]?.user_meta || {};
    const nextMeta = {
      ...prevMeta,
      ...(body.userMeta || {}),
      ...(body.citizenProfile ? { citizenProfile: body.citizenProfile } : {}),
      ...(body.eSign ? { eSign: body.eSign } : {}),
      ...(aadhaarMask ? { aadhaarMask } : {}),
      ...(body.digilockerLinked !== undefined ? { digilockerLinked: Boolean(body.digilockerLinked) } : {}),
      ...(body.isProfileLocked !== undefined ? { isProfileLocked: Boolean(body.isProfileLocked) } : {}),
    };

    await client.query(
      `INSERT INTO users (uid, email, name, display_name, role, user_meta, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,NOW())
       ON CONFLICT (uid) DO UPDATE SET
         email = CASE WHEN EXCLUDED.email <> '' THEN EXCLUDED.email ELSE users.email END,
         name = CASE WHEN EXCLUDED.name <> '' THEN EXCLUDED.name ELSE users.name END,
         user_meta = $6::jsonb,
         updated_at = NOW()`,
      [uid, email, fullName || "Citizen", fullName || "Citizen", req.user.role || "citizen", JSON.stringify(nextMeta)],
    );

    await client.query(
      `INSERT INTO citizen_profiles (
         uid, email, full_name, personal_details, contact_details,
         identity_details, education_employment, bank_details, family_details,
         raw_profile, quality_score, quality_issues, digilocker_linked, aadhaar_mask, is_profile_locked, updated_at
       ) VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6::jsonb,$7::jsonb,$8::jsonb,$9::jsonb,$10::jsonb,$11,$12::jsonb,$13,$14,$15,NOW())
       ON CONFLICT (uid) DO UPDATE SET
         email = CASE WHEN EXCLUDED.email <> '' THEN EXCLUDED.email ELSE citizen_profiles.email END,
         full_name = CASE WHEN EXCLUDED.full_name <> '' THEN EXCLUDED.full_name ELSE citizen_profiles.full_name END,
         personal_details = EXCLUDED.personal_details,
         contact_details = EXCLUDED.contact_details,
         identity_details = EXCLUDED.identity_details,
         education_employment = EXCLUDED.education_employment,
         bank_details = EXCLUDED.bank_details,
         family_details = EXCLUDED.family_details,
         raw_profile = EXCLUDED.raw_profile,
         quality_score = EXCLUDED.quality_score,
         quality_issues = EXCLUDED.quality_issues,
         digilocker_linked = EXCLUDED.digilocker_linked OR citizen_profiles.digilocker_linked,
         aadhaar_mask = CASE WHEN EXCLUDED.aadhaar_mask <> '' THEN EXCLUDED.aadhaar_mask ELSE citizen_profiles.aadhaar_mask END,
         is_profile_locked = EXCLUDED.is_profile_locked,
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
        JSON.stringify(rawProfile || {}),
        quality.score,
        JSON.stringify(quality.issues),
        Boolean(body.digilockerLinked),
        aadhaarMask,
        Boolean(body.isProfileLocked),
      ],
    );

    await client.query("COMMIT");
    const bundle = await getCitizenBundle(uid, req);
    broadcastSse("profile-updated", { uid, qualityScore: quality.score, updatedAt: new Date().toISOString() }, uid);
    return res.json({ ok: true, quality, ...bundle });
  } catch (err) {
    await client.query("ROLLBACK");
    return res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// List documents
router.get("/citizen/documents", requireFirebaseAuth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, uid, label, file_name, mime_type, size_bytes, (file_bytes IS NOT NULL) AS has_bytes, object_key, external_url, doc_number, sha256, verified, status, uploaded_at FROM citizen_documents WHERE uid = $1 ORDER BY uploaded_at DESC",
      [req.user.uid],
    );
    const baseUrl = getPublicBaseUrl(req);
    const docs = result.rows.map((r) => ({
      id: r.id,
      name: r.file_name,
      label: r.label,
      docType: r.label,
      mimeType: r.mime_type,
      size: Number(r.size_bytes || 0),
      url: r.has_bytes || r.object_key ? signDocumentUrl(r.id, baseUrl) : r.external_url || "",
      sha256: r.sha256 || "",
      verified: Boolean(r.verified),
      status: r.status,
      storage: r.has_bytes || r.object_key ? "docker-postgres" : "external",
      uploadedAt: r.uploaded_at ? new Date(r.uploaded_at).toISOString() : "",
    }));
    res.json({ documents: docs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Upload document (multipart OR JSON base64 dataURL / external URL) stored cleanly in PostgreSQL BYTEA
router.post(
  "/citizen/documents",
  requireFirebaseAuth,
  upload.single("file"),
  async (req, res) => {
    try {
      const uid = req.user.uid;
      const docId = req.body?.id || crypto.randomUUID();
      const label = String(req.body?.docType || req.body?.label || "Identity").trim() || "Document";
      const docNumber = String(req.body?.docNumber || "").trim();

      let fileName = String(req.body?.name || req.file?.originalname || "document.pdf");
      let mimeType = req.file?.mimetype || "application/octet-stream";
      let fileBytes = req.file?.buffer || null;
      let externalUrl = "";

      if (!fileBytes && req.body?.url) {
        const decoded = decodeDataUrl(req.body.url);
        if (decoded) {
          mimeType = decoded.mimeType;
          fileBytes = decoded.buffer;
        } else {
          externalUrl = String(req.body.url);
        }
      }

      const sizeBytes = Number(req.body?.size || fileBytes?.length || 0);
      const checksum = req.body?.sha256 || (fileBytes ? sha256Hex(fileBytes) : sha256Hex(`${uid}:${fileName}`));

      const insertRes = await pool.query(
        `INSERT INTO citizen_documents
         (id, uid, label, file_name, mime_type, size_bytes, file_bytes, external_url, doc_number, sha256, verified, status, uploaded_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE,'Stored in Docker PostgreSQL Vault',NOW())
         ON CONFLICT (id) DO UPDATE SET
           file_name = EXCLUDED.file_name,
           mime_type = EXCLUDED.mime_type,
           size_bytes = EXCLUDED.size_bytes,
           file_bytes = COALESCE(EXCLUDED.file_bytes, citizen_documents.file_bytes),
           sha256 = EXCLUDED.sha256,
           uploaded_at = NOW()
         RETURNING id, uid, label, file_name, mime_type, size_bytes, (file_bytes IS NOT NULL) AS has_bytes, external_url, doc_number, sha256, verified, status, uploaded_at`,
        [docId, uid, label, fileName, mimeType, sizeBytes, fileBytes, externalUrl, docNumber, checksum],
      );

      const formatted = formatDocumentRow(
        { ...insertRes.rows[0], file_bytes: insertRes.rows[0].has_bytes ? true : null },
        req,
      );

      await pool.query(
        `INSERT INTO citizen_events (id, uid, type, title, body, tone, status)
         VALUES ($1,$2,'document-uploaded','Document uploaded',$3,'blue','Completed')`,
        [`EVT-${crypto.randomBytes(3).toString("hex")}`, uid, `${fileName} stored securely in Docker PostgreSQL.`],
      );

      return res.status(201).json({ ok: true, document: formatted });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  },
);

router.delete("/citizen/documents/:docId", requireFirebaseAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    const { docId } = req.params;
    const del = await pool.query(
      "DELETE FROM citizen_documents WHERE id = $1 AND uid = $2 RETURNING file_name",
      [docId, uid],
    );
    if (del.rows.length === 0) {
      return res.status(404).json({ error: "Document not found" });
    }
    await pool.query(
      `INSERT INTO citizen_events (id, uid, type, title, body, tone, status)
       VALUES ($1,$2,'document-deleted','Document removed',$3,'red','Completed')`,
      [`EVT-${crypto.randomBytes(3).toString("hex")}`, uid, `${del.rows[0].file_name} removed from your Docker Vault.`],
    );
    return res.json({ ok: true, deletedId: docId });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Download binary file from PostgreSQL BYTEA
router.get("/documents/:docId/download", async (req, res) => {
  try {
    const { docId } = req.params;
    const { exp, sig } = req.query;

    let authorized = verifyDocumentSig(docId, exp, sig);
    let requesterUid = null;
    let requesterRole = "citizen";

    if (!authorized && req.headers["x-praaman-api-key"]) {
      const check = await verifyDepartmentApiKey(String(req.headers["x-praaman-api-key"]));
      authorized = check.valid;
    }

    if (!authorized && req.headers.authorization?.startsWith("Bearer ")) {
      const fbUser = await verifyFirebaseIdToken(req.headers.authorization.slice(7).trim());
      requesterUid = fbUser.uid;
      authorized = true;
      const roleRes = await pool.query("SELECT role FROM users WHERE uid = $1", [requesterUid]);
      requesterRole = roleRes.rows[0]?.role || "citizen";
    }

    if (!authorized) {
      return res.status(401).json({ error: "Unauthorized document download" });
    }

    const result = await pool.query("SELECT * FROM citizen_documents WHERE id = $1", [docId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Document not found" });
    }
    const row = result.rows[0];
    if (
      requesterUid &&
      row.uid !== requesterUid &&
      requesterRole !== "admin" &&
      requesterRole !== "officer"
    ) {
      return res.status(403).json({ error: "Forbidden" });
    }

    if (row.file_bytes) {
      res.setHeader("Content-Type", row.mime_type || "application/octet-stream");
      res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(row.file_name)}"`);
      return res.send(row.file_bytes);
    }

    if (row.external_url) {
      return res.redirect(row.external_url);
    }
    return res.status(404).json({ error: "Binary file data unavailable" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Upload user profile avatar into PostgreSQL BYTEA & persist permanent avatar URL
router.post(
  "/citizen/avatar",
  requireFirebaseAuth,
  upload.single("file"),
  async (req, res) => {
    try {
      const uid = req.user.uid;
      let mimeType = req.file?.mimetype || "image/jpeg";
      let fileBytes = req.file?.buffer || null;
      let fileName = String(req.body?.name || req.file?.originalname || "avatar.jpg");

      if (!fileBytes && req.body?.url) {
        const decoded = decodeDataUrl(req.body.url);
        if (decoded) {
          mimeType = decoded.mimeType;
          fileBytes = decoded.buffer;
        }
      }

      if (!fileBytes || fileBytes.length === 0) {
        return res.status(400).json({ error: "No image data provided" });
      }
      if (!String(mimeType).startsWith("image/")) {
        return res.status(400).json({ error: "Avatar must be an image file" });
      }

      const avatarDocId = `avatar-${uid}`;
      const checksum = sha256Hex(fileBytes);

      await pool.query(
        `INSERT INTO citizen_documents
         (id, uid, label, file_name, mime_type, size_bytes, file_bytes, sha256, verified, status, uploaded_at)
         VALUES ($1,$2,'Profile Photo',$3,$4,$5,$6,$7,TRUE,'Stored in Docker PostgreSQL Vault',NOW())
         ON CONFLICT (id) DO UPDATE SET
           file_name = EXCLUDED.file_name,
           mime_type = EXCLUDED.mime_type,
           size_bytes = EXCLUDED.size_bytes,
           file_bytes = EXCLUDED.file_bytes,
           sha256 = EXCLUDED.sha256,
           uploaded_at = NOW()`,
        [avatarDocId, uid, fileName, mimeType, fileBytes.length, fileBytes, checksum],
      );

      const baseUrl = getPublicBaseUrl(req);
      const photoUrl = `${baseUrl}/api/avatars/${encodeURIComponent(uid)}?v=${Date.now()}`;

      await pool.query(
        `INSERT INTO users (uid, email, name, display_name, role, photo_url, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,NOW())
         ON CONFLICT (uid) DO UPDATE SET
           photo_url = $6,
           updated_at = NOW()`,
        [
          uid,
          req.user.email || "",
          req.user.name || "Citizen",
          req.user.name || "Citizen",
          req.user.role || "citizen",
          photoUrl,
        ],
      );

      broadcastSse("profile-updated", { uid, photoURL: photoUrl, updatedAt: new Date().toISOString() }, uid);
      return res.status(201).json({ ok: true, url: photoUrl });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  },
);

// Public-safe avatar stream from PostgreSQL BYTEA (never exposes non-avatar vault documents)
router.get("/avatars/:uid", async (req, res) => {
  try {
    const avatarDocId = `avatar-${req.params.uid}`;
    const result = await pool.query(
      "SELECT file_bytes, mime_type, external_url FROM citizen_documents WHERE id = $1 AND uid = $2",
      [avatarDocId, req.params.uid],
    );
    const row = result.rows[0];
    if (!row) {
      return res.status(404).json({ error: "Avatar not found" });
    }
    if (row.file_bytes) {
      res.setHeader("Content-Type", row.mime_type || "image/jpeg");
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.send(row.file_bytes);
    }
    if (row.external_url) {
      return res.redirect(row.external_url);
    }
    return res.status(404).json({ error: "Avatar image unavailable" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Consents
router.get("/citizen/consents", requireFirebaseAuth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM citizen_consents WHERE uid = $1 ORDER BY granted_at DESC",
      [req.user.uid],
    );
    res.json({
      consents: result.rows.map((r) => ({
        id: r.id,
        uid: r.uid,
        dept: r.dept,
        purpose: r.purpose,
        fields: r.fields || [],
        durationDays: r.duration_days,
        status: r.status,
        grantedAt: r.granted_at ? new Date(r.granted_at).toISOString() : "",
        revokedAt: r.revoked_at ? new Date(r.revoked_at).toISOString() : null,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/citizen/consents", requireFirebaseAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    const { dept, fields = [], purpose = "Inter-department service delivery", durationDays = 90 } = req.body || {};
    const id = `CNS-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    await pool.query(
      `INSERT INTO citizen_consents (id, uid, dept, purpose, fields, duration_days, status, granted_at)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6,'Active',NOW())`,
      [id, uid, String(dept || "Linked Department"), String(purpose), JSON.stringify(fields), Number(durationDays || 90)],
    );
    const evtId = `EVT-${crypto.randomBytes(3).toString("hex")}`;
    await pool.query(
      `INSERT INTO citizen_events (id, uid, type, title, body, tone, department, requested, purpose, status)
       VALUES ($1,$2,'consent-granted',$3,$4,'green',$5,$6,$7,'Authorized')`,
      [evtId, uid, "Consent granted", `${dept}: shared ${fields.join(", ")}`, dept, fields.join(", "), purpose],
    );
    broadcastSse("citizen-event", { id: evtId, uid, type: "consent-granted", department: dept, status: "Authorized", createdAt: new Date().toISOString() }, uid);
    res.status(201).json({ ok: true, id, dept, fields, status: "Active" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/citizen/consents/:id/revoke", requireFirebaseAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    const { id } = req.params;
    const upd = await pool.query(
      "UPDATE citizen_consents SET status = 'Revoked', revoked_at = NOW() WHERE id = $1 AND uid = $2 RETURNING dept",
      [id, uid],
    );
    const dept = req.body?.deptName || upd.rows[0]?.dept || "Department";
    const evtId = `EVT-${crypto.randomBytes(3).toString("hex")}`;
    await pool.query(
      `INSERT INTO citizen_events (id, uid, type, title, body, tone, department, status)
       VALUES ($1,$2,'consent-revoked','Consent revoked',$3,'red',$4,'Revoked')`,
      [evtId, uid, `Revoked consent for ${dept}.`, dept],
    );
    broadcastSse("citizen-event", { id: evtId, uid, type: "consent-revoked", department: dept, status: "Revoked", createdAt: new Date().toISOString() }, uid);
    res.json({ ok: true, id, status: "Revoked" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Events & Notifications
router.get("/citizen/events", requireFirebaseAuth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM citizen_events WHERE uid = $1 ORDER BY created_at DESC LIMIT 100",
      [req.user.uid],
    );
    res.json({
      events: result.rows.map((e) => ({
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
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/citizen/events", requireFirebaseAuth, async (req, res) => {
  try {
    const b = req.body || {};
    const id = `EVT-${crypto.randomBytes(4).toString("hex")}`;
    await pool.query(
      `INSERT INTO citizen_events (id, uid, type, title, body, tone, department, department_id, requested, purpose, status, read)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,FALSE)`,
      [
        id,
        req.user.uid,
        b.type || "info",
        b.title || "Account activity",
        b.body || "",
        b.tone || "blue",
        b.department || "",
        b.departmentId || "",
        b.requested || "",
        b.purpose || "",
        b.status || "Completed",
      ],
    );
    const payload = { id, uid: req.user.uid, ...b, createdAt: new Date().toISOString() };
    broadcastSse("citizen-event", payload, req.user.uid);
    res.status(201).json(payload);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/citizen/events/:id/read", requireFirebaseAuth, async (req, res) => {
  try {
    await pool.query("UPDATE citizen_events SET read = $1 WHERE id = $2 AND uid = $3", [
      Boolean(req.body?.read ?? true),
      req.params.id,
      req.user.uid,
    ]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/citizen/events/read-all", requireFirebaseAuth, async (req, res) => {
  try {
    await pool.query("UPDATE citizen_events SET read = TRUE WHERE uid = $1", [req.user.uid]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/citizen/notifications", requireFirebaseAuth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM citizen_notifications WHERE uid = $1 ORDER BY created_at DESC LIMIT 60",
      [req.user.uid],
    );
    res.json({
      notifications: result.rows.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        read: Boolean(n.read),
        timestamp: n.created_at ? new Date(n.created_at).toISOString() : "",
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/citizen/notifications", requireFirebaseAuth, async (req, res) => {
  try {
    const id = `NTF-${crypto.randomBytes(4).toString("hex")}`;
    const { type = "info", title = "", message = "" } = req.body || {};
    await pool.query(
      "INSERT INTO citizen_notifications (id, uid, type, title, message, read) VALUES ($1,$2,$3,$4,$5,FALSE)",
      [id, req.user.uid, type, title, message],
    );
    broadcastSse("notification", { id, uid: req.user.uid, type, title, message }, req.user.uid);
    res.status(201).json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/citizen/notifications/read-all", requireFirebaseAuth, async (req, res) => {
  try {
    await pool.query("UPDATE citizen_notifications SET read = TRUE WHERE uid = $1", [req.user.uid]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// AI Chats
router.get("/citizen/chats", requireFirebaseAuth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM ai_chat_sessions WHERE uid = $1 ORDER BY updated_at DESC",
      [req.user.uid],
    );
    res.json({
      sessions: result.rows.map((r) => ({
        id: r.session_id,
        title: r.title,
        messages: r.messages || [],
        isActive: r.is_active,
        updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : "",
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/citizen/chats/:sessionId", requireFirebaseAuth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM ai_chat_sessions WHERE uid = $1 AND session_id = $2",
      [req.user.uid, req.params.sessionId],
    );
    if (result.rows.length === 0) return res.json(null);
    const r = result.rows[0];
    return res.json({
      id: r.session_id,
      title: r.title,
      messages: r.messages || [],
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : "",
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.put("/citizen/chats/:sessionId", requireFirebaseAuth, async (req, res) => {
  try {
    const { title = "Chat Session", messages = [] } = req.body || {};
    await pool.query(
      `INSERT INTO ai_chat_sessions (uid, session_id, title, messages, updated_at)
       VALUES ($1,$2,$3,$4::jsonb,NOW())
       ON CONFLICT (uid, session_id) DO UPDATE SET
         title = EXCLUDED.title,
         messages = EXCLUDED.messages,
         updated_at = NOW()`,
      [req.user.uid, req.params.sessionId, String(title).slice(0, 120), JSON.stringify(messages)],
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/citizen/chats/:sessionId", requireFirebaseAuth, async (req, res) => {
  try {
    await pool.query("DELETE FROM ai_chat_sessions WHERE uid = $1 AND session_id = $2", [
      req.user.uid,
      req.params.sessionId,
    ]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/citizen/chats", requireFirebaseAuth, async (req, res) => {
  try {
    await pool.query("DELETE FROM ai_chat_sessions WHERE uid = $1", [req.user.uid]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/citizen/chats-active", requireFirebaseAuth, async (req, res) => {
  try {
    const { sessionId } = req.body || {};
    await pool.query("UPDATE ai_chat_sessions SET is_active = (session_id = $1) WHERE uid = $2", [
      sessionId || "",
      req.user.uid,
    ]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DPDP Rights: Full JSON Export & Data Erasure
router.get("/citizen/export", requireFirebaseAuth, async (req, res) => {
  try {
    const bundle = await getCitizenBundle(req.user.uid, req);
    const chatsRes = await pool.query(
      "SELECT session_id, title, messages, updated_at FROM ai_chat_sessions WHERE uid = $1",
      [req.user.uid],
    );
    res.json({
      exportedAt: new Date().toISOString(),
      engine: "docker-postgresql",
      profile: bundle || { uid: req.user.uid },
      applications: bundle?.applications || [],
      auditEvents: bundle?.events || [],
      consents: bundle?.consents || [],
      transfers: bundle?.transfers || [],
      documents: bundle?.documents || [],
      aiChats: chatsRes.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/citizen/me", requireFirebaseAuth, async (req, res) => {
  const uid = req.user.uid;
  try {
    await Promise.all([
      pool.query("DELETE FROM applications WHERE citizen_uid = $1", [uid]),
      pool.query("DELETE FROM citizen_consents WHERE uid = $1", [uid]),
      pool.query("DELETE FROM citizen_documents WHERE uid = $1", [uid]),
      pool.query("DELETE FROM citizen_schemes WHERE uid = $1", [uid]),
      pool.query("DELETE FROM citizen_events WHERE uid = $1", [uid]),
      pool.query("DELETE FROM citizen_notifications WHERE uid = $1", [uid]),
      pool.query("DELETE FROM ai_chat_sessions WHERE uid = $1", [uid]),
      pool.query("DELETE FROM citizen_profiles WHERE uid = $1", [uid]),
      pool.query("DELETE FROM users WHERE uid = $1", [uid]),
    ]);
    await appendAuditLog({
      actor: req.user.email || uid,
      actorUid: uid,
      actorRole: "citizen",
      action: "Citizen exercised DPDP Right to Erasure across PostgreSQL records",
      target: "Citizen Vault",
      severity: "Warning",
    });
    res.json({ ok: true, deletedUid: uid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
