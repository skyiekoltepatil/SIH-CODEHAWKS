import { useContext, useMemo, useState } from "react";
import CustomSelect from "../../components/CustomSelect";
import {
  Search,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  User,
  FileText,
  ShieldCheck,
  Clock,
  Eye,
  SlidersHorizontal,
} from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { usePortalOps } from "../../context/PortalOpsContext";

const ADMIN_TABS = [
  "All",
  "Pending",
  "In Review",
  "Approved",
  "Rejected",
  "Escalated",
];
const OFFICER_TABS = [
  "All",
  "Pending",
  "Under Review",
  "Approved",
  "Rejected",
  "Escalated",
];

function normalizeStatusTab(status, isAdmin) {
  return !isAdmin && status === "In Review" ? "Under Review" : status;
}

export default function PortalApplicationsPage({ roleLabel = "Admin" }) {
  const { user } = useContext(AuthContext);
  const { ops, liveCitizens, updateApplicationStatus } = usePortalOps();

  const isAdmin = roleLabel === "Admin";
  const statusTabs = isAdmin ? ADMIN_TABS : OFFICER_TABS;

  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [selectedAppId, setSelectedAppId] = useState(null);
  const [detailTab, setDetailTab] = useState("applicant"); // 'applicant' | 'documents' | 'verification' | 'history'
  const [remarks, setRemarks] = useState("");

  const allApplications = useMemo(() => {
    const liveApps = (liveCitizens || []).flatMap((c) =>
      (c.applications || []).map((a) => ({
        id: a.appId || a.id,
        citizenUid: c.uid,
        citizenName: a.applicantName || c.name || "Registered Citizen",
        age: c.age || "—",
        aadhaarMask: c.aadhaarMask || "XXXX XXXX",
        mobile: c.mobile || a.applicantPhone || "—",
        district: c.district || "Registered Citizen",
        schemeId: a.schemeId || "SCH-LIVE",
        schemeName: a.schemeName || "Government Scheme",
        department: a.department || "PRAAMAN Portal",
        submittedAt:
          a.dateApplied ||
          (typeof a.timestamp === "string" ? a.timestamp.slice(0, 10) : "Live"),
        priority: "High SLA",
        status: a.status || "Pending",
        remarks: a.remarks || a.desc || "",
        docHash: c.hashDigest || "sha256-live-citizen-app",
        dpdpScope: ["personal", "identity", "address"],
        excludedFields: ["biometricRaw"],
        docs: (a.documents || []).map((d) => ({
          name: d.name || d.docName || "Uploaded Document",
          issuer: "Citizen Vault",
          verified: true,
        })),
        history: (a.steps || []).map((s) => ({
          at: s.at || a.dateApplied || "Live",
          event: `${s.label}${s.done ? " (Done)" : " (Pending)"}`,
        })),
        isLiveUserApp: true,
      })),
    );
    const liveIds = new Set(liveApps.map((a) => a.id));
    return [...liveApps, ...ops.applications.filter((a) => !liveIds.has(a.id))];
  }, [liveCitizens, ops.applications]);

  const countsByStatus = useMemo(() => {
    const map = {
      All: allApplications.length,
      Pending: 0,
      "In Review": 0,
      "Under Review": 0,
      Approved: 0,
      Rejected: 0,
      Escalated: 0,
    };
    allApplications.forEach((a) => {
      const key = normalizeStatusTab(a.status, isAdmin);
      map[key] = (map[key] || 0) + 1;
    });
    return map;
  }, [allApplications, isAdmin]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allApplications.filter((a) => {
      const normalized = normalizeStatusTab(a.status, isAdmin);
      if (statusFilter !== "All" && normalized !== statusFilter) return false;
      if (priorityFilter !== "All" && a.priority !== priorityFilter)
        return false;
      if (!q) return true;
      return (
        String(a.id || "")
          .toLowerCase()
          .includes(q) ||
        String(a.citizenName || "")
          .toLowerCase()
          .includes(q) ||
        String(a.schemeName || "")
          .toLowerCase()
          .includes(q) ||
        String(a.aadhaarMask || "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [allApplications, statusFilter, priorityFilter, query, isAdmin]);

  const selectedApp = useMemo(
    () =>
      selectedAppId
        ? allApplications.find((a) => a.id === selectedAppId) || null
        : null,
    [allApplications, selectedAppId],
  );

  if (selectedApp) {
    return (
      <div className="w-full space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedAppId(null)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" /> Applications
            </button>
            <div>
              <p className="text-[12px] text-slate-400">
                Applications &rsaquo; {selectedApp.id}
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[24px] font-bold tracking-tight">
                  Application Details
                </h1>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                    selectedApp.status === "Approved"
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                      : selectedApp.status === "Rejected"
                        ? "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                  }`}
                >
                  {selectedApp.status}
                </span>
              </div>
              <p className="font-mono text-[12px] text-slate-500 dark:text-slate-400">
                {selectedApp.id}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                updateApplicationStatus(
                  selectedApp.id,
                  "Rejected",
                  remarks || "Rejected during Application Review",
                  user?.name || roleLabel,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-[13px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 cursor-pointer"
            >
              <XCircle className="h-4 w-4" /> Reject
            </button>
            <button
              type="button"
              onClick={() =>
                updateApplicationStatus(
                  selectedApp.id,
                  "Approved",
                  remarks || "Verified & Approved",
                  user?.name || roleLabel,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2247] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#133266] dark:bg-blue-600 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" /> Approve
            </button>
          </div>
        </div>

        {/* Detail Inner Tabs matching screenshot */}
        <div
          className="flex gap-6 border-b border-slate-200 text-[13.5px] font-semibold dark:border-white/10"
          role="tablist"
        >
          {[
            { id: "applicant", label: "Applicant Details" },
            { id: "documents", label: "Documents" },
            { id: "verification", label: "Verification" },
            { id: "history", label: "History" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={detailTab === t.id}
              onClick={() => setDetailTab(t.id)}
              className={`border-b-2 pb-3 transition-colors cursor-pointer ${
                detailTab === t.id
                  ? "border-[#0b4d8c] text-[#0b4d8c] dark:border-blue-400 dark:text-blue-400"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {detailTab === "applicant" && (
          <div className="grid grid-cols-1 gap-6 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] md:grid-cols-2">
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300">
                <User className="h-7 w-7" />
              </span>
              <div className="space-y-1">
                <h2 className="text-[19px] font-bold">
                  {selectedApp.citizenName}
                </h2>
                <p className="text-[13px] text-slate-500 dark:text-slate-400">
                  Age: {selectedApp.age} years · {selectedApp.district}
                </p>
                <p className="font-mono text-[13px] text-slate-700 dark:text-slate-300">
                  Aadhaar: {selectedApp.aadhaarMask}
                </p>
                <p className="font-mono text-[13px] text-slate-700 dark:text-slate-300">
                  Mobile: {selectedApp.mobile}
                </p>
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0 dark:border-white/10">
              <div>
                <p className="text-[11.5px] font-semibold uppercase text-slate-400">
                  Applied Scheme
                </p>
                <p className="text-[15px] font-bold">
                  {selectedApp.schemeName}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] font-semibold uppercase text-slate-400">
                  Application Date
                </p>
                <p className="text-[13.5px] font-medium">
                  {selectedApp.submittedAt}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] font-semibold uppercase text-slate-400">
                  Current Status
                </p>
                <p className="text-[13.5px] font-bold text-slate-900 dark:text-white">
                  {selectedApp.status === "Pending"
                    ? "Pending Review"
                    : selectedApp.status}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] font-semibold uppercase text-slate-400">
                  Current Remarks
                </p>
                <input
                  value={remarks !== "" ? remarks : selectedApp.remarks || ""}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Add verification note..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
                />
              </div>
            </div>
          </div>
        )}

        {detailTab === "documents" && (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-white/10 dark:bg-[#0b101d]">
            <h2 className="mb-4 text-[16px] font-bold">
              Attached Supporting Documents
            </h2>
            <div className="divide-y divide-slate-200/70 dark:divide-white/10">
              {(selectedApp.docs || []).map((doc) => (
                <div
                  key={doc.name}
                  className="flex items-center justify-between py-3"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-blue-600" />
                    <div>
                      <p className="font-semibold">{doc.name}</p>
                      <p className="text-[12px] text-slate-500">
                        Issuer: {doc.issuer}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-0.5 text-[11.5px] font-bold ${
                      doc.verified
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                    }`}
                  >
                    {doc.verified ? "Verified" : "Pending Check"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {detailTab === "verification" && (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-white/10 dark:bg-[#0b101d] space-y-4">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold">
              <ShieldCheck className="h-5 w-5" /> UIDAI e-KYC &amp; SHA-256
              Digest Verified
            </div>
            <p className="break-all rounded-xl bg-slate-50 p-3 font-mono text-[12px] dark:bg-white/5">
              SHA-256 Digest: {selectedApp.docHash}
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[12px] font-bold text-slate-500">
                  DPDP Permitted Scope
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(selectedApp.dpdpScope || []).map((f) => (
                    <span
                      key={f}
                      className="rounded-lg bg-emerald-50 px-2.5 py-1 font-mono text-[11.5px] font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                    >
                      + {f}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[12px] font-bold text-slate-500">
                  Redacted Fields
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(selectedApp.excludedFields || []).map((f) => (
                    <span
                      key={f}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[11.5px] text-slate-500 line-through dark:bg-white/10"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {detailTab === "history" && (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-white/10 dark:bg-[#0b101d] space-y-3">
            <h2 className="text-[16px] font-bold">Application Timeline</h2>
            {(selectedApp.history || []).map((h) => (
              <div
                key={`${h.at}-${h.event}`}
                className="flex items-start gap-3 border-l-2 border-blue-600 pl-3.5 py-1"
              >
                <Clock className="mt-0.5 h-4 w-4 text-blue-600 shrink-0" />
                <div>
                  <p className="text-[13.5px] font-semibold">{h.event}</p>
                  <p className="font-mono text-[11.5px] text-slate-400">
                    {h.at}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      <div>
        <p className="text-[12px] text-slate-400">
          {roleLabel} &rsaquo;{" "}
          <span className="text-slate-600 dark:text-slate-300">
            Application Review
          </span>
        </p>
        <h1 className="mt-1 text-[28px] font-bold tracking-tight">
          Application Review
        </h1>
        <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
          Verify, review and process citizen welfare scheme applications.
        </p>
      </div>

      {/* Search Bar & Filter Chips */}
      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <search className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by Application ID, Name or Aadhaar..."
              aria-label="Search applications"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-[13.5px] outline-none focus:border-[#0b4d8c] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white"
            />
          </search>

          <div className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/15 dark:bg-white/5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
            <CustomSelect
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              aria-label="Filter applications by SLA priority"
              className="bg-transparent text-[13px] font-semibold text-slate-700 outline-none dark:text-slate-200 cursor-pointer"
            >
              <option value="All">Filters: All</option>
              <option value="High SLA">High SLA Priority</option>
              <option value="Standard">Standard SLA</option>
            </CustomSelect>
          </div>
        </div>

        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Application status filters"
        >
          {statusTabs.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab}
              onClick={() => setStatusFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
                statusFilter === tab
                  ? "bg-[#0b2247] text-white dark:bg-blue-600"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300"
              }`}
            >
              {tab} ({countsByStatus[tab] || 0})
            </button>
          ))}
        </div>
      </div>

      {/* Applications Table */}
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="app-review-caption"
        className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/10 dark:bg-[#0b101d]"
      >
        <table className="w-full min-w-[820px] border-collapse text-left text-[13.5px]">
          <caption id="app-review-caption" className="sr-only">
            Submitted citizen applications queue
          </caption>
          <thead className="border-b border-slate-200/80 bg-slate-50/80 text-[12px] font-bold text-slate-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400">
            <tr>
              <th scope="col" className="px-5 py-3.5">
                Application ID
              </th>
              <th scope="col" className="px-4 py-3.5">
                Citizen
              </th>
              <th scope="col" className="px-4 py-3.5">
                Scheme
              </th>
              <th scope="col" className="px-4 py-3.5">
                Submitted On
              </th>
              <th scope="col" className="px-4 py-3.5">
                Status
              </th>
              <th scope="col" className="px-5 py-3.5 text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
            {filtered.map((app) => (
              <tr
                key={app.id}
                className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
              >
                <th
                  scope="row"
                  className="px-5 py-4 font-mono text-[12.5px] font-bold text-[#0b4d8c] dark:text-blue-400"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAppId(app.id);
                      setDetailTab("applicant");
                      setRemarks("");
                    }}
                    className="hover:underline cursor-pointer"
                  >
                    {app.id}
                  </button>
                </th>
                <td className="px-4 py-4">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAppId(app.id);
                      setDetailTab("applicant");
                      setRemarks("");
                    }}
                    className="text-left font-bold text-slate-900 hover:text-blue-700 hover:underline dark:text-white dark:hover:text-blue-400 cursor-pointer"
                  >
                    {app.citizenName}
                  </button>
                  <p className="font-mono text-[11.5px] text-slate-400">
                    {app.aadhaarMask}
                  </p>
                </td>
                <td className="px-4 py-4 font-medium">{app.schemeName}</td>
                <td className="px-4 py-4 text-[12.5px] text-slate-500 dark:text-slate-400">
                  {app.submittedAt}
                </td>
                <td className="px-4 py-4">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                      app.status === "Approved"
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : app.status === "Rejected"
                          ? "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300"
                          : app.status === "In Review"
                            ? "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                    }`}
                  >
                    {app.status}
                  </span>
                </td>
                <td className="px-5 py-4 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateApplicationStatus(
                          app.id,
                          "Approved",
                          "Quick approved",
                          user?.name || roleLabel,
                        )
                      }
                      title="Quick Approve"
                      aria-label={`Approve ${app.id}`}
                      className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAppId(app.id);
                        setDetailTab("applicant");
                        setRemarks("");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b2247] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#133266] dark:bg-blue-600 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" /> Details
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
