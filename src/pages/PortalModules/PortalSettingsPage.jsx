import { useContext, useState } from "react";
import CustomSelect from "../../components/CustomSelect";
import {
  RefreshCw,
  Copy,
  Check,
  KeyRound,
  Play,
  Download,
  Plus,
  ShieldOff,
  ShieldCheck,
  Trash2,
  Database,
} from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { usePortalOps } from "../../context/PortalOpsContext";
import { downloadFile } from "../../services/portalOpsStore";
import {
  LINKED_DEPARTMENTS,
  MIDDLEWARE_SCOPES,
} from "../../services/middlewareApi";
import {
  bootstrapSqlDatabases,
  checkSqlDatabasesHealth,
  getSqlApiBaseUrl,
} from "../../services/cloudflareSqlApi";

const SETTINGS_MENU = [
  "General",
  "Integrations",
  "Security",
  "Appearance",
  "Backup & Data",
];

export default function PortalSettingsPage({ roleLabel = "Admin" }) {
  const { user } = useContext(AuthContext);
  const {
    ops,
    apiKeys,
    createApiKeyAction,
    toggleApiKeyStatusAction,
    deleteApiKeyAction,
    updateSettings,
    togglePolicy,
    rotateDepartmentKey,
    pingDepartmentGateway,
    logCustomAudit,
    databaseCounts,
    databaseSyncing,
    initializeDatabaseAction,
    refreshDatabaseCounts,
    notify,
  } = usePortalOps();

  const [section, setSection] = useState("General");
  const [form, setForm] = useState({
    portalName: ops.settings?.portalName || "PRAAMAN Portal",
    defaultLandingPage: ops.settings?.defaultLandingPage || "Dashboard",
    defaultLanguage: ops.settings?.defaultLanguage || "English",
    sessionTimeout: ops.settings?.sessionTimeout || "30 minutes",
  });
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [copiedId, setCopiedId] = useState(null);
  const [cryptoOut, setCryptoOut] = useState(null);

  const [newKeyForm, setNewKeyForm] = useState({
    name: "Scholarship Portal Pull Key",
    departmentId: "scholarship",
    scopes: ["basic", "education", "bank"],
    allowedDirections: ["push", "pull"],
    rateLimitPerMin: 120,
    ttlDays: 180,
  });
  const [newlyCreatedSecret, setNewlyCreatedSecret] = useState(null);
  const [creatingKey, setCreatingKey] = useState(false);
  const [sqlStatus, setSqlStatus] = useState(null);
  const [sqlBusy, setSqlBusy] = useState(false);

  const handleCheckSqlHealth = async () => {
    setSqlBusy(true);
    try {
      const base = getSqlApiBaseUrl();
      if (!base) {
        setSqlStatus({
          configured: false,
          message:
            "Set VITE_SQL_API_URL in Vercel / .env to connect live Cloudflare D1.",
        });
        notify(
          "VITE_SQL_API_URL not set yet — ready in wrangler.jsonc",
          "amber",
        );
        return;
      }
      const res = await checkSqlDatabasesHealth();
      setSqlStatus({ configured: true, ...res });
      notify("Cloudflare D1 SQL Gateway responded cleanly", "emerald");
    } catch (err) {
      setSqlStatus({
        configured: true,
        error: err?.message || "SQL Gateway unreachable",
      });
      notify(err?.message || "Cloudflare D1 health check failed", "rose");
    } finally {
      setSqlBusy(false);
    }
  };

  const handleBootstrapSql = async () => {
    if (!isAdmin || sqlBusy) return;
    setSqlBusy(true);
    try {
      const res = await bootstrapSqlDatabases();
      if (res?.skipped) {
        notify(
          "Configure VITE_SQL_API_URL first to connect live Worker.",
          "amber",
        );
      } else {
        setSqlStatus({
          configured: true,
          ok: true,
          databases: {
            USERS_DB: { bound: true, profilesCount: res?.counts?.USERS_DB },
            OFFICERS_DB: {
              bound: true,
              officersCount: res?.counts?.OFFICERS_DB,
            },
            ADMINS_DB: { bound: true, adminsCount: res?.counts?.ADMINS_DB },
          },
        });
        notify("Cloudflare D1 SQL Admin bootstrap completed", "emerald");
      }
    } catch (err) {
      notify(err?.message || "D1 SQL bootstrap failed", "rose");
    } finally {
      setSqlBusy(false);
    }
  };

  const toggleKeyScope = (scopeId) => {
    setNewKeyForm((prev) => {
      const exists = prev.scopes.includes(scopeId);
      if (exists && prev.scopes.length === 1) return prev;
      return {
        ...prev,
        scopes: exists
          ? prev.scopes.filter((s) => s !== scopeId)
          : [...prev.scopes, scopeId],
      };
    });
  };

  const handleCreateApiKey = async (e) => {
    e.preventDefault();
    if (!isAdmin || creatingKey) return;
    setCreatingKey(true);
    try {
      const dept = LINKED_DEPARTMENTS.find(
        (d) => d.id === newKeyForm.departmentId,
      );
      const res = await createApiKeyAction(
        {
          ...newKeyForm,
          departmentName: dept?.name || newKeyForm.departmentId,
        },
        user?.name || "Admin",
      );
      if (res?.rawSecret) {
        setNewlyCreatedSecret({
          id: res.keyRecord.id,
          name: res.keyRecord.name,
          rawSecret: res.rawSecret,
        });
      }
    } finally {
      setCreatingKey(false);
    }
  };

  const saveGeneral = (e) => {
    e.preventDefault();
    updateSettings(form, user?.name || "Admin");
  };

  const copyKey = (id, key) => {
    navigator?.clipboard?.writeText(key);
    setCopiedId(id);
    notify("API key copied cleanly", "blue");
    setTimeout(() => setCopiedId(null), 1600);
  };

  const runSelfTest = async () => {
    try {
      const payload = new TextEncoder().encode("PRAAMAN-DPDP-HSM-VERIFICATION");
      const digest = await crypto.subtle.digest("SHA-256", payload);
      const sha = Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, "0"),
      )
        .join("")
        .slice(0, 32);
      setCryptoOut(`WebCrypto SHA-256 Diagnostic Passed: ${sha}...`);
      logCustomAudit({
        actor: user?.name || "Admin",
        action: "Executed Security KMS Self-Test",
        target: "System Settings",
        severity: "Auth",
      });
      notify("Cryptographic self-test passed", "emerald");
    } catch {
      notify("WebCrypto not available", "rose");
    }
  };

  const isAdmin = roleLabel === "Admin";
  const settingsHeading = isAdmin
    ? "System Settings"
    : "Settings & Integrations";

  return (
    <div className="w-full space-y-5">
      <div>
        <p className="text-[12px] text-slate-400">
          {roleLabel} &rsaquo;{" "}
          <span className="text-slate-600 dark:text-slate-300">
            {settingsHeading}
          </span>
        </p>
        <h1 className="mt-1 text-[28px] font-bold tracking-tight">
          {settingsHeading}
        </h1>
        <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
          Configure portal preferences, department API integrations, and
          security rules.
        </p>
      </div>

      {!isAdmin && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-[13px] font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200"
        >
          Read-Only System Settings: Officers may inspect configuration, gateway
          connectivity, and download snapshots. Modifying settings, toggling
          security policies, or rotating secrets is restricted to
          Administrators.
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
                  ? "bg-blue-50 text-[#0b4d8c] dark:bg-blue-500/20 dark:text-blue-300"
                  : "text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/5"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {/* Main Active Settings Pane */}
        <div className="min-w-0 lg:col-span-9">
          {section === "General" && (
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              <form onSubmit={saveGeneral} className="space-y-4">
                <h2 className="text-[17px] font-bold">General Settings</h2>
                <div>
                  <label
                    htmlFor="st-name"
                    className="mb-1 block text-[12.5px] font-semibold"
                  >
                    Portal Name
                  </label>
                  <input
                    id="st-name"
                    disabled={!isAdmin}
                    value={form.portalName}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, portalName: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-white/15 dark:bg-white/5"
                  />
                </div>
                <div>
                  <label
                    htmlFor="st-landing"
                    className="mb-1 block text-[12.5px] font-semibold"
                  >
                    Default Landing Page
                  </label>
                  <CustomSelect
                    id="st-landing"
                    disabled={!isAdmin}
                    value={form.defaultLandingPage}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        defaultLandingPage: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-white/15 dark:bg-white/5"
                  >
                    <option value="Dashboard">Dashboard</option>
                    <option value="Verification Hub">Verification Hub</option>
                    <option value="Applications">Applications</option>
                    <option value="My Profile">My Profile</option>
                  </CustomSelect>
                </div>
                <div>
                  <label
                    htmlFor="st-lang"
                    className="mb-1 block text-[12.5px] font-semibold"
                  >
                    Default Language
                  </label>
                  <CustomSelect
                    id="st-lang"
                    disabled={!isAdmin}
                    value={form.defaultLanguage}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        defaultLanguage: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:border-white/15 dark:bg-white/5"
                  >
                    <option value="English">English</option>
                    <option value="Hindi">हिन्दी (Hindi)</option>
                    <option value="Marathi">मराठी (Marathi)</option>
                  </CustomSelect>
                </div>
                <div>
                  <label
                    htmlFor="st-time"
                    className="mb-1 block text-[12.5px] font-semibold"
                  >
                    Session Timeout
                  </label>
                  <CustomSelect
                    id="st-time"
                    disabled={!isAdmin}
                    value={form.sessionTimeout}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, sessionTimeout: e.target.value }))
                    }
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
                <h2 className="text-[17px] font-bold">
                  Quick Security Switches
                </h2>
                {[
                  {
                    key: "hardwareMfaAdmins",
                    title: "Two-Factor Authentication",
                    desc: "Add an extra FIDO2/OTP layer of security for officers & admins.",
                  },
                  {
                    key: "autoRevokeStaleConsents",
                    title: "Email Notifications",
                    desc: "Receive real-time system alerts and approval status reports.",
                  },
                  {
                    key: "lockdownReadOnlyMode",
                    title: "Maintenance Mode",
                    desc: "Temporarily pause portal writes and restrict external transfers.",
                  },
                ].map((sw) => {
                  const enabled = Boolean(ops.policies[sw.key]);
                  return (
                    <div
                      key={sw.key}
                      className="flex items-start justify-between gap-4"
                    >
                      <div>
                        <p className="text-[14px] font-bold">{sw.title}</p>
                        <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                          {sw.desc}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        disabled={!isAdmin}
                        aria-checked={enabled}
                        aria-label={sw.title}
                        onClick={() =>
                          togglePolicy(
                            sw.key,
                            sw.title,
                            user?.name || roleLabel,
                          )
                        }
                        className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                          !isAdmin
                            ? "cursor-not-allowed opacity-60"
                            : "cursor-pointer"
                        } ${enabled ? "bg-[#0b2247] dark:bg-blue-600" : "bg-slate-300 dark:bg-white/20"}`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                            enabled ? "translate-x-6" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[14px] font-bold">SMS Notifications</p>
                    <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                      Receive important alerts via SMS.
                    </p>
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
                      notify(
                        `SMS Notifications ${next ? "enabled" : "disabled"}`,
                        next ? "emerald" : "amber",
                      );
                    }}
                    className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      !isAdmin
                        ? "cursor-not-allowed opacity-60"
                        : "cursor-pointer"
                    } ${smsAlerts ? "bg-[#0b2247] dark:bg-blue-600" : "bg-slate-300 dark:bg-white/20"}`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        smsAlerts ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}

          {section === "Integrations" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[17px] font-bold">
                    Middleware API Keys &amp; Department Bridges
                  </h2>
                  <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                    Issue scoped SHA-256 hashed API keys so linked departments
                    can authenticate Site A &rarr; Site B data transfers and
                    citizen data fetches.
                  </p>
                </div>
              </div>

              {newlyCreatedSecret && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-500/40 dark:bg-emerald-500/15">
                  <p className="text-[12.5px] font-bold text-emerald-900 dark:text-emerald-200">
                    New API Key Issued ({newlyCreatedSecret.name}) — Copy it
                    now; only its SHA-256 hash is stored!
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <code className="flex-1 break-all rounded-lg bg-white px-3 py-2 font-mono text-[12.5px] font-bold text-slate-900 ring-1 ring-emerald-200 dark:bg-[#0b101d] dark:text-emerald-300">
                      {newlyCreatedSecret.rawSecret}
                    </code>
                    <button
                      type="button"
                      onClick={() =>
                        copyKey(
                          newlyCreatedSecret.id,
                          newlyCreatedSecret.rawSecret,
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-emerald-600 cursor-pointer"
                    >
                      {copiedId === newlyCreatedSecret.id ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Copy Secret Key
                    </button>
                  </div>
                </div>
              )}

              {isAdmin && (
                <form
                  onSubmit={handleCreateApiKey}
                  className="space-y-4 rounded-xl border border-slate-200/90 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/[0.03]"
                >
                  <div className="flex items-center gap-2">
                    <Plus className="h-4 w-4 text-blue-600" />
                    <h3 className="text-[14.5px] font-bold">
                      Create Scoped Middleware API Key
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="key-label"
                        className="mb-1 block text-[12px] font-semibold"
                      >
                        Key Label / Purpose
                      </label>
                      <input
                        id="key-label"
                        required
                        value={newKeyForm.name}
                        onChange={(e) =>
                          setNewKeyForm((f) => ({ ...f, name: e.target.value }))
                        }
                        placeholder="e.g. Scholarship DBT Pull Key"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="key-dept"
                        className="mb-1 block text-[12px] font-semibold"
                      >
                        Linked Department
                      </label>
                      <CustomSelect
                        id="key-dept"
                        value={newKeyForm.departmentId}
                        onChange={(e) => {
                          const dept = LINKED_DEPARTMENTS.find(
                            (d) => d.id === e.target.value,
                          );
                          setNewKeyForm((f) => ({
                            ...f,
                            departmentId: e.target.value,
                            name: `${dept?.name || e.target.value} Transfer Key`,
                            scopes: dept?.defaultScopes
                              ? [...dept.defaultScopes]
                              : f.scopes,
                          }));
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
                      >
                        {LINKED_DEPARTMENTS.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} ({d.code})
                          </option>
                        ))}
                      </CustomSelect>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label
                          htmlFor="key-ttl"
                          className="mb-1 block text-[12px] font-semibold"
                        >
                          Expiry (Days)
                        </label>
                        <input
                          id="key-ttl"
                          type="number"
                          min={1}
                          max={365}
                          value={newKeyForm.ttlDays}
                          onChange={(e) =>
                            setNewKeyForm((f) => ({
                              ...f,
                              ttlDays: Number(e.target.value) || 180,
                            }))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="key-rate"
                          className="mb-1 block text-[12px] font-semibold"
                        >
                          Req / Min
                        </label>
                        <input
                          id="key-rate"
                          type="number"
                          min={10}
                          max={5000}
                          value={newKeyForm.rateLimitPerMin}
                          onChange={(e) =>
                            setNewKeyForm((f) => ({
                              ...f,
                              rateLimitPerMin: Number(e.target.value) || 120,
                            }))
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-[12px] font-semibold">
                      Permitted Citizen Data Scopes
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {MIDDLEWARE_SCOPES.map((sc) => {
                        const active = newKeyForm.scopes.includes(sc.id);
                        return (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => toggleKeyScope(sc.id)}
                            className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-semibold transition cursor-pointer ${
                              active
                                ? "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-500/40 dark:bg-blue-500/20 dark:text-blue-200"
                                : "border-slate-200 bg-white text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400"
                            }`}
                          >
                            {active ? "✓ " : "+ "}
                            {sc.id}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={creatingKey}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2247] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#133266] disabled:opacity-60 dark:bg-blue-600 cursor-pointer"
                    >
                      <KeyRound className="h-4 w-4" />
                      {creatingKey
                        ? "Generating SHA-256 Key…"
                        : "Generate Scoped API Key"}
                    </button>
                  </div>
                </form>
              )}

              {/* Active API Key Registry */}
              <div className="space-y-2.5">
                <h3 className="text-[14px] font-bold">
                  Issued Department API Keys ({(apiKeys || []).length})
                </h3>
                <div className="space-y-2">
                  {(apiKeys || []).map((k) => (
                    <div
                      key={k.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-3.5 dark:border-white/10"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {k.name}
                          </span>
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300">
                            {k.keyPrefix}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                              k.status === "Active"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                                : "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300"
                            }`}
                          >
                            {k.status}
                          </span>
                        </div>
                        <p className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400">
                          {k.departmentName} · Scopes:{" "}
                          {(k.scopes || []).join(", ")} · Uses:{" "}
                          {k.usageCount || 0}
                        </p>
                      </div>
                      {isAdmin && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              toggleApiKeyStatusAction(
                                k.id,
                                k.status === "Active" ? "Revoked" : "Active",
                                user?.name || roleLabel,
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11.5px] font-semibold hover:bg-slate-50 dark:border-white/15 cursor-pointer"
                          >
                            {k.status === "Active" ? (
                              <>
                                <ShieldOff className="h-3.5 w-3.5 text-rose-500" />{" "}
                                Revoke
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />{" "}
                                Activate
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              deleteApiKeyAction(k.id, user?.name || roleLabel)
                            }
                            aria-label={`Delete ${k.name}`}
                            className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-white/15 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <h3 className="pt-2 text-[14px] font-bold">
                Connected Department API Bridges
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {ops.departments.map((d) => (
                  <div
                    key={d.id}
                    className="min-w-0 rounded-xl border border-slate-200/80 p-4 dark:border-white/10"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-bold">{d.name}</p>
                      <span className="font-mono text-[11px] font-bold text-emerald-600">
                        {d.latencyMs}ms
                      </span>
                    </div>
                    <p className="mt-1 truncate font-mono text-[11.5px] text-slate-400">
                      {d.endpoint}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[11.5px]">
                        <KeyRound className="h-3.5 w-3.5 text-amber-500" />{" "}
                        {d.apiKey || d.apiKeyPrefix
                          ? `${String(d.apiKey || d.apiKeyPrefix).slice(0, 14)}•••`
                          : "No key issued"}
                      </span>
                      <div className="flex gap-1.5">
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
                            onClick={() =>
                              rotateDepartmentKey(d.id, user?.name || roleLabel)
                            }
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

          {section === "Security" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[17px] font-bold">
                    Cryptographic KMS &amp; DPDP Rules
                  </h2>
                  <p className="text-[13px] text-slate-500">
                    AES-256-GCM Vault &amp; WebCrypto Hardware Verification
                  </p>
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
                  {
                    key: "aes256Encryption",
                    label: "Client-Side AES-256-GCM PII Encryption",
                  },
                  {
                    key: "dpdpMinimization",
                    label: "Strict DPDP Field Minimization Filter",
                  },
                  {
                    key: "immutableAuditChain",
                    label: "Immutable SHA-256 Audit Chaining",
                  },
                ].map((item) => {
                  const on = Boolean(ops.policies[item.key]);
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between py-3"
                    >
                      <span className="font-semibold">{item.label}</span>
                      <button
                        type="button"
                        role="switch"
                        disabled={!isAdmin}
                        aria-checked={on}
                        onClick={() =>
                          togglePolicy(
                            item.key,
                            item.label,
                            user?.name || roleLabel,
                          )
                        }
                        className={`relative inline-flex h-6 w-11 items-center rounded-full ${
                          !isAdmin
                            ? "cursor-not-allowed opacity-60"
                            : "cursor-pointer"
                        } ${on ? "bg-emerald-600" : "bg-slate-300"}`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${on ? "translate-x-6" : "translate-x-1"}`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {section === "Appearance" && (
            <div className="space-y-3">
              <h2 className="text-[17px] font-bold">
                Theme &amp; Accessibility Appearance
              </h2>
              <p className="text-[13.5px] text-slate-600 dark:text-slate-300">
                Use the Sun/Moon toggle or Accessibility icon inside the top
                Ministry bar to switch between Light Portal mode, Obsidian Dark
                mode, High Contrast, and Typography Sizing at any time.
              </p>
            </div>
          )}

          {section === "Backup & Data" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-[17px] font-bold">
                  System Backup &amp; Export Snapshot
                </h2>
                <p className="mt-1 text-[13.5px] text-slate-500 dark:text-slate-400">
                  Download a complete encrypted-schema operational snapshot of
                  Citizens, Applications, Schemes, and Audit Logs.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const redactedSnapshot = {
                      ...ops,
                      departments: (ops.departments || []).map((d) => ({
                        ...d,
                        apiKey: d.apiKey
                          ? `${String(d.apiKey).slice(0, 14)}•••REDACTED`
                          : "•••REDACTED",
                      })),
                    };
                    downloadFile(
                      "praaman_full_backup.json",
                      JSON.stringify(redactedSnapshot, null, 2),
                      "application/json",
                    );
                    notify(
                      "Full JSON backup exported (gateway secrets masked)",
                      "emerald",
                    );
                  }}
                  className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#0b2247] px-5 py-2.5 text-[13px] font-semibold text-white cursor-pointer"
                >
                  <Download className="h-4 w-4" /> Download Full System JSON
                  Backup
                </button>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 text-[14.5px] font-bold text-slate-900 dark:text-white">
                      <Database className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      PRAAMAN Firestore Database Collections
                    </p>
                    <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
                      Structured hierarchy: users/ (profile, applications,
                      documents, notifications, consents, accessHistory),
                      admins/, officers/, applications/, auditLogs/,
                      departments/
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => refreshDatabaseCounts?.()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Refresh Counts
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={databaseSyncing}
                        onClick={() =>
                          initializeDatabaseAction?.(user?.name || "Admin")
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
                      >
                        <Database className="h-3.5 w-3.5" />
                        {databaseSyncing
                          ? "Syncing Firestore…"
                          : "Initialize & Sync Database"}
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                  {[
                    {
                      key: "users",
                      label: "users/",
                      sub: "profile + 5 subcollections",
                    },
                    {
                      key: "admins",
                      label: "admins/",
                      sub: "profiles, perms & status",
                    },
                    {
                      key: "officers",
                      label: "officers/",
                      sub: "jurisdiction & assignments",
                    },
                    {
                      key: "applications",
                      label: "applications/",
                      sub: "refs, officer & reviews",
                    },
                    {
                      key: "auditLogs",
                      label: "auditLogs/",
                      sub: "immutable WORM trail",
                    },
                    {
                      key: "departments",
                      label: "departments/",
                      sub: "policies & bridges",
                    },
                    {
                      key: "middleware_api_keys",
                      label: "middleware_api_keys/",
                      sub: "SHA-256 key registry",
                    },
                    {
                      key: "middleware_transfers",
                      label: "middleware_transfers/",
                      sub: "DPDP exchanges",
                    },
                  ].map((col) => (
                    <div
                      key={col.key}
                      className="rounded-xl border border-slate-200/80 bg-white p-3 dark:border-white/10 dark:bg-[#0b101d]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[12px] font-bold text-slate-800 dark:text-slate-100">
                          {col.label}
                        </span>
                        <span className="rounded-md bg-blue-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                          {databaseCounts &&
                          databaseCounts[col.key] !== null &&
                          databaseCounts[col.key] !== undefined
                            ? databaseCounts[col.key]
                            : "—"}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {col.sub}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-orange-200/80 bg-orange-50/40 p-4 dark:border-orange-500/20 dark:bg-orange-950/10">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 text-[14.5px] font-bold text-slate-900 dark:text-white">
                      <Database className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                      Cloudflare D1 Isolated SQL Databases (3 Custom Databases)
                    </p>
                    <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
                      Physically separated SQLite/SQL databases:{" "}
                      <code className="font-mono">praaman-users-db</code>{" "}
                      (Citizens),{" "}
                      <code className="font-mono">praaman-officers-db</code>{" "}
                      (Officers), and{" "}
                      <code className="font-mono">praaman-admins-db</code>{" "}
                      (Admins &amp; Security).
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={sqlBusy}
                      onClick={handleCheckSqlHealth}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Check D1 Health
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={sqlBusy}
                        onClick={handleBootstrapSql}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-orange-500 disabled:opacity-60 cursor-pointer"
                      >
                        <Database className="h-3.5 w-3.5" /> Sync Admin SQL Row
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {[
                    {
                      binding: "USERS_DB",
                      name: "praaman-users-db",
                      tables:
                        "users_profiles, user_applications, user_documents, user_consents, user_access_history, user_notifications",
                      count: sqlStatus?.databases?.USERS_DB?.profilesCount,
                    },
                    {
                      binding: "OFFICERS_DB",
                      name: "praaman-officers-db",
                      tables:
                        "officers_accounts, officer_assignments, officer_review_logs, officer_onboarding_requests",
                      count: sqlStatus?.databases?.OFFICERS_DB?.officersCount,
                    },
                    {
                      binding: "ADMINS_DB",
                      name: "praaman-admins-db",
                      tables:
                        "admins_accounts, departments_registry, middleware_api_keys, middleware_transfers, admin_audit_logs",
                      count: sqlStatus?.databases?.ADMINS_DB?.adminsCount,
                    },
                  ].map((dbItem) => (
                    <div
                      key={dbItem.binding}
                      className="rounded-xl border border-slate-200/80 bg-white p-3 dark:border-white/10 dark:bg-[#0b101d]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[12px] font-bold text-slate-800 dark:text-slate-100">
                          {dbItem.binding}
                        </span>
                        <span className="rounded-md bg-orange-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                          {dbItem.count !== null && dbItem.count !== undefined
                            ? `${dbItem.count} rows`
                            : dbItem.name}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                        {dbItem.tables}
                      </p>
                    </div>
                  ))}
                </div>
                {sqlStatus?.message && (
                  <p className="mt-2.5 text-[12px] font-medium text-amber-800 dark:text-amber-300">
                    {sqlStatus.message}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
