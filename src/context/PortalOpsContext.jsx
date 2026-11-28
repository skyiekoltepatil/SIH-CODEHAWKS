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
        addScheme,
        updateScheme,
        toggleSchemeActive,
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
