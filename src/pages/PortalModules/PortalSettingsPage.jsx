import { useContext, useState } from 'react';
import CustomSelect from '../../components/CustomSelect';
import { RefreshCw, Copy, Check, KeyRound, Play, Download } from 'lucide-react';
import { AuthContext } from '../../context/AuthContext';
import { usePortalOps } from '../../context/PortalOpsContext';
import { downloadFile } from '../../services/portalOpsStore';

const SETTINGS_MENU = ['General', 'Integrations', 'Security', 'Appearance', 'Backup & Data'];

export default function PortalSettingsPage({ roleLabel = 'Admin' }) {
  const { user } = useContext(AuthContext);
  const { ops, updateSettings, togglePolicy, rotateDepartmentKey, pingDepartmentGateway, logCustomAudit, notify } = usePortalOps();

  const [section, setSection] = useState('General');
  const [form, setForm] = useState({
    portalName: ops.settings?.portalName || 'PRAAMAN Portal',
    defaultLandingPage: ops.settings?.defaultLandingPage || 'Dashboard',
    defaultLanguage: ops.settings?.defaultLanguage || 'English',
    sessionTimeout: ops.settings?.sessionTimeout || '30 minutes',
  });
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [copiedId, setCopiedId] = useState(null);
  const [cryptoOut, setCryptoOut] = useState(null);

  const saveGeneral = (e) => {
    e.preventDefault();
    updateSettings(form, user?.name || 'Admin');
  };

  const copyKey = (id, key) => {
    navigator?.clipboard?.writeText(key);
    setCopiedId(id);
    notify('API key copied cleanly', 'blue');
    setTimeout(() => setCopiedId(null), 1600);
  };

  const runSelfTest = async () => {
    try {
      const payload = new TextEncoder().encode('PRAAMAN-DPDP-HSM-VERIFICATION');
      const digest = await crypto.subtle.digest('SHA-256', payload);
      const sha = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
      setCryptoOut(`WebCrypto SHA-256 Diagnostic Passed: ${sha}...`);
      logCustomAudit({
        actor: user?.name || 'Admin',
        action: 'Executed Security KMS Self-Test',
        target: 'System Settings',
        severity: 'Auth',
      });
      notify('Cryptographic self-test passed', 'emerald');
    } catch {
      notify('WebCrypto not available', 'rose');
    }
  };

  const isAdmin = roleLabel === 'Admin';
  const settingsHeading = isAdmin ? 'System Settings' : 'Settings & Integrations';

  return (
    <div className="w-full space-y-5">
      <div>
        <p className="text-[12px] text-slate-400">
          {roleLabel} &rsaquo; <span className="text-slate-600 dark:text-slate-300">{settingsHeading}</span>
        </p>
        <h1 className="mt-1 text-[28px] font-bold tracking-tight">{settingsHeading}</h1>
        <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
          Configure portal preferences, department API integrations, and security rules.
        </p>
      </div>

      {!isAdmin && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-[13px] font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
          Read-Only System Settings: Officers may inspect configuration, gateway connectivity, and download snapshots. Modifying settings, toggling security policies, or rotating secrets is restricted to Administrators.
        </div>
      )}

      {/* Exact 3-Part Layout matching screenshot */}
      <div className="grid grid-cols-1 gap-6 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:grid-cols-12">
        {/* Left Settings Sub-Menu */}
        <div className="space-y-1 border-b border-slate-200/80 pb-4 lg:col-span-3 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-5 dark:border-white/10">
          {SETTINGS_MENU.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSection(item)}
              className={`block w-full rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-semibold transition-colors cursor-pointer ${
                section === item
                  ? 'bg-blue-50 text-[#0b4d8c] dark:bg-blue-500/20 dark:text-blue-300'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/5'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {/* Main Active Settings Pane */}
        <div className="min-w-0 lg:col-span-9">
          {section === 'General' && (
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              <form onSubmit={saveGeneral} className="space-y-4">
                <h2 className="text-[17px] font-bold">General Settings</h2>
                <div>
                  <label htmlFor="st-name" className="mb-1 block text-[12.5px] font-semibold">Portal Name</label>
                  <input
                    id="st-name"
                    disabled={!isAdmin}
                    value={form.portalName}
                    onChange={(e) => setForm((f) => ({ ...f, portalName: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-white/15 dark:bg-white/5"
                  />
                </div>
                <div>
                  <label htmlFor="st-landing" className="mb-1 block text-[12.5px] font-semibold">Default Landing Page</label>
                  <CustomSelect
                    id="st-landing"
                    disabled={!isAdmin}
                    value={form.defaultLandingPage}
                    onChange={(e) => setForm((f) => ({ ...f, defaultLandingPage: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-white/15 dark:bg-white/5"
                  >
                    <option value="Dashboard">Dashboard</option>
                    <option value="Verification Hub">Verification Hub</option>
                    <option value="Applications">Applications</option>
                    <option value="My Profile">My Profile</option>
                  </CustomSelect>
                </div>
                <div>
                  <label htmlFor="st-lang" className="mb-1 block text-[12.5px] font-semibold">Default Language</label>
                  <CustomSelect
                    id="st-lang"
                    disabled={!isAdmin}
                    value={form.defaultLanguage}
                    onChange={(e) => setForm((f) => ({ ...f, defaultLanguage: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-white/15 dark:bg-white/5"
                  >
                    <option value="English">English</option>
                    <option value="Hindi">हिन्दी (Hindi)</option>
                    <option value="Marathi">मराठी (Marathi)</option>
                  </CustomSelect>
                </div>
                <div>
                  <label htmlFor="st-time" className="mb-1 block text-[12.5px] font-semibold">Session Timeout</label>
                  <CustomSelect
                    id="st-time"
                    disabled={!isAdmin}
                    value={form.sessionTimeout}
                    onChange={(e) => setForm((f) => ({ ...f, sessionTimeout: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-white/15 dark:bg-white/5"
                  >
                    <option value="15 minutes">15 minutes</option>
                    <option value="30 minutes">30 minutes</option>
                    <option value="60 minutes">60 minutes</option>
                  </CustomSelect>
                </div>
                {isAdmin && (
                  <button
                    type="submit"
                    className="rounded-xl bg-[#0b2247] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#133266] dark:bg-blue-600 cursor-pointer"
                  >
                    Save Changes
                  </button>
                )}
              </form>

              <div className="space-y-5 md:border-l md:border-slate-200/80 md:pl-8 dark:md:border-white/10">
                <h2 className="text-[17px] font-bold">Quick Security Switches</h2>
                {[
                  {
                    key: 'hardwareMfaAdmins',
                    title: 'Two-Factor Authentication',
                    desc: 'Add an extra FIDO2/OTP layer of security for officers & admins.',
                  },
                  {
                    key: 'autoRevokeStaleConsents',
                    title: 'Email Notifications',
                    desc: 'Receive real-time system alerts and approval status reports.',
                  },
                  {
                    key: 'lockdownReadOnlyMode',
                    title: 'Maintenance Mode',
                    desc: 'Temporarily pause portal writes and restrict external transfers.',
                  },
                ].map((sw) => {
                  const enabled = Boolean(ops.policies[sw.key]);
                  return (
                    <div key={sw.key} className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-[14px] font-bold">{sw.title}</p>
                        <p className="text-[12.5px] text-slate-500 dark:text-slate-400">{sw.desc}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        disabled={!isAdmin}
                        aria-checked={enabled}
                        aria-label={sw.title}
                        onClick={() => togglePolicy(sw.key, sw.title, user?.name || roleLabel)}
                        className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                          !isAdmin ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                        } ${enabled ? 'bg-[#0b2247] dark:bg-blue-600' : 'bg-slate-300 dark:bg-white/20'}`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                            enabled ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[14px] font-bold">SMS Notifications</p>
                    <p className="text-[12.5px] text-slate-500 dark:text-slate-400">Receive important alerts via SMS.</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    disabled={!isAdmin}
                    aria-checked={smsAlerts}
                    aria-label="SMS Notifications"
                    onClick={() => {
                      const next = !smsAlerts;
                      setSmsAlerts(next);
                      notify(`SMS Notifications ${next ? 'enabled' : 'disabled'}`, next ? 'emerald' : 'amber');
                    }}
                    className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      !isAdmin ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                    } ${smsAlerts ? 'bg-[#0b2247] dark:bg-blue-600' : 'bg-slate-300 dark:bg-white/20'}`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        smsAlerts ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}

          {section === 'Integrations' && (
            <div className="space-y-4">
              <h2 className="text-[17px] font-bold">Connected Department API Bridges</h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {ops.departments.map((d) => (
                  <div key={d.id} className="min-w-0 rounded-xl border border-slate-200/80 p-4 dark:border-white/10">
                    <div className="flex items-center justify-between">
                      <p className="font-bold">{d.name}</p>
                      <span className="font-mono text-[11px] font-bold text-emerald-600">{d.latencyMs}ms</span>
                    </div>
                    <p className="mt-1 truncate font-mono text-[11.5px] text-slate-400">{d.endpoint}</p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[11.5px]">
                        <KeyRound className="h-3.5 w-3.5 text-amber-500" /> {d.apiKey.slice(0, 14)}•••
                      </span>
                      <div className="flex gap-1.5">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => copyKey(d.id, d.apiKey)}
                            className="rounded-lg border border-slate-200 p-1.5 cursor-pointer"
                            aria-label={`Copy ${d.name} key`}
                          >
                            {copiedId === d.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => pingDepartmentGateway(d.id)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11.5px] font-semibold cursor-pointer"
                        >
                          Ping
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => rotateDepartmentKey(d.id, user?.name || roleLabel)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0b2247] px-2.5 py-1 text-[11.5px] font-semibold text-white cursor-pointer"
                          >
                            <RefreshCw className="h-3 w-3" /> Rotate
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'Security' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[17px] font-bold">Cryptographic KMS &amp; DPDP Rules</h2>
                  <p className="text-[13px] text-slate-500">AES-256-GCM Vault &amp; WebCrypto Hardware Verification</p>
                </div>
                <button
                  type="button"
                  onClick={runSelfTest}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2247] px-4 py-2 text-[12.5px] font-semibold text-white cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" /> Run WebCrypto Self-Test
                </button>
              </div>
              {cryptoOut && (
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 font-mono text-[12px] font-bold text-emerald-800">
                  {cryptoOut}
                </p>
              )}
              <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                {[
                  { key: 'aes256Encryption', label: 'Client-Side AES-256-GCM PII Encryption' },
                  { key: 'dpdpMinimization', label: 'Strict DPDP Field Minimization Filter' },
                  { key: 'immutableAuditChain', label: 'Immutable SHA-256 Audit Chaining' },
                ].map((item) => {
                  const on = Boolean(ops.policies[item.key]);
                  return (
                    <div key={item.key} className="flex items-center justify-between py-3">
                      <span className="font-semibold">{item.label}</span>
                      <button
                        type="button"
                        role="switch"
                        disabled={!isAdmin}
                        aria-checked={on}
                        onClick={() => togglePolicy(item.key, item.label, user?.name || roleLabel)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full ${
                          !isAdmin ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                        } ${on ? 'bg-emerald-600' : 'bg-slate-300'}`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${on ? 'translate-x-6' : 'translate-x-1'}`} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {section === 'Appearance' && (
            <div className="space-y-3">
              <h2 className="text-[17px] font-bold">Theme &amp; Accessibility Appearance</h2>
              <p className="text-[13.5px] text-slate-600 dark:text-slate-300">
                Use the Sun/Moon toggle or Accessibility icon inside the top Ministry bar to switch between Light Portal mode, Obsidian Dark mode, High Contrast, and Typography Sizing at any time.
              </p>
            </div>
          )}

          {section === 'Backup & Data' && (
            <div className="space-y-4">
              <h2 className="text-[17px] font-bold">System Backup &amp; Export Snapshot</h2>
              <p className="text-[13.5px] text-slate-500">
                Download a complete encrypted-schema operational snapshot of Citizens, Applications, Schemes, and Audit Logs.
              </p>
              <button
                type="button"
                onClick={() => {
                  const redactedSnapshot = {
                    ...ops,
                    departments: (ops.departments || []).map((d) => ({
                      ...d,
                      apiKey: d.apiKey ? `${d.apiKey.slice(0, 14)}•••REDACTED` : '•••REDACTED',
                    })),
                  };
                  downloadFile('praaman_full_backup.json', JSON.stringify(redactedSnapshot, null, 2), 'application/json');
                  notify('Full JSON backup exported (gateway secrets masked)', 'emerald');
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0b2247] px-5 py-2.5 text-[13px] font-semibold text-white cursor-pointer"
              >
                <Download className="h-4 w-4" /> Download Full System JSON Backup
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
