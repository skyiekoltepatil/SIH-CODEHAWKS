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
        requireAdmin,
        appendAudit,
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
