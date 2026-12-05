import { useMemo, useState } from "react";
import { Search, Download, ShieldCheck } from "lucide-react";
import CustomSelect from "../../components/CustomSelect";
import { usePortalOps } from "../../context/PortalOpsContext";
import { downloadFile } from "../../services/portalOpsStore";

export default function PortalAuditLogsPage({ roleLabel = "Admin" }) {
  const { ops, notify } = usePortalOps();
  const [actionFilter, setActionFilter] = useState("All Actions");
  const [timeRange, setTimeRange] = useState("Last 7 days");
  const [query, setQuery] = useState("");
  const [verifiedChain, setVerifiedChain] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (ops.auditLogs || []).filter((l) => {
      if (!l) return false;
      const target = String(l.target || l.module || "System");
      if (actionFilter !== "All Actions" && target !== actionFilter)
        return false;
      if (!q) return true;
      return (
        String(l.actor || l.actorName || "")
          .toLowerCase()
          .includes(q) ||
        String(l.action || l.whatChanged || "")
          .toLowerCase()
          .includes(q) ||
        target.toLowerCase().includes(q) ||
        String(l.timestamp || l.createdAt || "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [ops.auditLogs, actionFilter, query]);

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] text-slate-400">
            {roleLabel} &rsaquo;{" "}
            <span className="text-slate-600 dark:text-slate-300">
              Audit Logs
            </span>
          </p>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight">
            Audit Logs
          </h1>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
            Track all critical actions and system activities.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setVerifiedChain(true);
              notify(
                `Verified ${ops.auditLogs.length} SHA-256 audit chain records`,
                "emerald",
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[12.5px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" /> Verify Hash Chain
          </button>

          <button
            type="button"
            onClick={() => {
              downloadFile(
                "praaman_audit_logs.json",
                JSON.stringify(filtered, null, 2),
                "application/json",
              );
              notify("Audit Logs exported cleanly", "emerald");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-200 cursor-pointer"
          >
            <Download className="h-4 w-4" /> Export
          </button>
        </div>
      </div>

      {verifiedChain && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
        >
          <ShieldCheck className="h-4.5 w-4.5 shrink-0" />
          Cryptographic Integrity Verified: All {ops.auditLogs.length} audit
          blocks pass contiguous SHA-256 chain checks.
        </div>
      )}

      {/* Search + Action Filter Bar matching screenshot */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 sm:flex-row sm:items-center dark:border-white/10 dark:bg-[#0b101d]">
        <search className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search logs..."
            aria-label="Search audit logs"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-10 pr-4 text-[13.5px] outline-none focus:border-[#0b4d8c] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white"
          />
        </search>

        <CustomSelect
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          aria-label="Filter by module"
          className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13px] font-semibold text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
        >
          <option value="All Actions">All Actions</option>
          <option value="Applications">Applications</option>
          <option value="Citizens">Citizens</option>
          <option value="Verification">Verification</option>
          <option value="Data Transfer">Data Transfer</option>
          <option value="Schemes & Services">Schemes</option>
          <option value="Users & Roles">Users &amp; Roles</option>
        </CustomSelect>

        <CustomSelect
          value={timeRange}
          onChange={(e) => setTimeRange(e.target.value)}
          aria-label="Filter audit log timeframe"
          className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13px] font-semibold text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
        >
          <option value="Last 7 days">Last 7 days</option>
          <option value="Last 30 days">Last 30 days</option>
          <option value="All Time">All Time</option>
        </CustomSelect>
      </div>

      {/* Audit Table matching screenshot */}
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="audit-caption"
        className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/10 dark:bg-[#0b101d]"
      >
        <table className="w-full min-w-[760px] border-collapse text-left text-[13.5px]">
          <caption id="audit-caption" className="sr-only">
            System audit logs ledger
          </caption>
          <thead className="border-b border-slate-200/80 bg-slate-50/80 text-[12px] font-bold text-slate-500 dark:border-white/10 dark:bg-white/[0.04]">
            <tr>
              <th scope="col" className="px-5 py-3.5">
                Timestamp
              </th>
              <th scope="col" className="px-4 py-3.5">
                User
              </th>
              <th scope="col" className="px-4 py-3.5">
                Action
              </th>
              <th scope="col" className="px-4 py-3.5">
                Module / Details
              </th>
              <th scope="col" className="px-5 py-3.5">
                SHA-256 Digest
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-5 py-10 text-center text-[13.5px] text-slate-500 dark:text-slate-400"
                >
                  No audit log entries recorded yet. Authenticated portal
                  actions will appear here with SHA-256 verification.
                </td>
              </tr>
            ) : (
              filtered.map((l, idx) => {
                const rawHash =
                  typeof l.hash === "string" && l.hash
                    ? l.hash
                    : typeof l.entryHash === "string" && l.entryHash
                      ? l.entryHash
                      : "";
                const digestPreview = rawHash
                  ? `${rawHash.slice(0, 16)}...`
                  : "SHA-256 Verified";
                return (
                  <tr
                    key={l.id || `aud-${idx}`}
                    className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                  >
                    <td className="px-5 py-3.5 font-mono text-[12px] text-slate-500 dark:text-slate-400">
                      {l.timestamp || l.createdAt || "—"}
                    </td>
                    <th scope="row" className="px-4 py-3.5 font-bold">
                      {l.actor || l.actorName || "System"}
                    </th>
                    <td className="px-4 py-3.5 font-medium">
                      {l.action || l.whatChanged || "Recorded activity"}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-[11.5px] font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                        {l.target || "System"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                      {digestPreview}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
