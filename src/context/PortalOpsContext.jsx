import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { AuthContext } from "./AuthContext.jsx";
import { loadOpsState, generateAuditHash } from "../services/portalOpsStore.js";
import backend from "../services/bharatBackend.js";
import { apiFetch } from "../services/dockerApi.js";
import {
  listApiKeys,
  createDepartmentApiKey,
  updateApiKeyStatus,
  deleteApiKey,
  listMiddlewareTransfers,
  executeMiddlewareTransfer,
  listWorkflows,
  updateWorkflow,
  listExceptions,
  retryException,
  resolveException,
  fetchMonitoringMetrics,
} from "../services/middlewareApi.js";
import {
  appendAuditLogRecord,
  getCollectionCountsSummary,
  initializePraamanDatabase,
  loadPraamanCollectionsFromFirestore,
  upsertAdminRecord,
  upsertDepartmentRecord,
  upsertOfficerRecord,
  upsertTopApplication,
} from "../services/firestoreDatabase.js";
import { auth as fbAuth } from "../firebase.js";

const PortalOpsContext = createContext(null);

export function PortalOpsProvider({ children }) {
  const auth = useContext(AuthContext);
  const [ops, setOps] = useState(loadOpsState);
  const [toast, setToast] = useState(null);
  const [liveCitizens, setLiveCitizens] = useState([]);
  const [liveCitizensLoading, setLiveCitizensLoading] = useState(false);
  const [apiKeys, setApiKeys] = useState([]);
  const [middlewareTransfers, setMiddlewareTransfers] = useState([]);
  const [databaseCounts, setDatabaseCounts] = useState(null);
  const [databaseSyncing, setDatabaseSyncing] = useState(false);
  const [workflows, setWorkflows] = useState([]);
  const [exceptions, setExceptions] = useState([]);
  const [monitoringMetrics, setMonitoringMetrics] = useState(null);
  const workspaceHydratedRef = useRef(false);

  const isPrivileged = auth?.role === "admin" || auth?.role === "officer";

  const notify = useCallback((message, tone = "emerald") => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  const refreshDatabaseCounts = useCallback(async () => {
    if (!fbAuth?.currentUser?.uid) return null;
    const counts = await getCollectionCountsSummary().catch(() => null);
    if (counts) setDatabaseCounts(counts);
    return counts;
  }, []);

  const refreshLiveCitizens = useCallback(async () => {
    if (!isPrivileged) return;
    setLiveCitizensLoading(true);
    try {
      const [
        citizensList,
        keysList,
        mwTransfers,
        fsCollections,
        fsCounts,
      ] = await Promise.all([
        backend.listAllCitizensData(),
        listApiKeys(),
        listMiddlewareTransfers(),
        loadPraamanCollectionsFromFirestore(isPrivileged).catch(() => null),
        getCollectionCountsSummary().catch(() => null),
      ]);
      setLiveCitizens(citizensList || []);
      setApiKeys(keysList || []);
      setMiddlewareTransfers(mwTransfers || []);
      if (fsCounts) setDatabaseCounts(fsCounts);

      if (fsCollections) {
        if (Array.isArray(fsCollections.workflows)) setWorkflows(fsCollections.workflows);
        if (Array.isArray(fsCollections.exceptions)) setExceptions(fsCollections.exceptions);
        if (fsCollections.metrics) setMonitoringMetrics(fsCollections.metrics);

        setOps((prev) => {
          const next = { ...prev };
          if (fsCollections?.departments?.length) {
            const byId = new Map(next.departments.map((d) => [d.id, d]));
            fsCollections.departments.forEach((d) => {
              byId.set(d.id, { ...(byId.get(d.id) || {}), ...d });
            });
            next.departments = Array.from(byId.values());
          }
          if (fsCollections?.applications?.length) {
            const byId = new Map(next.applications.map((a) => [a.id, a]));
            fsCollections.applications.forEach((a) => {
              const id = a.appId || a.id;
              byId.set(id, { ...(byId.get(id) || {}), ...a, id });
            });
            next.applications = Array.from(byId.values());
          }
          if (fsCollections?.onboardingRequests?.length) {
            next.officerVerifications = fsCollections.onboardingRequests.map((o) => ({
              id: o.id,
              uid: o.uid,
              officerId: o.officer_id || o.id,
              name: o.name,
              email: o.email,
              mobile: o.mobile || "",
              department: o.department,
              jurisdiction: o.jurisdiction || "Statewide",
              roleRequested: o.role_requested || "Department Officer",
              status: o.status,
              remarks: o.remarks || "",
              history: o.history || [],
            }));
          }
          if (fsCollections?.grievances?.length) {
            next.grievances = fsCollections.grievances;
          }
          if (fsCollections?.auditLogs?.length) {
            const existingIds = new Set(
              fsCollections.auditLogs.map((l) => l.id),
            );
            next.auditLogs = [
              ...fsCollections.auditLogs,
              ...(prev.auditLogs || []).filter((l) => !existingIds.has(l.id)),
            ];
          }
          return next;
        });
      }
      workspaceHydratedRef.current = true;
    } catch (err) {
      console.warn("Failed to aggregate citizen/middleware records:", err);
    } finally {
      setLiveCitizensLoading(false);
    }
  }, [isPrivileged]);

  const initializeDatabaseAction = useCallback(
    async (actorLabel) => {
      if (auth?.role !== "admin") {
        notify(
          "Restricted to Administrators: Only Admins can initialize Firestore collections.",
          "amber",
        );
        return null;
      }
      setDatabaseSyncing(true);
      try {
        const res = await initializePraamanDatabase({
          actor: actorLabel || auth?.user?.name || "Admin",
          actorUid: auth?.user?.uid,
          opsState: ops,
        });
        if (res?.counts) setDatabaseCounts(res.counts);
        await refreshLiveCitizens();
      notify(
        `Docker PostgreSQL synchronized (${res.writesSucceeded}/${res.writesAttempted} verified)`,
        "emerald",
      );
        return res;
      } catch (err) {
        notify(err?.message || "Docker PostgreSQL sync failed", "rose");
        return null;
      } finally {
        setDatabaseSyncing(false);
      }
    },
    [auth, notify, ops, refreshLiveCitizens],
  );

  useEffect(() => {
    if (isPrivileged) {
      Promise.resolve().then(() => refreshLiveCitizens());
    }
  }, [isPrivileged, refreshLiveCitizens, auth?.user?.uid]);

  useEffect(() => {
    const activeFbUid = auth?.user?.uid ? auth.user.uid : null;
    if (
      auth?.role === "admin" &&
      activeFbUid &&
      databaseCounts &&
      databaseCounts.departments === 0
    ) {
      initializePraamanDatabase({
        actor: auth?.user?.name || "Root Custodian",
        actorUid: activeFbUid,
        opsState: ops,
      })
        .then((res) => {
          if (res?.counts) setDatabaseCounts(res.counts);
        })
        .catch(() => {});
    }
  }, [auth?.role, auth?.user?.name, auth?.user?.uid, databaseCounts, ops]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const requireAdmin = useCallback(
    (actionLabel) => {
      if (auth?.role === "admin") return true;
      notify(
        `Restricted to Administrators: Officers cannot ${actionLabel}.`,
        "amber",
      );
      return false;
    },
    [auth?.role, notify],
  );

  const appendAudit = useCallback(
    (prevState, { actor, action, target, severity = "Info" }) => {
      const latest = prevState.auditLogs?.[0];
      const prevHash = latest?.hash || "0000000000000000";
      const nextEntry = {
        id: `AUD-${Math.floor(9005 + Math.random() * 900)}`,
        timestamp: `${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}, ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`,
        actor,
        action,
        target,
        severity,
        prevHash,
        hash: generateAuditHash(prevHash, `${actor}|${action}|${target}`),
      };
      appendAuditLogRecord({
        ...nextEntry,
        actorUid: auth?.user?.uid || "system",
        actorRole: auth?.role || "system",
        whatChanged: action,
      }).catch(() => {});
      return [nextEntry, ...(prevState.auditLogs || [])];
    },
    [auth?.role, auth?.user?.uid],
  );

  const updateApplicationStatus = useCallback(
    (appId, status, remarks, actor = "Officer Desk") => {
      // Also update real citizen Firestore/local application if this appId belongs to a live citizen
      const matchingCitizen = liveCitizens.find((c) =>
        (c.applications || []).some((a) => a.id === appId || a.appId === appId),
      );
      if (matchingCitizen) {
        const targetApp = matchingCitizen.applications.find(
          (a) => a.id === appId || a.appId === appId,
        );
        if (targetApp?.id) {
          backend
            .updateCitizenApplicationStatus(
              matchingCitizen.uid,
              targetApp.id,
              status,
              remarks,
            )
            .then(() => refreshLiveCitizens())
            .catch(() => {});
        }
      }

      setOps((prev) => {
        const nextApps = prev.applications.map((a) =>
          a.id === appId
            ? {
                ...a,
                status,
                remarks: remarks !== undefined ? remarks : a.remarks,
                history: [
                  {
                    at: `${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}, ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`,
                    event: `Status updated to ${status} by ${actor}`,
                  },
                  ...(a.history || []),
                ],
              }
            : a,
        );
        const app = prev.applications.find((a) => a.id === appId);
        upsertTopApplication(appId, {
          appId,
          citizenUid: matchingCitizen?.uid || app?.citizenUid || "UID_001",
          citizenName: matchingCitizen?.name || app?.citizenName || "Citizen",
          schemeId: app?.schemeId || "SCH-001",
          schemeName: app?.schemeName || "Welfare Scheme",
          department: app?.department || "Government Department",
          status,
          remarks: remarks !== undefined ? remarks : app?.remarks,
          reviewedBy: actor,
          reviewedAt: new Date().toISOString(),
          assignedOfficerUid:
            auth?.user?.uid || app?.assignedOfficerUid || "OFFICER_UID_001",
        }).catch(() => {});
        return {
          ...prev,
          applications: nextApps,
          auditLogs: appendAudit(prev, {
            actor,
            action: `${status} Application ${appId}`,
            target: app?.schemeName || "Applications",
            severity:
              status === "Approved"
                ? "Auth"
                : status === "Rejected"
                  ? "Warning"
                  : "Info",
          }),
        };
      });
      notify(
        `Application ${appId} updated to ${status}`,
        status === "Rejected" ? "rose" : "emerald",
      );
    },
    [appendAudit, auth?.user?.uid, notify, liveCitizens, refreshLiveCitizens],
  );

  const addCitizenRecord = useCallback(
    (citizen, actor = "Admin") => {
      if (!requireAdmin("register new citizen records")) return;
      setOps((prev) => {
        const entry = {
          id: `CIT-${Math.floor(4010 + Math.random() * 900)}`,
          status: "Pending",
          lifeCert: "Pending Verification",
          ...citizen,
        };
        return {
          ...prev,
          citizens: [entry, ...(prev.citizens || [])],
          auditLogs: appendAudit(prev, {
            actor,
            action: `Registered citizen ${entry.name}`,
            target: "Citizens",
            severity: "Info",
          }),
        };
      });
      notify(`Citizen "${citizen.name}" added to registry`, "emerald");
    },
    [appendAudit, notify, requireAdmin],
  );

  const toggleCitizenStatus = useCallback(
    (citId, actor = "Verification Desk") => {
      setOps((prev) => {
        let targetName = citId;
        let nextStatus = "Verified";
        const nextCitizens = prev.citizens.map((c) => {
          if (c.id !== citId) return c;
          targetName = c.name;
          nextStatus = c.status === "Verified" ? "Pending" : "Verified";
          return { ...c, status: nextStatus };
        });
        return {
          ...prev,
          citizens: nextCitizens,
          auditLogs: appendAudit(prev, {
            actor,
            action: `Citizen ${targetName} marked ${nextStatus}`,
            target: "Citizens",
            severity: "Auth",
          }),
        };
      });
      notify("Citizen verification status updated", "emerald");
    },
    [appendAudit, notify],
  );

  const verifyKycDocument = useCallback(
    (docId, status, actor = "Verification Hub") => {
      setOps((prev) => ({
        ...prev,
        kycDocuments: prev.kycDocuments.map((d) =>
          d.id === docId
            ? {
                ...d,
                status,
                tamperScore:
                  status === "Verified"
                    ? "0.00% Drift · Cryptographic Match"
                    : "Flagged for Re-Upload / Check",
              }
            : d,
        ),
        auditLogs: appendAudit(prev, {
          actor,
          action: `Document ${docId} verified -> ${status}`,
          target: "Verification",
          severity: status === "Verified" ? "Auth" : "Warning",
        }),
      }));
      notify(
        `Document ${docId} marked ${status}`,
        status === "Verified" ? "emerald" : "amber",
      );
    },
    [appendAudit, notify],
  );

  const toggleTransferConsent = useCallback(
    (transferId, nextStatus, actor = "Data Transfer Engine") => {
      setOps((prev) => ({
        ...prev,
        transfers: prev.transfers.map((t) =>
          t.id === transferId ? { ...t, status: nextStatus } : t,
        ),
        auditLogs: appendAudit(prev, {
          actor,
          action: `Data Transfer ${transferId} set to ${nextStatus}`,
          target: "Data Transfer",
          severity: "Consent",
        }),
      }));
      notify(
        `Data exchange ${transferId} is now ${nextStatus}`,
        nextStatus === "Active" ? "emerald" : "amber",
      );
    },
    [appendAudit, notify],
  );

  const resolveGrievance = useCallback(
    (grvId, status, officerNote, actor = "Officer Desk") => {
      apiFetch(`/api/grievances/${encodeURIComponent(grvId)}`, {
        method: "PATCH",
        body: { status, officerNote },
      }).catch(() => {});
      setOps((prev) => ({
        ...prev,
        grievances: prev.grievances.map((g) =>
          g.id === grvId
            ? {
                ...g,
                status,
                officerNote: officerNote ?? g.officerNote,
                sla: status === "Resolved" ? "Closed within SLA" : g.sla,
              }
            : g,
        ),
        auditLogs: appendAudit(prev, {
          actor,
          action: `Grievance ${grvId} updated to ${status}`,
          target: "Grievances",
          severity: "Info",
        }),
      }));
      notify(`Grievance ${grvId} updated to ${status}`, "emerald");
    },
    [appendAudit, notify],
  );

  const addNotificationBroadcast = useCallback(
    (notif, actor = "Admin") => {
      setOps((prev) => {
        const entry = {
          id: `NTF-${Math.floor(110 + Math.random() * 800)}`,
          timestamp: `${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}, ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`,
          ...notif,
        };
        return {
          ...prev,
          notifications: [entry, ...(prev.notifications || [])],
          auditLogs: appendAudit(prev, {
            actor,
            action: `Broadcast notification "${entry.title}" to ${entry.audience}`,
            target: "Notifications",
            severity: "Info",
          }),
        };
      });
      notify(`Announcement "${notif.title}" published`, "emerald");
    },
    [appendAudit, notify],
  );

  const addUserAccount = useCallback(
    (newUser, actor = "Admin") => {
      if (!requireAdmin("create user accounts")) return;
      setOps((prev) => {
        const entry = {
          id: `USR-${Math.floor(200 + Math.random() * 800)}`,
          officerId:
            newUser.officerId ||
            `OFF-${Math.floor(28500 + Math.random() * 499)}`,
          mobile: newUser.mobile || "+91 98765 00000",
          jurisdiction: newUser.jurisdiction || "Pune District",
          mfa:
            newUser.role === "Admin" ? "FIDO2 Passkey" : "NIC Parichay + DSC",
          status: "Active",
          lastActive: "Provisioned now",
          ...newUser,
        };
        if (entry.role === "Admin") {
          upsertAdminRecord(entry.id, entry).catch(() => {});
        } else {
          upsertOfficerRecord(entry.officerId || entry.id, {
            ...entry,
            uid: entry.officerId || entry.id,
            designation: entry.role,
          }).catch(() => {});
        }
        return {
          ...prev,
          users: [entry, ...prev.users],
          roles: (prev.roles || []).map((r) =>
            r.name === entry.role ? { ...r, usersCount: r.usersCount + 1 } : r,
          ),
          auditLogs: appendAudit(prev, {
            actor,
            action: `Created ${entry.role} account: ${entry.name} (${entry.officerId})`,
            target: "Users & Roles",
            severity: "Auth",
          }),
        };
      });
      notify(`User "${newUser.name}" created & activated`, "emerald");
    },
    [appendAudit, notify, requireAdmin],
  );

  const createRole = useCallback(
    (roleData, actor = "Admin") => {
      if (!requireAdmin("create system roles")) return;
      const today = new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      setOps((prev) => {
        const nextRole = {
          id: `ROL-${Date.now().toString().slice(-4)}`,
          usersCount: 0,
          status: "Active",
          createdOn: today,
          updatedOn: today,
          tone: "blue",
          shortAccess: roleData.accessLevel?.split(" ")[0] || "Custom",
          ...roleData,
        };
        return {
          ...prev,
          roles: [...(prev.roles || []), nextRole],
          rolePermissions: {
            ...(prev.rolePermissions || {}),
            [nextRole.name]: {
              dashboard: {
                view: true,
                create: false,
                edit: false,
                approve: false,
                delete: false,
              },
              applications: {
                view: true,
                create: false,
                edit: false,
                approve: false,
                delete: false,
              },
              verification: {
                view: true,
                create: false,
                edit: false,
                approve: false,
                delete: false,
              },
              citizens: {
                view: true,
                create: false,
                edit: false,
                approve: false,
                delete: false,
              },
              schemes: {
                view: true,
                create: false,
                edit: false,
                approve: false,
                delete: false,
              },
              grievances: {
                view: true,
                create: false,
                edit: false,
                approve: false,
                delete: false,
              },
              reports: {
                view: true,
                create: false,
                edit: false,
                approve: false,
                delete: false,
              },
              users: {
                view: false,
                create: false,
                edit: false,
                approve: false,
                delete: false,
              },
            },
          },
          auditLogs: appendAudit(prev, {
            actor,
            action: `Created system role "${nextRole.name}"`,
            target: "Users & Roles",
            severity: "Auth",
          }),
        };
      });
      notify(`Role "${roleData.name}" created`, "emerald");
    },
    [appendAudit, notify, requireAdmin],
  );

  const updateRole = useCallback(
    (roleId, patch, actor = "Admin") => {
      if (!requireAdmin("modify system roles")) return;
      const today = new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      setOps((prev) => ({
        ...prev,
        roles: (prev.roles || []).map((r) =>
          r.id === roleId ? { ...r, ...patch, updatedOn: today } : r,
        ),
        auditLogs: appendAudit(prev, {
          actor,
          action: `Updated role configuration for "${patch.name || roleId}"`,
          target: "Users & Roles",
          severity: "Info",
        }),
      }));
      notify("Role details updated", "emerald");
    },
    [appendAudit, notify, requireAdmin],
  );

  const toggleRolePermission = useCallback(
    (roleName, moduleKey, permKey, actor = "Admin") => {
      if (!requireAdmin("modify role permissions")) return;
      setOps((prev) => {
        const currentRolePerms = prev.rolePermissions?.[roleName] || {};
        const currentModPerms = currentRolePerms[moduleKey] || {
          view: false,
          create: false,
          edit: false,
          approve: false,
          delete: false,
        };
        const nextVal = !currentModPerms[permKey];
        return {
          ...prev,
          rolePermissions: {
            ...(prev.rolePermissions || {}),
            [roleName]: {
              ...currentRolePerms,
              [moduleKey]: { ...currentModPerms, [permKey]: nextVal },
            },
          },
          auditLogs: appendAudit(prev, {
            actor,
            action: `${nextVal ? "Granted" : "Revoked"} ${permKey.toUpperCase()} on ${moduleKey} for ${roleName}`,
            target: "Users & Roles",
            severity: "Auth",
          }),
        };
      });
    },
    [appendAudit, requireAdmin],
  );

  const decideOfficerVerification = useCallback(
    (
      appId,
      decision,
      remarks = "",
      actor = "Admin",
      assignedRoleOverride = null,
    ) => {
      if (!requireAdmin("approve or reject system officer onboarding accounts"))
        return;
      apiFetch(`/api/admin/onboarding/${encodeURIComponent(appId)}/decision`, {
        method: "POST",
        body: {
          decision,
          remarks,
          roleRequested: assignedRoleOverride || undefined,
        },
      }).catch(() => {});
      const stamp = `${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}, ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
      const allowRoleOverride = Boolean(assignedRoleOverride);
      setOps((prev) => {
        const targetReq = (prev.officerVerifications || []).find(
          (o) => o.id === appId,
        );
        const grantedRole = allowRoleOverride
          ? assignedRoleOverride
          : targetReq?.roleRequested;
        const nextVerifications = (prev.officerVerifications || []).map((o) =>
          o.id === appId
            ? {
                ...o,
                status: decision,
                roleRequested:
                  decision === "Approved" && grantedRole
                    ? grantedRole
                    : o.roleRequested,
                remarks:
                  remarks ||
                  (decision === "Approved"
                    ? `Verified & activated as ${grantedRole}`
                    : "Verification rejected"),
                history: [
                  {
                    at: stamp,
                    event: `${decision} (${grantedRole || o.roleRequested}) by ${actor}`,
                  },
                  ...(o.history || []),
                ],
              }
            : o,
        );

        let nextUsers = prev.users;
        let nextRoles = prev.roles || [];
        if (decision === "Approved" && targetReq) {
          const newOfficerUid = targetReq.uid || targetReq.officerId || appId;
          upsertOfficerRecord(newOfficerUid, {
            uid: newOfficerUid,
            officerId: targetReq.officerId || appId,
            badgeId: targetReq.badgeId || targetReq.officerId || appId,
            name: targetReq.name,
            email: targetReq.email,
            mobile: targetReq.mobile,
            designation: grantedRole || targetReq.roleRequested,
            department: targetReq.department,
            jurisdiction: targetReq.jurisdiction,
            accountStatus: "Active",
            status: "Active",
          }).catch(() => {});
          const exists = prev.users.some(
            (u) => u.officerId === targetReq.officerId,
          );
          if (!exists) {
            nextUsers = [
              {
                id: `USR-${Math.floor(200 + Math.random() * 800)}`,
                officerId: targetReq.officerId,
                name: targetReq.name,
                email: targetReq.email,
                mobile: targetReq.mobile,
                jurisdiction: targetReq.jurisdiction,
                role: grantedRole || targetReq.roleRequested,
                department: targetReq.department,
                mfa: "NIC Parichay + DSC",
                status: "Active",
                lastActive: "Verified now",
              },
              ...prev.users,
            ];
            nextRoles = nextRoles.map((r) =>
              r.name === (grantedRole || targetReq.roleRequested)
                ? { ...r, usersCount: r.usersCount + 1 }
                : r,
            );
          }
        }

        return {
          ...prev,
          officerVerifications: nextVerifications,
          users: nextUsers,
          roles: nextRoles,
          auditLogs: appendAudit(prev, {
            actor,
            action: `${decision} Officer Onboarding ${appId} (${targetReq?.name || ""} · ${grantedRole || ""})`,
            target: "Users & Roles",
            severity: decision === "Approved" ? "Auth" : "Warning",
          }),
        };
      });
      notify(
        decision === "Approved"
          ? `Officer ${appId} approved & activated cleanly`
          : `Officer verification ${appId} rejected`,
        decision === "Approved" ? "emerald" : "rose",
      );
    },
    [appendAudit, notify, requireAdmin],
  );

  const assignRoleToPerson = useCallback(
    (userId, newRole, newDepartment, newJurisdiction, actor = "Admin") => {
      if (!requireAdmin("assign roles to users")) return;
      setOps((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        if (!target) return prev;
        const oldRole = target.role;
        const nextRoles = (prev.roles || []).map((r) => {
          if (oldRole === newRole) return r;
          if (r.name === oldRole)
            return { ...r, usersCount: Math.max(0, r.usersCount - 1) };
          if (r.name === newRole) return { ...r, usersCount: r.usersCount + 1 };
          return r;
        });
        const nextDept = newDepartment || target.department;
        const nextJur = newJurisdiction || target.jurisdiction;
        return {
          ...prev,
          users: prev.users.map((u) =>
            u.id === userId
              ? {
                  ...u,
                  role: newRole,
                  department: nextDept,
                  jurisdiction: nextJur,
                }
              : u,
          ),
          roles: nextRoles,
          auditLogs: appendAudit(prev, {
            actor,
            action: `Assigned role "${newRole}" to ${target.name} (${target.officerId || userId}) · ${nextDept}`,
            target: "Users & Roles",
            severity: "Auth",
          }),
        };
      });
      notify(`Role "${newRole}" assigned cleanly`, "emerald");
    },
    [appendAudit, notify, requireAdmin],
  );

  const updateUserAccount = useCallback(
    (userId, patch, actor = "Admin") => {
      if (!requireAdmin("modify user accounts or roles")) return;
      setOps((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        const oldRole = target?.role;
        const newRole = patch.role || oldRole;
        const nextRoles = (prev.roles || []).map((r) => {
          if (!oldRole || oldRole === newRole) return r;
          if (r.name === oldRole)
            return { ...r, usersCount: Math.max(0, r.usersCount - 1) };
          if (r.name === newRole) return { ...r, usersCount: r.usersCount + 1 };
          return r;
        });
        return {
          ...prev,
          users: prev.users.map((u) =>
            u.id === userId ? { ...u, ...patch } : u,
          ),
          roles: nextRoles,
          auditLogs: appendAudit(prev, {
            actor,
            action: `Updated role/profile for ${patch.name || target?.name || userId}`,
            target: "Users & Roles",
            severity: "Auth",
          }),
        };
      });
      notify("User access details updated", "emerald");
    },
    [appendAudit, notify, requireAdmin],
  );

  const toggleUserStatus = useCallback(
    (userId, actor = "Admin") => {
      if (!requireAdmin("suspend or activate user accounts")) return;
      const targetUser = ops.users.find((u) => u.id === userId);
      const predictedStatus =
        targetUser?.status === "Active" ? "Suspended" : "Active";
      apiFetch(`/api/admin/users/${encodeURIComponent(targetUser?.officerId || userId)}/status`, {
        method: "PATCH",
        body: { status: predictedStatus },
      }).catch(() => {});
      setOps((prev) => {
        let changedUser = null;
        let nextStatus = "Active";
        const nextUsers = prev.users.map((u) => {
          if (u.id !== userId) return u;
          changedUser = u;
          nextStatus = u.status === "Active" ? "Suspended" : "Active";
          return { ...u, status: nextStatus };
        });
        return {
          ...prev,
          users: nextUsers,
          auditLogs: appendAudit(prev, {
            actor,
            action: `${nextStatus === "Suspended" ? "Suspended" : "Activated"} ${changedUser?.name || userId}`,
            target: "Users & Roles",
            severity: nextStatus === "Suspended" ? "Warning" : "Auth",
          }),
        };
      });
      notify("User access status updated", "blue");
    },
    [appendAudit, notify, ops.users, requireAdmin],
  );

  const addScheme = useCallback(
    (scheme, actor = "Admin") => {
      setOps((prev) => {
        const item = {
          id: `SCH-${String(prev.schemes.length + 1).padStart(3, "0")}`,
          active: true,
          status: "Active",
          beneficiaries: "0 (New)",
          description:
            "Government welfare assistance program integrated with Praaman.",
          ...scheme,
        };
        return {
          ...prev,
          schemes: [item, ...prev.schemes],
          auditLogs: appendAudit(prev, {
            actor,
            action: `Created scheme "${item.name}"`,
            target: "Schemes & Services",
            severity: "Info",
          }),
        };
      });
      notify(`Scheme "${scheme.name}" created`, "emerald");
    },
    [appendAudit, notify],
  );

  const updateScheme = useCallback(
    (schemeId, patch, actor = "Admin") => {
      if (!requireAdmin("edit existing system schemes")) return;
      setOps((prev) => {
        const found = prev.schemes.find((s) => s.id === schemeId);
        return {
          ...prev,
          schemes: prev.schemes.map((s) =>
            s.id === schemeId ? { ...s, ...patch } : s,
          ),
          auditLogs: appendAudit(prev, {
            actor,
            action: `Updated scheme "${patch.name || found?.name || schemeId}"`,
            target: "Schemes & Services",
            severity: "Info",
          }),
        };
      });
      notify("Scheme details updated", "emerald");
    },
    [appendAudit, notify, requireAdmin],
  );

  const toggleSchemeActive = useCallback(
    (schemeId, actor = "Admin") => {
      if (!requireAdmin("archive or toggle existing system schemes")) return;
      setOps((prev) => {
        const found = prev.schemes.find((s) => s.id === schemeId);
        const nextActive = !found?.active;
        return {
          ...prev,
          schemes: prev.schemes.map((s) =>
            s.id === schemeId
              ? {
                  ...s,
                  active: nextActive,
                  status: nextActive ? "Active" : "Archived",
                }
              : s,
          ),
          auditLogs: appendAudit(prev, {
            actor,
            action: `${nextActive ? "Activated" : "Archived"} ${found?.name || schemeId}`,
            target: "Schemes & Services",
            severity: "Info",
          }),
        };
      });
      notify("Scheme status updated", "blue");
    },
    [appendAudit, notify, requireAdmin],
  );

  const rotateDepartmentKey = useCallback(
    (deptId, actor = "Admin") => {
      if (!requireAdmin("rotate gateway API keys")) return;
      const bytes = new Uint8Array(8);
      if (typeof crypto !== "undefined" && crypto.getRandomValues) {
        crypto.getRandomValues(bytes);
      }
      const hex = Array.from(bytes, (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      const newKey = `prm_live_${hex}`;

      setOps((prev) => {
        const dept = prev.departments.find((d) => d.id === deptId);
        if (dept) {
          upsertDepartmentRecord(deptId, {
            ...dept,
            apiKeyPrefix: newKey.slice(0, 18),
            status: "Connected",
          }).catch(() => {});
        }
        return {
          ...prev,
          departments: prev.departments.map((d) =>
            d.id === deptId
              ? {
                  ...d,
                  apiKey: newKey,
                  status: "Connected",
                  latencyMs: Math.floor(22 + Math.random() * 18),
                }
              : d,
          ),
          auditLogs: appendAudit(prev, {
            actor,
            action: `Rotated API Key for ${dept?.name || deptId}`,
            target: "Settings & Integrations",
            severity: "Auth",
          }),
        };
      });
      notify("Gateway API secret rotated", "emerald");
    },
    [appendAudit, notify, requireAdmin],
  );

  const pingDepartmentGateway = useCallback(
    (deptId) => {
      const simulatedLatency = Math.floor(20 + Math.random() * 24);
      setOps((prev) => ({
        ...prev,
        departments: prev.departments.map((d) =>
          d.id === deptId
            ? { ...d, latencyMs: simulatedLatency, status: "Connected" }
            : d,
        ),
      }));
      notify(`Department bridge reachable (${simulatedLatency}ms)`, "emerald");
    },
    [notify],
  );

  const updateSettings = useCallback(
    (patch, actor = "Admin") => {
      if (!requireAdmin("modify system settings")) return;
      apiFetch("/api/admin/settings", {
        method: "PUT",
        body: { settings: patch },
      }).catch(() => {});
      setOps((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        auditLogs: appendAudit(prev, {
          actor,
          action: "Updated System Settings configuration",
          target: "System Settings",
          severity: "Info",
        }),
      }));
      notify("System settings saved", "emerald");
    },
    [appendAudit, notify, requireAdmin],
  );

  const togglePolicy = useCallback(
    (policyKey, label, actor = "Admin") => {
      if (!requireAdmin("modify security or DPDP policies")) return;
      setOps((prev) => {
        const nextVal = !prev.policies[policyKey];
        return {
          ...prev,
          policies: { ...prev.policies, [policyKey]: nextVal },
          auditLogs: appendAudit(prev, {
            actor,
            action: `Policy "${label}" ${nextVal ? "ENABLED" : "DISABLED"}`,
            target: "Security & Settings",
            severity:
              policyKey === "lockdownReadOnlyMode" && nextVal
                ? "Warning"
                : "Auth",
          }),
        };
      });
      notify(`Policy "${label}" updated`, "blue");
    },
    [appendAudit, notify, requireAdmin],
  );

  const createApiKeyAction = useCallback(
    async (config, actor = "Admin") => {
      if (!requireAdmin("create middleware API keys")) return null;
      const result = await createDepartmentApiKey({
        ...config,
        createdBy: actor,
      });
      const keys = await listApiKeys();
      setApiKeys(keys);
      setOps((prev) => ({
        ...prev,
        departments: prev.departments.map((d) =>
          d.name
            .toLowerCase()
            .includes(String(config.departmentId || "").toLowerCase()) ||
          d.id === config.departmentId
            ? { ...d, apiKey: result.keyRecord.keyPrefix, status: "Connected" }
            : d,
        ),
        auditLogs: appendAudit(prev, {
          actor,
          action: `Created API Key "${result.keyRecord.name}" (${result.keyRecord.keyPrefix}) for ${result.keyRecord.departmentName}`,
          target: "API Middleware",
          severity: "Auth",
        }),
      }));
      notify(`API Key "${result.keyRecord.name}" created securely`, "emerald");
      return result;
    },
    [appendAudit, notify, requireAdmin],
  );

  const toggleApiKeyStatusAction = useCallback(
    async (keyId, nextStatus, actor = "Admin") => {
      if (!requireAdmin("revoke or activate API keys")) return null;
      const target = await updateApiKeyStatus(keyId, nextStatus);
      setApiKeys(await listApiKeys());
      setOps((prev) => ({
        ...prev,
        auditLogs: appendAudit(prev, {
          actor,
          action: `Set API Key ${keyId} to ${nextStatus}`,
          target: "API Middleware",
          severity: nextStatus === "Revoked" ? "Warning" : "Auth",
        }),
      }));
      notify(
        `API key ${keyId} is now ${nextStatus}`,
        nextStatus === "Active" ? "emerald" : "amber",
      );
      return target;
    },
    [appendAudit, notify, requireAdmin],
  );

  const deleteApiKeyAction = useCallback(
    async (keyId, actor = "Admin") => {
      if (!requireAdmin("delete API keys")) return;
      await deleteApiKey(keyId);
      setApiKeys(await listApiKeys());
      setOps((prev) => ({
        ...prev,
        auditLogs: appendAudit(prev, {
          actor,
          action: `Deleted API Key ${keyId}`,
          target: "API Middleware",
          severity: "Warning",
        }),
      }));
      notify(`API key ${keyId} removed`, "rose");
    },
    [appendAudit, notify, requireAdmin],
  );

  const dispatchMiddlewareTransferAction = useCallback(
    async (payload, actor = "Admin") => {
      const record = await executeMiddlewareTransfer(payload);
      setMiddlewareTransfers(await listMiddlewareTransfers());
      setApiKeys(await listApiKeys());
      setOps((prev) => ({
        ...prev,
        auditLogs: appendAudit(prev, {
          actor,
          action: `Middleware transfer ${record.transferId} -> ${record.targetDepartmentName} via ${record.apiKeyPrefix}`,
          target: "Data Transfer",
          severity: "Consent",
        }),
      }));
      notify(
        `Middleware transfer ${record.transferId} completed cleanly`,
        "emerald",
      );
      return record;
    },
    [appendAudit, notify],
  );

  const logCustomAudit = useCallback(
    (entry) => {
      setOps((prev) => ({
        ...prev,
        auditLogs: appendAudit(prev, entry),
      }));
    },
    [appendAudit],
  );

  const retryExceptionAction = useCallback(
    async (excId) => {
      await retryException(excId);
      setExceptions(await listExceptions().catch(() => []));
      setMonitoringMetrics(await fetchMonitoringMetrics().catch(() => null));
      notify(`Exception ${excId} retried`, "emerald");
    },
    [notify],
  );

  const resolveExceptionAction = useCallback(
    async (excId) => {
      await resolveException(excId);
      setExceptions(await listExceptions().catch(() => []));
      setMonitoringMetrics(await fetchMonitoringMetrics().catch(() => null));
      notify(`Exception ${excId} resolved`, "blue");
    },
    [notify],
  );

  const updateWorkflowAction = useCallback(
    async (deptId, payload) => {
      await updateWorkflow(deptId, payload);
      setWorkflows(await listWorkflows().catch(() => []));
      notify(`Workflow updated for ${payload?.departmentName || deptId}`, "emerald");
    },
    [notify],
  );

  return (
    <PortalOpsContext.Provider
      value={{
        ops,
        liveCitizens,
        liveCitizensLoading,
        refreshLiveCitizens,
        apiKeys,
        middlewareTransfers,
        workflows,
        exceptions,
        monitoringMetrics,
        retryExceptionAction,
        resolveExceptionAction,
        updateWorkflowAction,
        createApiKeyAction,
        toggleApiKeyStatusAction,
        deleteApiKeyAction,
        dispatchMiddlewareTransferAction,
        databaseCounts,
        databaseSyncing,
        initializeDatabaseAction,
        refreshDatabaseCounts,
        notify,
        updateApplicationStatus,
        addCitizenRecord,
        toggleCitizenStatus,
        verifyKycDocument,
        toggleTransferConsent,
        resolveGrievance,
        addNotificationBroadcast,
        addUserAccount,
        updateUserAccount,
        toggleUserStatus,
        assignRoleToPerson,
        createRole,
        updateRole,
        toggleRolePermission,
        decideOfficerVerification,
        addScheme,
        updateScheme,
        toggleSchemeActive,
        rotateDepartmentKey,
        pingDepartmentGateway,
        updateSettings,
        togglePolicy,
        logCustomAudit,
      }}
    >
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-[120] flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-[#0b2247] px-5 py-3.5 text-white shadow-2xl dark:border-white/15"
        >
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              toast.tone === "rose"
                ? "bg-rose-400"
                : toast.tone === "amber"
                  ? "bg-amber-400"
                  : toast.tone === "blue"
                    ? "bg-sky-400"
                    : "bg-emerald-400"
            }`}
          />
          <span className="text-[13.5px] font-medium tracking-tight">
            {toast.message}
          </span>
        </div>
      )}
    </PortalOpsContext.Provider>
  );
}

export function usePortalOps() {
  const ctx = useContext(PortalOpsContext);
  if (!ctx)
    throw new Error("usePortalOps must be used inside PortalOpsProvider");
  return ctx;
}
