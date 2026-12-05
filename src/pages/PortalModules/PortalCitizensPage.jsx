import { useContext, useMemo, useRef, useState } from "react";
import {
  Search,
  UserPlus,
  CheckCircle2,
  Clock,
  X,
  SlidersHorizontal,
  Eye,
  RefreshCw,
  ShieldCheck,
  FileText,
  Landmark,
  MapPin,
  Users,
  GraduationCap,
  History,
  ArrowLeftRight,
} from "lucide-react";
import CustomSelect from "../../components/CustomSelect";
import { AuthContext } from "../../context/AuthContext";
import { usePortalOps } from "../../context/PortalOpsContext";
import { openDocumentUrl } from "../../utils/fileUpload";

export default function PortalCitizensPage({
  roleLabel = "Admin",
  canAdd = true,
}) {
  const { user } = useContext(AuthContext);
  const {
    ops,
    liveCitizens,
    liveCitizensLoading,
    refreshLiveCitizens,
    addCitizenRecord,
    toggleCitizenStatus,
    logCustomAudit,
  } = usePortalOps();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [inspectCitizen, setInspectCitizen] = useState(null);
  const [inspectTab, setInspectTab] = useState("profile");
  const [form, setForm] = useState({
    name: "",
    aadhaarMask: "XXXX 5512",
    mobile: "+91 98xxxx1122",
    age: 68,
    district: "Pune, MH",
  });

  const modalRef = useRef(null);
  const pointerDownOutsideRef = useRef(false);

  const openModal = () => modalRef.current?.showModal();
  const closeModal = () => {
    if (modalRef.current) {
      modalRef.current.returnValue = "";
      modalRef.current.close();
    }
  };
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
  };

  const isAdmin = roleLabel === "Admin";
  const pageTitle = isAdmin ? "Citizens" : "Citizen Management";
  const pageSubtitle = isAdmin
    ? "View and manage every registered citizen profile, documents, applications, and consents."
    : "View, search, and verify all registered citizens, applications, and KYC documents.";

  const combinedCitizens = useMemo(() => {
    const liveIds = new Set((liveCitizens || []).map((c) => c.uid));
    const merged = [
      ...(liveCitizens || []).map((c) => ({ ...c, isLiveUser: true })),
      ...ops.citizens
        .filter((c) => !liveIds.has(c.id))
        .map((c) => ({ ...c, isLiveUser: false })),
    ];
    return merged;
  }, [liveCitizens, ops.citizens]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = combinedCitizens.filter((c) => {
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(c.name || "")
          .toLowerCase()
          .includes(q) ||
        String(c.email || "")
          .toLowerCase()
          .includes(q) ||
        String(c.aadhaarMask || "")
          .toLowerCase()
          .includes(q) ||
        String(c.mobile || "")
          .toLowerCase()
          .includes(q) ||
        String(c.district || "")
          .toLowerCase()
          .includes(q) ||
        String(c.id || "")
          .toLowerCase()
          .includes(q)
      );
    });
    if (isAdmin) {
      const priorityIds = ["CIT-4005", "CIT-4006", "CIT-4007", "CIT-4008"];
      return [...list].sort((a, b) => {
        if (a.isLiveUser && !b.isLiveUser) return -1;
        if (!a.isLiveUser && b.isLiveUser) return 1;
        const ia = priorityIds.indexOf(a.id);
        const ib = priorityIds.indexOf(b.id);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return 0;
      });
    }
    return list;
  }, [combinedCitizens, query, statusFilter, isAdmin]);

  const openInspector = (citizen) => {
    setInspectCitizen(citizen);
    setInspectTab("profile");
    logCustomAudit({
      actor: user?.name || roleLabel,
      action: `Inspected full citizen record for ${citizen.name} (${citizen.id})`,
      target: "Citizens",
      severity: "Info",
    });
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    addCitizenRecord(
      { ...form, age: Number(form.age) || 65 },
      user?.name || roleLabel,
    );
    setForm({
      name: "",
      aadhaarMask: "XXXX 5512",
      mobile: "+91 98xxxx1122",
      age: 68,
      district: "Pune, MH",
    });
    closeModal();
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] text-slate-400">
            {roleLabel} &rsaquo;{" "}
            <span className="text-slate-600 dark:text-slate-300">
              {pageTitle}
            </span>
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-[28px] font-bold tracking-tight">
              {pageTitle}
            </h1>
            <span className="rounded-full bg-blue-50 px-3 py-0.5 font-mono text-[12px] font-bold text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
              {combinedCitizens.length} Total Users Visible
            </span>
          </div>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
            {pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={refreshLiveCitizens}
            disabled={liveCitizensLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw
              className={`h-4 w-4 ${liveCitizensLoading ? "animate-spin" : ""}`}
            />
            Sync Live Citizens
          </button>

          {canAdd && (
            <button
              type="button"
              onClick={openModal}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0b2247] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#133266] dark:bg-blue-600 cursor-pointer"
            >
              <UserPlus className="h-4 w-4" /> + Add Citizen
            </button>
          )}
        </div>
      </div>

      {/* Search Bar & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center dark:border-white/10 dark:bg-[#0b101d]">
        <search className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Aadhaar, Name, Email, Mobile or User ID..."
            aria-label="Search registered citizens"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-[13.5px] outline-none focus:border-[#0b4d8c] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white"
          />
        </search>

        <div className="inline-flex items-center gap-2 shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-white/15 dark:bg-white/5">
          <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
          <CustomSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter citizens by verification status"
            className="bg-transparent text-[13px] font-semibold text-slate-700 outline-none dark:text-slate-200 cursor-pointer"
          >
            <option value="All">Filters: All</option>
            <option value="Verified">Verified</option>
            <option value="Pending">Pending</option>
          </CustomSelect>
        </div>
      </div>

      {/* Citizens Table */}
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="citizens-table-caption"
        className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/10 dark:bg-[#0b101d]"
      >
        <table className="w-full min-w-[820px] border-collapse text-left text-[13.5px]">
          <caption id="citizens-table-caption" className="sr-only">
            Registered citizens registry
          </caption>
          <thead className="border-b border-slate-200/80 bg-slate-50/80 text-[12px] font-bold text-slate-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400">
            <tr>
              <th scope="col" className="px-5 py-3.5">
                Citizen
              </th>
              <th scope="col" className="px-4 py-3.5">
                Aadhaar (Masked)
              </th>
              <th scope="col" className="px-4 py-3.5">
                Age / District
              </th>
              <th scope="col" className="px-4 py-3.5">
                Contact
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
            {filtered.map((c) => (
              <tr
                key={c.id}
                className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
              >
                <th scope="row" className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[12px] font-bold text-[#0b4d8c] dark:bg-blue-500/20 dark:text-blue-300">
                      {String(c.name || "C")
                        .split(" ")
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {c.name}
                        </p>
                        {c.isLiveUser && (
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                            LIVE
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-[11px] text-slate-400">
                        {c.lifeCert}
                      </p>
                    </div>
                  </div>
                </th>
                <td className="px-4 py-4 font-mono text-[13px] font-medium text-slate-700 dark:text-slate-300">
                  {c.aadhaarMask}
                </td>
                <td className="px-4 py-4 text-slate-600 dark:text-slate-300">
                  {c.age} yrs · {c.district}
                </td>
                <td className="px-4 py-4 font-mono text-[12px] text-slate-600 dark:text-slate-300">
                  <p>{c.mobile}</p>
                  {c.email && (
                    <p className="text-[11px] text-slate-400">{c.email}</p>
                  )}
                </td>
                <td className="px-4 py-4">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                      c.status === "Verified"
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                    }`}
                  >
                    {c.status === "Verified" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {c.status}
                  </span>
                </td>
                <td className="px-5 py-4 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openInspector(c)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-[12px] font-semibold text-blue-700 hover:bg-blue-100 dark:bg-blue-500/20 dark:text-blue-300 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" /> View Full Data
                    </button>
                    {!c.isLiveUser && (
                      <button
                        type="button"
                        onClick={() =>
                          toggleCitizenStatus(c.id, user?.name || roleLabel)
                        }
                        className="rounded-xl border border-slate-200 px-3 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer"
                      >
                        {c.status === "Verified"
                          ? "Set Pending"
                          : "Verify e-KYC"}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Full Citizen 360° Data Inspector Modal (Visible to Admins & Officers) */}
      {inspectCitizen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Citizen Full Data Inspector"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setInspectCitizen(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-[#0d1424]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 px-6 py-4 dark:border-white/10">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[19px] font-bold text-slate-900 dark:text-white">
                    {inspectCitizen.name}
                  </h2>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                    {inspectCitizen.status}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300">
                    UID: {inspectCitizen.id}
                  </span>
                </div>
                <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                  Full Citizen Registry Record · Decrypted for Authorized{" "}
                  {roleLabel} Inspection
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectCitizen(null)}
                aria-label="Close inspector"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Inspector Tabs */}
            <div className="flex gap-4 overflow-x-auto border-b border-slate-200/80 px-6 pt-3 text-[13px] font-semibold dark:border-white/10">
              {[
                { id: "profile", label: "Complete Profile" },
                {
                  id: "apps",
                  label: `Applications (${(inspectCitizen.applications || []).length})`,
                },
                {
                  id: "docs",
                  label: `Documents (${(inspectCitizen.documents || []).length})`,
                },
                {
                  id: "transfers",
                  label: `Consents & Transfers (${(inspectCitizen.consents || []).length + (inspectCitizen.transfers || []).length})`,
                },
                {
                  id: "audit",
                  label: `Audit Trail (${(inspectCitizen.auditEvents || []).length})`,
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setInspectTab(t.id)}
                  className={`whitespace-nowrap border-b-2 pb-2.5 transition-colors cursor-pointer ${
                    inspectTab === t.id
                      ? "border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-400"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-[13px]">
              {inspectTab === "profile" &&
                (() => {
                  const cp = inspectCitizen.citizenProfile || {};
                  const basic =
                    cp.basic || inspectCitizen.userDoc?.personalDetails || {};
                  const identity =
                    cp.identity ||
                    inspectCitizen.userDoc?.identityDetails ||
                    {};
                  const addr =
                    cp.address?.current ||
                    cp.address ||
                    inspectCitizen.userDoc?.contactDetails ||
                    {};
                  const bank =
                    cp.bank || inspectCitizen.userDoc?.bankDetails || {};
                  const family =
                    cp.family || inspectCitizen.userDoc?.familyDetails || {};
                  const edu =
                    cp.education ||
                    inspectCitizen.userDoc?.educationDetails ||
                    {};
                  const emp = cp.employment || {};

                  return (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="rounded-xl border border-slate-200/80 p-4 dark:border-white/10">
                        <p className="mb-2 flex items-center gap-1.5 text-[12px] font-bold uppercase text-slate-400">
                          <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />{" "}
                          Personal &amp; Identity
                        </p>
                        <dl className="space-y-1.5">
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Full Name</dt>
                            <dd className="font-semibold">
                              {basic.fullName || inspectCitizen.name}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">DOB / Gender</dt>
                            <dd className="font-semibold">
                              {basic.dob || "—"} · {basic.gender || "—"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Email</dt>
                            <dd className="font-mono">
                              {basic.email || inspectCitizen.email}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Mobile</dt>
                            <dd className="font-mono">
                              {basic.mobile || inspectCitizen.mobile}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Aadhaar / ID</dt>
                            <dd className="font-mono">
                              {identity.docNumber || inspectCitizen.aadhaarMask}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Auth Provider</dt>
                            <dd className="font-semibold">
                              {inspectCitizen.authMethod || "Registry"}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="rounded-xl border border-slate-200/80 p-4 dark:border-white/10">
                        <p className="mb-2 flex items-center gap-1.5 text-[12px] font-bold uppercase text-slate-400">
                          <MapPin className="h-3.5 w-3.5 text-emerald-600" />{" "}
                          Address &amp; Bank
                        </p>
                        <dl className="space-y-1.5">
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Address</dt>
                            <dd className="text-right font-semibold">
                              {[addr.line1, addr.village]
                                .filter(Boolean)
                                .join(", ") || "—"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">District / State</dt>
                            <dd className="font-semibold">
                              {[addr.district, addr.state, addr.pincode]
                                .filter(Boolean)
                                .join(", ") || inspectCitizen.district}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Bank</dt>
                            <dd className="font-semibold">
                              {bank.bankName || "—"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Account / IFSC</dt>
                            <dd className="font-mono">
                              {bank.accountNumber || "—"} · {bank.ifsc || "—"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Bank Verified</dt>
                            <dd className="font-semibold">
                              {bank.verified ? "Yes" : "Pending"}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="rounded-xl border border-slate-200/80 p-4 dark:border-white/10">
                        <p className="mb-2 flex items-center gap-1.5 text-[12px] font-bold uppercase text-slate-400">
                          <Users className="h-3.5 w-3.5 text-indigo-600" />{" "}
                          Family Background
                        </p>
                        <dl className="space-y-1.5">
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Father</dt>
                            <dd className="font-semibold">
                              {family.father?.name || family.fatherName || "—"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Mother</dt>
                            <dd className="font-semibold">
                              {family.mother?.name || family.motherName || "—"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Annual Income</dt>
                            <dd className="font-semibold">
                              {family.annualIncome || "—"}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="rounded-xl border border-slate-200/80 p-4 dark:border-white/10">
                        <p className="mb-2 flex items-center gap-1.5 text-[12px] font-bold uppercase text-slate-400">
                          <GraduationCap className="h-3.5 w-3.5 text-amber-600" />{" "}
                          Education &amp; Employment
                        </p>
                        <dl className="space-y-1.5">
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Education</dt>
                            <dd className="font-semibold">
                              {edu.level || edu.entries?.[0]?.level || "—"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Institution</dt>
                            <dd className="font-semibold">
                              {edu.institution ||
                                edu.entries?.[0]?.institution ||
                                "—"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Employment</dt>
                            <dd className="font-semibold">
                              {emp.status || "—"} ·{" "}
                              {emp.jobRole || edu.occupation || "—"}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  );
                })()}

              {inspectTab === "apps" && (
                <div className="space-y-2.5">
                  {(inspectCitizen.applications || []).length === 0 ? (
                    <p className="text-slate-500">
                      No scheme applications submitted by this citizen yet.
                    </p>
                  ) : (
                    inspectCitizen.applications.map((a) => (
                      <div
                        key={a.id || a.appId}
                        className="flex items-center justify-between rounded-xl border border-slate-200/80 p-3.5 dark:border-white/10"
                      >
                        <div>
                          <p className="font-bold">
                            {a.schemeName}{" "}
                            <span className="font-mono text-[11px] text-slate-400">
                              ({a.appId || a.id})
                            </span>
                          </p>
                          <p className="text-[12px] text-slate-500">
                            {a.department || "Government Scheme"} ·{" "}
                            {a.desc || a.status}
                          </p>
                        </div>
                        <span className="rounded-full bg-blue-50 px-3 py-0.5 text-[11.5px] font-bold text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
                          {a.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {inspectTab === "docs" && (
                <div className="space-y-2.5">
                  {(inspectCitizen.documents || []).length === 0 ? (
                    <p className="text-slate-500">
                      No documents uploaded to vault yet.
                    </p>
                  ) : (
                    inspectCitizen.documents.map((d) => (
                      <div
                        key={d.id || d.name}
                        className="flex items-center justify-between rounded-xl border border-slate-200/80 p-3.5 dark:border-white/10"
                      >
                        <div className="flex items-center gap-3">
                          <FileText className="h-4.5 w-4.5 text-blue-600" />
                          <div>
                            <p className="font-semibold">{d.name}</p>
                            <p className="text-[11.5px] text-slate-400">
                              {d.uploadedAt || d.createdAt || "Vault Document"}
                            </p>
                          </div>
                        </div>
                        {d.url && (
                          <button
                            type="button"
                            onClick={() => openDocumentUrl(d.url, d.name)}
                            className="rounded-lg border border-slate-200 px-3 py-1 text-[12px] font-semibold hover:bg-slate-50 dark:border-white/15 cursor-pointer"
                          >
                            Open
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {inspectTab === "transfers" && (
                <div className="space-y-3">
                  <h3 className="flex items-center gap-1.5 text-[12px] font-bold uppercase text-slate-400">
                    <Landmark className="h-3.5 w-3.5" /> Consents (
                    {(inspectCitizen.consents || []).length})
                  </h3>
                  {(inspectCitizen.consents || []).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200/80 p-3 dark:border-white/10"
                    >
                      <div>
                        <p className="font-bold">{c.departmentName}</p>
                        <p className="text-[12px] text-slate-500">
                          {(c.fieldsShared || []).join(", ")} · {c.purpose}
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        {c.status}
                      </span>
                    </div>
                  ))}
                  <h3 className="flex items-center gap-1.5 pt-2 text-[12px] font-bold uppercase text-slate-400">
                    <ArrowLeftRight className="h-3.5 w-3.5" /> Transfers (
                    {(inspectCitizen.transfers || []).length})
                  </h3>
                  {(inspectCitizen.transfers || []).map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200/80 p-3 dark:border-white/10"
                    >
                      <div>
                        <p className="font-bold">{t.departmentName}</p>
                        <p className="text-[12px] text-slate-500">
                          Fields: {(t.fields || []).join(", ")}
                        </p>
                      </div>
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                        {t.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {inspectTab === "audit" && (
                <div className="space-y-2">
                  {(inspectCitizen.auditEvents || []).length === 0 ? (
                    <p className="text-slate-500">
                      No audit events logged yet.
                    </p>
                  ) : (
                    inspectCitizen.auditEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 p-3 dark:border-white/10"
                      >
                        <History className="mt-0.5 h-4 w-4 text-blue-600 shrink-0" />
                        <div>
                          <p className="font-semibold">{ev.title || ev.type}</p>
                          <p className="text-[12px] text-slate-500">
                            {ev.body || ev.requested}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Citizen Dialog */}
      <dialog
        ref={modalRef}
        closedby="any"
        aria-labelledby="add-cit-title"
        onCancel={(e) => {
          e.preventDefault();
          closeModal();
        }}
        onPointerDown={(e) => {
          if (modalRef.current)
            pointerDownOutsideRef.current = isOutside(e, modalRef.current);
        }}
        onPointerUp={(e) => {
          if (
            pointerDownOutsideRef.current &&
            modalRef.current &&
            isOutside(e, modalRef.current)
          ) {
            closeModal();
          }
          pointerDownOutsideRef.current = false;
        }}
        className="m-auto w-[min(500px,calc(100vw-2rem))] rounded-2xl border border-slate-200/90 bg-white p-6 text-slate-900 shadow-2xl dark:border-white/15 dark:bg-[#0d1424] dark:text-white"
      >
        <div className="flex items-start justify-between border-b border-slate-200/80 pb-3 dark:border-white/10">
          <h1 id="add-cit-title" className="text-[19px] font-bold">
            Register Citizen Identity
          </h1>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="cit-name"
              className="mb-1 block text-[12.5px] font-semibold"
            >
              Full Name
            </label>
            <input
              id="cit-name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Sunita Deshpande"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] outline-none dark:border-white/15 dark:bg-white/5"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cit-aadhaar"
                className="mb-1 block text-[12.5px] font-semibold"
              >
                Masked Aadhaar
              </label>
              <input
                id="cit-aadhaar"
                required
                value={form.aadhaarMask}
                onChange={(e) =>
                  setForm((f) => ({ ...f, aadhaarMask: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
              />
            </div>
            <div>
              <label
                htmlFor="cit-age"
                className="mb-1 block text-[12.5px] font-semibold"
              >
                Age
              </label>
              <input
                id="cit-age"
                type="number"
                min={18}
                max={110}
                value={form.age}
                onChange={(e) =>
                  setForm((f) => ({ ...f, age: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cit-mob"
                className="mb-1 block text-[12.5px] font-semibold"
              >
                Mobile
              </label>
              <input
                id="cit-mob"
                value={form.mobile}
                onChange={(e) =>
                  setForm((f) => ({ ...f, mobile: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
              />
            </div>
            <div>
              <label
                htmlFor="cit-dist"
                className="mb-1 block text-[12.5px] font-semibold"
              >
                District
              </label>
              <input
                id="cit-dist"
                value={form.district}
                onChange={(e) =>
                  setForm((f) => ({ ...f, district: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-xl border border-slate-200 px-4 py-2 text-[13px] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0b2247] px-5 py-2 text-[13px] font-semibold text-white cursor-pointer"
            >
              Register Citizen
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
