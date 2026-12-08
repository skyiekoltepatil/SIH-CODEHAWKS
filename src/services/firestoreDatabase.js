/**
 * Docker PostgreSQL Database Service Adapter for PRAAMAN Portal
 *
 * Replaces direct Firestore operational reads/writes with authenticated
 * calls to the Docker Interoperability Backend (PostgreSQL 16) while keeping
 * Firebase Authentication as the identity provider.
 */

import { auth } from "../firebase.js";
import { apiFetch } from "./dockerApi.js";

const hasSignedInFirebaseUser = () => Boolean(auth?.currentUser?.uid);

export const INITIAL_ADMIN_RECORDS = [
  {
    id: "ADMIN_UID_001",
    uid: "ADMIN_UID_001",
    name: "Bhushan Kolte",
    email: "bhushankolte20@gmail.com",
    badgeId: "ADM-ROOT-0001",
    designation: "Chief Systems Architect & Root Custodian",
    department: "National Identity Middleware Control Plane",
    accountStatus: "Active",
    status: "Active",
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
    id: "ADMIN_UID_002",
    uid: "ADMIN_UID_002",
    name: "Root Security Custodian",
    email: "thatskyie7@gmail.com",
    badgeId: "ADM-ROOT-0002",
    designation: "Security Governance & KMS Custodian",
    department: "DPDP Compliance & Security Directorate",
    accountStatus: "Active",
    status: "Active",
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

export const INITIAL_OFFICER_RECORDS = [];

export async function upsertAdminRecord(adminId, data) {
  if (!hasSignedInFirebaseUser() || !adminId) return false;
  await apiFetch("/api/admin/admins", {
    method: "POST",
    body: { id: adminId, ...(data || {}) },
  });
  return true;
}

export async function upsertOfficerRecord(officerId, data) {
  if (!hasSignedInFirebaseUser() || !officerId) return false;
  await apiFetch("/api/admin/officers", {
    method: "POST",
    body: { id: officerId, officerId, ...(data || {}) },
  });
  return true;
}

export async function upsertDepartmentRecord(deptId, data) {
  if (!hasSignedInFirebaseUser() || !deptId) return false;
  await apiFetch(`/api/middleware/departments/${encodeURIComponent(deptId)}`, {
    method: "PUT",
    body: { id: deptId, ...(data || {}) },
  });
  return true;
}

export async function upsertTopApplication(appId, data) {
  if (!hasSignedInFirebaseUser() || !appId) return false;
  try {
    await apiFetch(`/api/applications/${encodeURIComponent(appId)}/status`, {
      method: "PATCH",
      body: {
        status: data?.status || "Pending",
        remarks: data?.remarks,
      },
    });
    return true;
  } catch {
    await apiFetch("/api/applications", {
      method: "POST",
      body: { appId, ...(data || {}) },
    });
    return true;
  }
}

export async function appendAuditLogRecord(entry) {
  if (!hasSignedInFirebaseUser()) return false;
  await apiFetch("/api/audit-logs", {
    method: "POST",
    body: entry || {},
  });
  return true;
}

export async function recordUserAccessHistory(_uid, event) {
  if (!hasSignedInFirebaseUser()) return false;
  await apiFetch("/api/citizen/events", {
    method: "POST",
    body: event || {},
  });
  return true;
}

export async function loadPraamanCollectionsFromFirestore(isPrivileged = false) {
  const results = {
    departments: [],
    applications: [],
    auditLogs: [],
    officers: [],
    admins: [],
    onboardingRequests: [],
    workflows: [],
    grievances: [],
    exceptions: [],
    metrics: null,
  };

  try {
    const deptData = await apiFetch("/api/middleware/departments", {
      allowUnauthenticated: true,
    });
    results.departments = deptData?.departments || [];
  } catch {
    // Non-blocking fallback
  }

  if (!isPrivileged || !hasSignedInFirebaseUser()) return results;

  const [dirRes, appsRes, auditRes, wfRes, grvRes, excRes, metRes] =
    await Promise.allSettled([
      apiFetch("/api/admin/directory"),
      apiFetch("/api/applications"),
      apiFetch("/api/audit-logs"),
      apiFetch("/api/workflows"),
      apiFetch("/api/grievances"),
      apiFetch("/api/exceptions"),
      apiFetch("/api/monitoring/metrics"),
    ]);

  if (dirRes.status === "fulfilled") {
    results.admins = dirRes.value?.admins || [];
    results.officers = dirRes.value?.officers || [];
    results.onboardingRequests = dirRes.value?.onboardingRequests || [];
  }
  if (appsRes.status === "fulfilled") {
    results.applications = appsRes.value?.applications || [];
  }
  if (auditRes.status === "fulfilled") {
    results.auditLogs = auditRes.value?.auditLogs || [];
  }
  if (wfRes.status === "fulfilled") {
    results.workflows = wfRes.value?.workflows || [];
  }
  if (grvRes.status === "fulfilled") {
    results.grievances = grvRes.value?.grievances || [];
  }
  if (excRes.status === "fulfilled") {
    results.exceptions = excRes.value?.exceptions || [];
  }
  if (metRes.status === "fulfilled") {
    results.metrics = metRes.value || null;
  }

  return results;
}

export async function getCollectionCountsSummary() {
  if (!hasSignedInFirebaseUser()) return null;
  try {
    const dir = await apiFetch("/api/admin/directory");
    return dir?.counts || null;
  } catch {
    return null;
  }
}

export async function initializePraamanDatabase() {
  if (!hasSignedInFirebaseUser()) {
    throw new Error(
      "Sign in with a verified Admin Firebase account to verify the Docker PostgreSQL database.",
    );
  }
  const res = await apiFetch("/api/admin/initialize", {
    method: "POST",
    body: {},
  });
  return {
    writesAttempted: 1,
    writesSucceeded: res?.ok ? 1 : 0,
    writesFailed: res?.ok ? 0 : 1,
    counts: res?.counts || {},
    syncedAt: res?.syncedAt || new Date().toISOString(),
  };
}
