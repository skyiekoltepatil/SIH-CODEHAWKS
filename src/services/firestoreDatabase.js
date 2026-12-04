/**
 * Structured Firestore Database Service for PRAAMAN Portal
 *
 * Implements the canonical Firestore hierarchy:
 * - users/{uid} (with profile, applications/, documents/, notifications/, consents/, accessHistory/)
 * - admins/{adminId}
 * - officers/{officerId}
 * - applications/{appId}
 * - auditLogs/{logId}
 * - departments/{deptId}
 */

import {
  collection,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  addDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase.js';

const hasSignedInFirebaseUser = () => Boolean(auth?.currentUser?.uid);

function stripUndefined(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export const INITIAL_ADMIN_RECORDS = [
  {
    id: 'ADMIN_UID_001',
    uid: 'ADMIN_UID_001',
    name: 'Bhushan Kolte',
    email: 'bhushankolte20@gmail.com',
    badgeId: 'ADM-ROOT-0001',
    designation: 'Chief Systems Architect & Root Custodian',
    department: 'National Identity Middleware Control Plane',
    accountStatus: 'Active',
    status: 'Active',
    permissions: {
      dashboard: true,
      applications: true,
      verification: true,
      citizens: true,
      schemes: true,
      departments: true,
      auditLogs: true,
      usersAndRoles: true,
      apiKeys: true,
    },
  },
  {
    id: 'ADMIN_UID_002',
    uid: 'ADMIN_UID_002',
    name: 'Ananya Deshmukh',
    email: 'thatskyie7@gmail.com',
    badgeId: 'ADM-ROOT-0002',
    designation: 'Security Governance & KMS Custodian',
    department: 'DPDP Compliance & Security Directorate',
    accountStatus: 'Active',
    status: 'Active',
    permissions: {
      dashboard: true,
      applications: true,
      verification: true,
      citizens: true,
      schemes: true,
      departments: true,
      auditLogs: true,
      usersAndRoles: true,
      apiKeys: true,
    },
  },
];

export const INITIAL_OFFICER_RECORDS = [
  {
    id: 'OFFICER_UID_001',
    uid: 'OFFICER_UID_001',
    officerId: 'OFF-MEITY-2048',
    badgeId: 'OFF-MEITY-2048',
    name: 'Shri Rajeshwar Kulkarni',
    email: 'r.kulkarni@meity.gov.in',
    mobile: '+91 98230 11223',
    designation: 'Senior Verification Officer',
    department: 'Ministry of Electronics & IT · DBT Cell',
    jurisdiction: 'Maharashtra State · Pune & Mumbai',
    assignments: ['APP-2026-11894', 'APP-2026-11855'],
    permissions: {
      applications: ['view', 'review', 'approve', 'reject'],
      citizens: ['view', 'verify'],
      verification: ['view', 'verify'],
      auditLogs: ['view'],
    },
    accountStatus: 'Active',
    status: 'Active',
  },
  {
    id: 'OFFICER_UID_002',
    uid: 'OFFICER_UID_002',
    officerId: 'OFF-NHA-3109',
    badgeId: 'OFF-NHA-3109',
    name: 'Dr. Kavita Deshpande',
    email: 'k.deshpande@nha.gov.in',
    mobile: '+91 98220 44556',
    designation: 'Zonal Healthcare Verification Officer',
    department: 'Ministry of Health & Family Welfare',
    jurisdiction: 'Nagpur & Vidarbha Division',
    assignments: ['APP-2026-11873', 'APP-2026-11792'],
    permissions: {
      applications: ['view', 'review', 'approve'],
      citizens: ['view'],
      verification: ['view', 'verify'],
      auditLogs: ['view'],
    },
    accountStatus: 'Active',
    status: 'Active',
  },
];

export async function upsertAdminRecord(adminId, data) {
  if (!hasSignedInFirebaseUser() || !adminId) return false;
  const now = new Date().toISOString();
  const payload = stripUndefined({
    uid: data.uid || adminId,
    name: String(data.name || 'System Administrator').slice(0, 120),
    email: String(data.email || '').toLowerCase().slice(0, 254),
    badgeId: String(data.badgeId || 'ADM-CUSTODIAN').slice(0, 64),
    designation: String(data.designation || 'Portal Administrator').slice(0, 150),
    department: String(data.department || 'PRAAMAN Control Plane').slice(0, 150),
    permissions: data.permissions || { dashboard: true, auditLogs: true },
    accountStatus: data.accountStatus || data.status || 'Active',
    status: data.status || data.accountStatus || 'Active',
    createdAt: data.createdAt || now,
    updatedAt: now,
  });
  await setDoc(doc(db, 'admins', adminId), payload, { merge: true });
  return true;
}

export async function upsertOfficerRecord(officerId, data) {
  if (!hasSignedInFirebaseUser() || !officerId) return false;
  const now = new Date().toISOString();
  const payload = stripUndefined({
    uid: data.uid || officerId,
    officerId: String(data.officerId || officerId).slice(0, 64),
    badgeId: String(data.badgeId || data.officerId || officerId).slice(0, 64),
    name: String(data.name || 'Department Officer').slice(0, 150),
    email: String(data.email || '').toLowerCase().slice(0, 254),
    mobile: String(data.mobile || '').slice(0, 32),
    designation: String(data.designation || data.role || 'Department Officer').slice(0, 150),
    department: String(data.department || 'General Administration').slice(0, 150),
    jurisdiction: String(data.jurisdiction || 'Statewide').slice(0, 150),
    assignments: Array.isArray(data.assignments) ? data.assignments.slice(0, 100) : [],
    permissions: data.permissions || { applications: ['view', 'review'] },
    accountStatus: data.accountStatus || data.status || 'Active',
    status: data.status || data.accountStatus || 'Active',
    createdAt: data.createdAt || now,
    updatedAt: now,
  });
  await setDoc(doc(db, 'officers', officerId), payload, { merge: true });
  return true;
}

export async function upsertDepartmentRecord(deptId, data) {
  if (!hasSignedInFirebaseUser() || !deptId) return false;
  const now = new Date().toISOString();
  const payload = stripUndefined({
    deptId: String(deptId).slice(0, 100),
    code: String(data.code || deptId).slice(0, 64),
    name: String(data.name || deptId).slice(0, 200),
    ministry: String(data.ministry || data.name || 'Government of India').slice(0, 200),
    endpoint: String(data.endpoint || 'https://api.praaman.gov.in/bridge').slice(0, 300),
    status: data.status || 'Connected',
    latencyMs: Number.isFinite(Number(data.latencyMs)) ? Number(data.latencyMs) : 28,
    uptime: String(data.uptime || '99.98%').slice(0, 32),
    description: String(data.description || 'Inter-departmental DPDP consented bridge').slice(0, 500),
    assignedOfficerUids: Array.isArray(data.assignedOfficerUids)
      ? data.assignedOfficerUids.slice(0, 50)
      : ['OFFICER_UID_001'],
    headOfficerUid: String(data.headOfficerUid || 'OFFICER_UID_001').slice(0, 128),
    jurisdictionScope: String(data.jurisdictionScope || 'National / State Federation').slice(0, 150),
    accessPolicies: data.accessPolicies || {
      requireExplicitConsent: true,
      dpdpMinimization: true,
      aes256PayloadEncryption: true,
      rateLimitPerMin: 120,
    },
    allowedScopes: Array.isArray(data.allowedScopes)
      ? data.allowedScopes.slice(0, 30)
      : ['basic', 'identity', 'address'],
    allowedDirections: Array.isArray(data.allowedDirections) ? data.allowedDirections : ['push', 'pull'],
    apiKeyPrefix: data.apiKeyPrefix || (typeof data.apiKey === 'string' ? data.apiKey.slice(0, 18) : 'prm_gw_active'),
    createdAt: data.createdAt || now,
    updatedAt: now,
  });
  await setDoc(doc(db, 'departments', deptId), payload, { merge: true });
  return true;
}

export async function upsertTopApplication(appId, data) {
  if (!hasSignedInFirebaseUser() || !appId) return false;
  const now = new Date().toISOString();
  const payload = stripUndefined({
    appId: String(appId).slice(0, 64),
    citizenUid: String(data.citizenUid || auth.currentUser.uid).slice(0, 128),
    citizenName: String(data.citizenName || 'Citizen Applicant').slice(0, 150),
    citizenAppPath: String(
      data.citizenAppPath || `users/${data.citizenUid || auth.currentUser.uid}/applications/${appId}`
    ).slice(0, 300),
    schemeId: String(data.schemeId || 'SCH-001').slice(0, 120),
    schemeName: String(data.schemeName || 'Government Welfare Scheme').slice(0, 250),
    department: String(data.department || 'Ministry of Electronics & IT').slice(0, 200),
    aadhaarMask: data.aadhaarMask ? String(data.aadhaarMask).slice(0, 32) : undefined,
    district: data.district ? String(data.district).slice(0, 150) : undefined,
    amount: data.amount ? String(data.amount).slice(0, 100) : undefined,
    assignedOfficerUid: data.assignedOfficerUid ? String(data.assignedOfficerUid).slice(0, 128) : 'OFFICER_UID_001',
    assignedOfficerName: data.assignedOfficerName
      ? String(data.assignedOfficerName).slice(0, 150)
      : 'Shri Rajeshwar Kulkarni',
    status: data.status || 'Pending',
    dpdpScope: Array.isArray(data.dpdpScope) ? data.dpdpScope.slice(0, 25) : undefined,
    remarks: data.remarks ? String(data.remarks).slice(0, 2000) : undefined,
    reviewedBy: data.reviewedBy ? String(data.reviewedBy).slice(0, 150) : undefined,
    reviewedAt: data.reviewedAt || undefined,
    reviewHistory: Array.isArray(data.reviewHistory || data.history)
      ? (data.reviewHistory || data.history).slice(0, 50)
      : [{ at: now, event: `Application recorded with status ${data.status || 'Pending'}` }],
    submittedAt: data.submittedAt ? String(data.submittedAt).slice(0, 64) : now,
    createdAt: data.createdAt || now,
    updatedAt: now,
  });
  await setDoc(doc(db, 'applications', appId), payload, { merge: true });
  return true;
}

export async function appendAuditLogRecord(entry) {
  if (!hasSignedInFirebaseUser()) return false;
  const now = new Date().toISOString();
  const docId = String(entry.id || `AUD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`).slice(0, 128);
  const payload = stripUndefined({
    id: docId,
    actor: String(entry.actor || auth.currentUser?.displayName || auth.currentUser?.email || 'System').slice(0, 150),
    actorUid: String(entry.actorUid || auth.currentUser?.uid || 'system').slice(0, 128),
    actorRole: String(entry.actorRole || 'user').slice(0, 64),
    action: String(entry.action || 'Action performed').slice(0, 500),
    target: String(entry.target || 'System').slice(0, 200),
    whatChanged: String(entry.whatChanged || entry.action || 'Record updated').slice(0, 500),
    changes: entry.changes && typeof entry.changes === 'object' ? entry.changes : undefined,
    severity: entry.severity || 'Info',
    prevHash: entry.prevHash ? String(entry.prevHash).slice(0, 128) : undefined,
    hash: entry.hash ? String(entry.hash).slice(0, 128) : undefined,
    timestamp: String(entry.timestamp || now).slice(0, 64),
    createdAt: now,
  });
  await setDoc(doc(db, 'auditLogs', docId), payload);
  return true;
}

export async function recordUserAccessHistory(uid, event) {
  if (!hasSignedInFirebaseUser() || !uid) return false;
  const payload = stripUndefined({
    type: String(event.type || 'access-event').slice(0, 64),
    status: String(event.status || 'Completed').slice(0, 64),
    title: event.title ? String(event.title).slice(0, 200) : undefined,
    body: event.body ? String(event.body).slice(0, 2000) : undefined,
    tone: event.tone ? String(event.tone).slice(0, 32) : undefined,
    department: event.department ? String(event.department).slice(0, 200) : undefined,
    departmentId: event.departmentId ? String(event.departmentId).slice(0, 120) : undefined,
    requested: event.requested ? String(event.requested).slice(0, 500) : undefined,
    purpose: event.purpose ? String(event.purpose).slice(0, 500) : undefined,
    duration: event.duration ? String(event.duration).slice(0, 200) : undefined,
    consentId: event.consentId ? String(event.consentId).slice(0, 128) : undefined,
    read: Boolean(event.read),
    createdAt: event.createdAt || new Date().toISOString(),
  });
  await Promise.allSettled([
    addDoc(collection(db, 'users', uid, 'accessHistory'), payload),
    addDoc(collection(db, 'users', uid, 'dataAccessHistory'), payload),
  ]);
  return true;
}

export async function loadPraamanCollectionsFromFirestore(isPrivileged = false) {
  if (!hasSignedInFirebaseUser()) return null;
  const results = {
    departments: [],
    applications: [],
    auditLogs: [],
    officers: [],
    admins: [],
  };

  try {
    const deptSnap = await getDocs(collection(db, 'departments'));
    results.departments = deptSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch {
    // Non-blocking fallback
  }

  if (!isPrivileged) return results;

  const queries = [
    getDocs(query(collection(db, 'applications'), orderBy('updatedAt', 'desc'), limit(100)))
      .then((s) => {
        results.applications = s.docs.map((d) => ({ id: d.id, ...d.data() }));
      })
      .catch(() => {}),
    getDocs(query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(150)))
      .then((s) => {
        results.auditLogs = s.docs.map((d) => ({ id: d.id, ...d.data() }));
      })
      .catch(() => {}),
    getDocs(collection(db, 'officers'))
      .then((s) => {
        results.officers = s.docs.map((d) => ({ id: d.id, ...d.data() }));
      })
      .catch(() => {}),
    getDocs(collection(db, 'admins'))
      .then((s) => {
        results.admins = s.docs.map((d) => ({ id: d.id, ...d.data() }));
      })
      .catch(() => {}),
  ];

  await Promise.all(queries);
  return results;
}

export async function getCollectionCountsSummary() {
  if (!hasSignedInFirebaseUser()) return null;
  const targets = [
    'users',
    'admins',
    'officers',
    'applications',
    'auditLogs',
    'departments',
    'middleware_api_keys',
    'middleware_transfers',
  ];
  const counts = {};
  await Promise.all(
    targets.map(async (colName) => {
      try {
        const snap = await getCountFromServer(collection(db, colName));
        counts[colName] = snap.data().count;
      } catch {
        counts[colName] = null;
      }
    })
  );
  return counts;
}

export async function initializePraamanDatabase({
  actor = 'Root Custodian',
  actorUid = null,
  opsState = {},
} = {}) {
  if (!hasSignedInFirebaseUser()) {
    throw new Error('Sign in with a verified Admin Firebase account to initialize Firestore collections.');
  }

  const now = new Date().toISOString();
  const tasks = [];

  // 1. Seed / sync admins/{adminId} + signed-in Admin doc
  for (const adminRec of INITIAL_ADMIN_RECORDS) {
    tasks.push(upsertAdminRecord(adminRec.id, adminRec));
  }
  const currentUser = auth.currentUser;
  if (currentUser?.uid) {
    tasks.push(
      upsertAdminRecord(currentUser.uid, {
        uid: currentUser.uid,
        name: currentUser.displayName || actor || 'Portal Administrator',
        email: currentUser.email || '',
        badgeId: 'ADM-SESSION-ACTIVE',
        designation: 'Authenticated Root Custodian',
        department: 'PRAAMAN Control Plane',
        accountStatus: 'Active',
        status: 'Active',
      })
    );
  }

  // 2. Seed / sync officers/{officerId}
  for (const officerRec of INITIAL_OFFICER_RECORDS) {
    tasks.push(upsertOfficerRecord(officerRec.id, officerRec));
  }
  for (const u of opsState.users || []) {
    if (u.role && u.role !== 'Admin') {
      const id = u.officerId || u.id;
      if (id) {
        tasks.push(
          upsertOfficerRecord(id, {
            uid: id,
            officerId: u.officerId || u.id,
            badgeId: u.officerId || u.id,
            name: u.name,
            email: u.email,
            mobile: u.mobile,
            designation: u.role,
            department: u.department,
            jurisdiction: u.jurisdiction,
            status: u.status || 'Active',
            accountStatus: u.status || 'Active',
          })
        );
      }
    }
  }

  // 3. Seed / sync departments/{deptId}
  for (const dept of opsState.departments || []) {
    tasks.push(upsertDepartmentRecord(dept.id, dept));
  }

  // 4. Seed / sync applications/{appId}
  for (const app of opsState.applications || []) {
    tasks.push(
      upsertTopApplication(app.id, {
        appId: app.id,
        citizenUid: app.citizenUid || currentUser?.uid || 'UID_001',
        citizenName: app.citizenName,
        schemeId: app.schemeId,
        schemeName: app.schemeName,
        department: app.department,
        aadhaarMask: app.aadhaarMask,
        district: app.district,
        amount: app.amount,
        assignedOfficerUid: app.assignedOfficerUid || 'OFFICER_UID_001',
        assignedOfficerName: app.assignedOfficerName || 'Shri Rajeshwar Kulkarni',
        status: app.status,
        dpdpScope: app.dpdpScope,
        remarks: app.remarks,
        history: app.history,
        submittedAt: app.submittedAt,
      })
    );
  }

  // 5. Append / sync auditLogs/{logId}
  for (const logItem of (opsState.auditLogs || []).slice(0, 15)) {
    tasks.push(
      appendAuditLogRecord({
        ...logItem,
        actorUid: actorUid || currentUser?.uid || 'system',
        actorRole: 'admin',
        whatChanged: logItem.action,
        createdAt: logItem.createdAt || now,
      })
    );
  }

  tasks.push(
    appendAuditLogRecord({
      actor,
      actorUid: actorUid || currentUser?.uid,
      actorRole: 'admin',
      action: 'Initialized / verified PRAAMAN Firestore database collections',
      target: 'Firestore Schema (users, admins, officers, applications, auditLogs, departments)',
      whatChanged: 'Synchronized canonical Firestore structure and access policy baselines',
      severity: 'Auth',
    })
  );

  const settled = await Promise.allSettled(tasks);
  const failures = settled.filter((r) => r.status === 'rejected');
  if (failures.length === settled.length) {
    throw failures[0].reason || new Error('Firestore write failed — deploy updated firestore.rules first.');
  }
  const counts = await getCollectionCountsSummary();
  return {
    writesAttempted: settled.length,
    writesSucceeded: settled.length - failures.length,
    writesFailed: failures.length,
    counts,
    syncedAt: now,
  };
}
