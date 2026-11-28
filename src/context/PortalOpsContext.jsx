import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { AuthContext } from './AuthContext.jsx';
import { loadOpsState, saveOpsState, generateAuditHash } from '../services/portalOpsStore.js';

const PortalOpsContext = createContext(null);

export function PortalOpsProvider({ children }) {
  const auth = useContext(AuthContext);
  const [ops, setOps] = useState(loadOpsState);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    saveOpsState(ops);
  }, [ops]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const notify = useCallback((message, tone = 'emerald') => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  const requireAdmin = useCallback(
    (actionLabel) => {
      if (auth?.role === 'admin') return true;
      notify(`Restricted to Administrators: Officers cannot ${actionLabel}.`, 'amber');
      return false;
    },
    [auth?.role, notify]
  );

  const appendAudit = useCallback((prevState, { actor, action, target, severity = 'Info' }) => {
    const latest = prevState.auditLogs?.[0];
    const prevHash = latest?.hash || '0000000000000000';
    const nextEntry = {
      id: `AUD-${Math.floor(9005 + Math.random() * 900)}`,
      timestamp: `${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}, ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`,
      actor,
      action,
      target,
      severity,
      prevHash,
      hash: generateAuditHash(prevHash, `${actor}|${action}|${target}`),
    };
    return [nextEntry, ...(prevState.auditLogs || [])];
  }, []);

  const updateApplicationStatus = useCallback(
    (appId, status, remarks, actor = 'Officer Desk') => {
      setOps((prev) => {
        const nextApps = prev.applications.map((a) =>
          a.id === appId
            ? {
                ...a,
                status,
                remarks: remarks !== undefined ? remarks : a.remarks,
                history: [
                  {
                    at: `${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}, ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`,
                    event: `Status updated to ${status} by ${actor}`,
                  },
                  ...(a.history || []),
                ],
              }
            : a
        );
        const app = prev.applications.find((a) => a.id === appId);
        return {
          ...prev,
          applications: nextApps,
          auditLogs: appendAudit(prev, {
            actor,
            action: `${status} Application ${appId}`,
            target: app?.schemeName || 'Applications',
            severity: status === 'Approved' ? 'Auth' : status === 'Rejected' ? 'Warning' : 'Info',
          }),
        };
      });
      notify(`Application ${appId} updated to ${status}`, status === 'Rejected' ? 'rose' : 'emerald');
    },
    [appendAudit, notify]
  );

  const addCitizenRecord = useCallback(
    (citizen, actor = 'Admin') => {
      if (!requireAdmin('register new citizen records')) return;
      setOps((prev) => {
        const entry = {
          id: `CIT-${Math.floor(4010 + Math.random() * 900)}`,
          status: 'Pending',
          lifeCert: 'Pending Verification',
          ...citizen,
        };
        return {
          ...prev,
          citizens: [entry, ...(prev.citizens || [])],
          auditLogs: appendAudit(prev, {
            actor,
            action: `Registered citizen ${entry.name}`,
            target: 'Citizens',
            severity: 'Info',
          }),
        };
      });
      notify(`Citizen "${citizen.name}" added to registry`, 'emerald');
    },
    [appendAudit, notify, requireAdmin]
  );

  const toggleCitizenStatus = useCallback(
    (citId, actor = 'Verification Desk') => {
      setOps((prev) => {
        let targetName = citId;
        let nextStatus = 'Verified';
        const nextCitizens = prev.citizens.map((c) => {
          if (c.id !== citId) return c;
          targetName = c.name;
          nextStatus = c.status === 'Verified' ? 'Pending' : 'Verified';
          return { ...c, status: nextStatus };
        });
        return {
          ...prev,
          citizens: nextCitizens,
          auditLogs: appendAudit(prev, {
            actor,
            action: `Citizen ${targetName} marked ${nextStatus}`,
            target: 'Citizens',
            severity: 'Auth',
          }),
        };
      });
      notify('Citizen verification status updated', 'emerald');
    },
    [appendAudit, notify]
  );

  const verifyKycDocument = useCallback(
    (docId, status, actor = 'Verification Hub') => {
      setOps((prev) => ({
        ...prev,
        kycDocuments: prev.kycDocuments.map((d) =>
          d.id === docId
            ? {
                ...d,
                status,
                tamperScore:
                  status === 'Verified'
                    ? '0.00% Drift · Cryptographic Match'
                    : 'Flagged for Re-Upload / Check',
              }
            : d
        ),
        auditLogs: appendAudit(prev, {
          actor,
          action: `Document ${docId} verified -> ${status}`,
          target: 'Verification',
          severity: status === 'Verified' ? 'Auth' : 'Warning',
        }),
      }));
      notify(`Document ${docId} marked ${status}`, status === 'Verified' ? 'emerald' : 'amber');
    },
    [appendAudit, notify]
  );

  const toggleTransferConsent = useCallback(
    (transferId, nextStatus, actor = 'Data Transfer Engine') => {
      setOps((prev) => ({
        ...prev,
        transfers: prev.transfers.map((t) => (t.id === transferId ? { ...t, status: nextStatus } : t)),
        auditLogs: appendAudit(prev, {
          actor,
          action: `Data Transfer ${transferId} set to ${nextStatus}`,
          target: 'Data Transfer',
          severity: 'Consent',
        }),
      }));
      notify(`Data exchange ${transferId} is now ${nextStatus}`, nextStatus === 'Active' ? 'emerald' : 'amber');
    },
    [appendAudit, notify]
  );

  const resolveGrievance = useCallback(
    (grvId, status, officerNote, actor = 'Officer Desk') => {
      setOps((prev) => ({
        ...prev,
        grievances: prev.grievances.map((g) =>
          g.id === grvId
            ? {
                ...g,
                status,
                officerNote: officerNote ?? g.officerNote,
                sla: status === 'Resolved' ? 'Closed within SLA' : g.sla,
              }
            : g
        ),
        auditLogs: appendAudit(prev, {
          actor,
          action: `Grievance ${grvId} updated to ${status}`,
          target: 'Grievances',
          severity: 'Info',
        }),
      }));
      notify(`Grievance ${grvId} updated to ${status}`, 'emerald');
    },
    [appendAudit, notify]
  );

  const addNotificationBroadcast = useCallback(
    (notif, actor = 'Admin') => {
      setOps((prev) => {
        const entry = {
          id: `NTF-${Math.floor(110 + Math.random() * 800)}`,
          timestamp: `${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}, ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`,
          ...notif,
        };
        return {
          ...prev,
          notifications: [entry, ...(prev.notifications || [])],
          auditLogs: appendAudit(prev, {
            actor,
            action: `Broadcast notification "${entry.title}" to ${entry.audience}`,
            target: 'Notifications',
            severity: 'Info',
          }),
        };
      });
      notify(`Announcement "${notif.title}" published`, 'emerald');
    },
    [appendAudit, notify]
  );

  const addUserAccount = useCallback(
    (newUser, actor = 'Admin') => {
      if (!requireAdmin('create user accounts')) return;
      setOps((prev) => {
        const entry = {
          id: `USR-${Math.floor(200 + Math.random() * 800)}`,
          officerId: newUser.officerId || `OFF-${Math.floor(28500 + Math.random() * 499)}`,
          mobile: newUser.mobile || '+91 98765 00000',
          jurisdiction: newUser.jurisdiction || 'Pune District',
          mfa: newUser.role === 'Admin' ? 'FIDO2 Passkey' : 'NIC Parichay + DSC',
          status: 'Active',
          lastActive: 'Provisioned now',
          ...newUser,
        };
        return {
          ...prev,
          users: [entry, ...prev.users],
          roles: (prev.roles || []).map((r) =>
            r.name === entry.role ? { ...r, usersCount: r.usersCount + 1 } : r
          ),
          auditLogs: appendAudit(prev, {
            actor,
            action: `Created ${entry.role} account: ${entry.name} (${entry.officerId})`,
            target: 'Users & Roles',
            severity: 'Auth',
          }),
        };
      });
      notify(`User "${newUser.name}" created & activated`, 'emerald');
    },
    [appendAudit, notify, requireAdmin]
  );

  const createRole = useCallback(
    (roleData, actor = 'Admin') => {
      if (!requireAdmin('create system roles')) return;
      const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      setOps((prev) => {
        const nextRole = {
          id: `ROL-${Date.now().toString().slice(-4)}`,
          usersCount: 0,
          status: 'Active',
          createdOn: today,
          updatedOn: today,
          tone: 'blue',
          shortAccess: roleData.accessLevel?.split(' ')[0] || 'Custom',
          ...roleData,
        };
        return {
          ...prev,
          roles: [...(prev.roles || []), nextRole],
          rolePermissions: {
            ...(prev.rolePermissions || {}),
            [nextRole.name]: {
              dashboard: { view: true, create: false, edit: false, approve: false, delete: false },
              applications: { view: true, create: false, edit: false, approve: false, delete: false },
              verification: { view: true, create: false, edit: false, approve: false, delete: false },
              citizens: { view: true, create: false, edit: false, approve: false, delete: false },
              schemes: { view: true, create: false, edit: false, approve: false, delete: false },
              grievances: { view: true, create: false, edit: false, approve: false, delete: false },
              reports: { view: true, create: false, edit: false, approve: false, delete: false },
              users: { view: false, create: false, edit: false, approve: false, delete: false },
            },
          },
          auditLogs: appendAudit(prev, {
            actor,
            action: `Created system role "${nextRole.name}"`,
            target: 'Users & Roles',
            severity: 'Auth',
          }),
        };
      });
      notify(`Role "${roleData.name}" created`, 'emerald');
    },
    [appendAudit, notify, requireAdmin]
  );

  const updateRole = useCallback(
    (roleId, patch, actor = 'Admin') => {
      if (!requireAdmin('modify system roles')) return;
      const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      setOps((prev) => ({
        ...prev,
        roles: (prev.roles || []).map((r) =>
          r.id === roleId ? { ...r, ...patch, updatedOn: today } : r
        ),
        auditLogs: appendAudit(prev, {
          actor,
          action: `Updated role configuration for "${patch.name || roleId}"`,
          target: 'Users & Roles',
          severity: 'Info',
        }),
      }));
      notify('Role details updated', 'emerald');
    },
    [appendAudit, notify, requireAdmin]
  );

  const toggleRolePermission = useCallback(
    (roleName, moduleKey, permKey, actor = 'Admin') => {
      if (!requireAdmin('modify role permissions')) return;
      setOps((prev) => {
        const currentRolePerms = prev.rolePermissions?.[roleName] || {};
        const currentModPerms = currentRolePerms[moduleKey] || { view: false, create: false, edit: false, approve: false, delete: false };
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
            action: `${nextVal ? 'Granted' : 'Revoked'} ${permKey.toUpperCase()} on ${moduleKey} for ${roleName}`,
            target: 'Users & Roles',
            severity: 'Auth',
          }),
        };
      });
    },
    [appendAudit, requireAdmin]
  );

  const decideOfficerVerification = useCallback(
    (appId, decision, remarks = '', actor = 'Admin', assignedRoleOverride = null) => {
      if (!requireAdmin('approve or reject system officer onboarding accounts')) return;
      const stamp = `${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}, ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
      const allowRoleOverride = Boolean(assignedRoleOverride);
      setOps((prev) => {
        const targetReq = (prev.officerVerifications || []).find((o) => o.id === appId);
        const grantedRole = allowRoleOverride ? assignedRoleOverride : targetReq?.roleRequested;
        const nextVerifications = (prev.officerVerifications || []).map((o) =>
          o.id === appId
            ? {
                ...o,
                status: decision,
                roleRequested: decision === 'Approved' && grantedRole ? grantedRole : o.roleRequested,
                remarks: remarks || (decision === 'Approved' ? `Verified & activated as ${grantedRole}` : 'Verification rejected'),
                history: [{ at: stamp, event: `${decision} (${grantedRole || o.roleRequested}) by ${actor}` }, ...(o.history || [])],
              }
            : o
        );

        let nextUsers = prev.users;
        let nextRoles = prev.roles || [];
        if (decision === 'Approved' && targetReq) {
          const exists = prev.users.some((u) => u.officerId === targetReq.officerId);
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
                mfa: 'NIC Parichay + DSC',
                status: 'Active',
                lastActive: 'Verified now',
              },
              ...prev.users,
            ];
            nextRoles = nextRoles.map((r) =>
              r.name === (grantedRole || targetReq.roleRequested) ? { ...r, usersCount: r.usersCount + 1 } : r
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
            action: `${decision} Officer Onboarding ${appId} (${targetReq?.name || ''} · ${grantedRole || ''})`,
            target: 'Users & Roles',
            severity: decision === 'Approved' ? 'Auth' : 'Warning',
          }),
        };
      });
      notify(
        decision === 'Approved'
          ? `Officer ${appId} approved & activated cleanly`
          : `Officer verification ${appId} rejected`,
        decision === 'Approved' ? 'emerald' : 'rose'
      );
    },
    [appendAudit, notify, requireAdmin]
  );

  const assignRoleToPerson = useCallback(
    (userId, newRole, newDepartment, newJurisdiction, actor = 'Admin') => {
      if (!requireAdmin('assign roles to users')) return;
      setOps((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        if (!target) return prev;
        const oldRole = target.role;
        const nextRoles = (prev.roles || []).map((r) => {
          if (oldRole === newRole) return r;
          if (r.name === oldRole) return { ...r, usersCount: Math.max(0, r.usersCount - 1) };
          if (r.name === newRole) return { ...r, usersCount: r.usersCount + 1 };
          return r;
        });
        const nextDept = newDepartment || target.department;
        const nextJur = newJurisdiction || target.jurisdiction;
        return {
          ...prev,
          users: prev.users.map((u) =>
            u.id === userId
              ? { ...u, role: newRole, department: nextDept, jurisdiction: nextJur }
              : u
          ),
          roles: nextRoles,
          auditLogs: appendAudit(prev, {
            actor,
            action: `Assigned role "${newRole}" to ${target.name} (${target.officerId || userId}) · ${nextDept}`,
            target: 'Users & Roles',
            severity: 'Auth',
          }),
        };
      });
      notify(`Role "${newRole}" assigned cleanly`, 'emerald');
    },
    [appendAudit, notify, requireAdmin]
  );

  const updateUserAccount = useCallback(
    (userId, patch, actor = 'Admin') => {
      if (!requireAdmin('modify user accounts or roles')) return;
      setOps((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        const oldRole = target?.role;
        const newRole = patch.role || oldRole;
        const nextRoles = (prev.roles || []).map((r) => {
          if (!oldRole || oldRole === newRole) return r;
          if (r.name === oldRole) return { ...r, usersCount: Math.max(0, r.usersCount - 1) };
          if (r.name === newRole) return { ...r, usersCount: r.usersCount + 1 };
          return r;
        });
        return {
          ...prev,
          users: prev.users.map((u) => (u.id === userId ? { ...u, ...patch } : u)),
          roles: nextRoles,
          auditLogs: appendAudit(prev, {
            actor,
            action: `Updated role/profile for ${patch.name || target?.name || userId}`,
            target: 'Users & Roles',
            severity: 'Auth',
          }),
        };
      });
      notify('User access details updated', 'emerald');
    },
    [appendAudit, notify, requireAdmin]
  );

  const toggleUserStatus = useCallback(
    (userId, actor = 'Admin') => {
      if (!requireAdmin('suspend or activate user accounts')) return;
      setOps((prev) => {
        let changedUser = null;
        let nextStatus = 'Active';
        const nextUsers = prev.users.map((u) => {
          if (u.id !== userId) return u;
          changedUser = u;
          nextStatus = u.status === 'Active' ? 'Suspended' : 'Active';
          return { ...u, status: nextStatus };
        });
        return {
          ...prev,
          users: nextUsers,
          auditLogs: appendAudit(prev, {
            actor,
            action: `${nextStatus === 'Suspended' ? 'Suspended' : 'Activated'} ${changedUser?.name || userId}`,
            target: 'Users & Roles',
            severity: nextStatus === 'Suspended' ? 'Warning' : 'Auth',
          }),
        };
      });
      notify('User access status updated', 'blue');
    },
    [appendAudit, notify, requireAdmin]
  );

  const addScheme = useCallback(
    (scheme, actor = 'Admin') => {
      setOps((prev) => {
        const item = {
          id: `SCH-${String(prev.schemes.length + 1).padStart(3, '0')}`,
          active: true,
          status: 'Active',
          beneficiaries: '0 (New)',
          description: 'Government welfare assistance program integrated with Praaman.',
          ...scheme,
        };
        return {
          ...prev,
          schemes: [item, ...prev.schemes],
          auditLogs: appendAudit(prev, {
            actor,
            action: `Created scheme "${item.name}"`,
            target: 'Schemes & Services',
            severity: 'Info',
          }),
        };
      });
      notify(`Scheme "${scheme.name}" created`, 'emerald');
    },
    [appendAudit, notify]
  );

  const updateScheme = useCallback(
    (schemeId, patch, actor = 'Admin') => {
      if (!requireAdmin('edit existing system schemes')) return;
      setOps((prev) => {
        const found = prev.schemes.find((s) => s.id === schemeId);
        return {
          ...prev,
          schemes: prev.schemes.map((s) => (s.id === schemeId ? { ...s, ...patch } : s)),
          auditLogs: appendAudit(prev, {
            actor,
            action: `Updated scheme "${patch.name || found?.name || schemeId}"`,
            target: 'Schemes & Services',
            severity: 'Info',
          }),
        };
      });
      notify('Scheme details updated', 'emerald');
    },
    [appendAudit, notify, requireAdmin]
  );

  const toggleSchemeActive = useCallback(
    (schemeId, actor = 'Admin') => {
      if (!requireAdmin('archive or toggle existing system schemes')) return;
      setOps((prev) => {
        const found = prev.schemes.find((s) => s.id === schemeId);
        const nextActive = !found?.active;
        return {
          ...prev,
          schemes: prev.schemes.map((s) =>
            s.id === schemeId ? { ...s, active: nextActive, status: nextActive ? 'Active' : 'Archived' } : s
          ),
          auditLogs: appendAudit(prev, {
            actor,
            action: `${nextActive ? 'Activated' : 'Archived'} ${found?.name || schemeId}`,
            target: 'Schemes & Services',
            severity: 'Info',
          }),
        };
      });
      notify('Scheme status updated', 'blue');
    },
    [appendAudit, notify, requireAdmin]
  );

  const rotateDepartmentKey = useCallback(
    (deptId, actor = 'Admin') => {
      if (!requireAdmin('rotate gateway API keys')) return;
      const bytes = new Uint8Array(8);
      if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        crypto.getRandomValues(bytes);
      }
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      const newKey = `prm_live_${hex}`;

      setOps((prev) => {
        const dept = prev.departments.find((d) => d.id === deptId);
        return {
          ...prev,
          departments: prev.departments.map((d) =>
            d.id === deptId ? { ...d, apiKey: newKey, status: 'Connected', latencyMs: Math.floor(22 + Math.random() * 18) } : d
          ),
          auditLogs: appendAudit(prev, {
            actor,
            action: `Rotated API Key for ${dept?.name || deptId}`,
            target: 'Settings & Integrations',
            severity: 'Auth',
          }),
        };
      });
      notify('Gateway API secret rotated', 'emerald');
    },
    [appendAudit, notify, requireAdmin]
  );

  const pingDepartmentGateway = useCallback(
    (deptId) => {
      const simulatedLatency = Math.floor(20 + Math.random() * 24);
      setOps((prev) => ({
        ...prev,
        departments: prev.departments.map((d) =>
          d.id === deptId ? { ...d, latencyMs: simulatedLatency, status: 'Connected' } : d
        ),
      }));
      notify(`Department bridge reachable (${simulatedLatency}ms)`, 'emerald');
    },
    [notify]
  );

  const updateSettings = useCallback(
    (patch, actor = 'Admin') => {
      if (!requireAdmin('modify system settings')) return;
      setOps((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        auditLogs: appendAudit(prev, {
          actor,
          action: 'Updated System Settings configuration',
          target: 'System Settings',
          severity: 'Info',
        }),
      }));
      notify('System settings saved', 'emerald');
    },
    [appendAudit, notify, requireAdmin]
  );

  const togglePolicy = useCallback(
    (policyKey, label, actor = 'Admin') => {
      if (!requireAdmin('modify security or DPDP policies')) return;
      setOps((prev) => {
        const nextVal = !prev.policies[policyKey];
        return {
          ...prev,
          policies: { ...prev.policies, [policyKey]: nextVal },
          auditLogs: appendAudit(prev, {
            actor,
            action: `Policy "${label}" ${nextVal ? 'ENABLED' : 'DISABLED'}`,
            target: 'Security & Settings',
            severity: policyKey === 'lockdownReadOnlyMode' && nextVal ? 'Warning' : 'Auth',
          }),
        };
      });
      notify(`Policy "${label}" updated`, 'blue');
    },
    [appendAudit, notify, requireAdmin]
  );

  const logCustomAudit = useCallback(
    (entry) => {
      setOps((prev) => ({
        ...prev,
        auditLogs: appendAudit(prev, entry),
      }));
    },
    [appendAudit]
  );

  return (
    <PortalOpsContext.Provider
      value={{
        ops,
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
              toast.tone === 'rose'
                ? 'bg-rose-400'
                : toast.tone === 'amber'
                ? 'bg-amber-400'
                : toast.tone === 'blue'
                ? 'bg-sky-400'
                : 'bg-emerald-400'
            }`}
          />
          <span className="text-[13.5px] font-medium tracking-tight">{toast.message}</span>
        </div>
      )}
    </PortalOpsContext.Provider>
  );
}

export function usePortalOps() {
  const ctx = useContext(PortalOpsContext);
  if (!ctx) throw new Error('usePortalOps must be used inside PortalOpsProvider');
  return ctx;
}
