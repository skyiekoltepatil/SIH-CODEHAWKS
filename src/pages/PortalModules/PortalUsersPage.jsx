import { useContext, useMemo, useRef, useState } from "react";
import CustomSelect from "../../components/CustomSelect";
import {
  Users,
  UserCheck,
  Clock,
  Shield,
  Crown,
  ShieldCheck,
  FileEdit,
  Award,
  Eye,
  Plus,
  Search,
  Pencil,
  Ban,
  CheckCircle2,
  ArrowLeft,
  FileText,
  X,
  LayoutDashboard,
  Inbox,
  FolderCheck,
  IndianRupee,
  MessageSquareWarning,
  BarChart3,
  UserCog,
  Lock,
  Mail,
  Phone,
  Calendar,
  Building2,
} from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { usePortalOps } from "../../context/PortalOpsContext";
import defaultUserAvatar from "../../assets/user.jpg";

const PERMISSION_MODULES = [
  { key: "dashboard", label: "Officer Dashboard", icon: LayoutDashboard },
  { key: "applications", label: "Application Inbox", icon: Inbox },
  { key: "verification", label: "Verification", icon: ShieldCheck },
  { key: "citizens", label: "Citizen Records", icon: Users },
  { key: "schemes", label: "Scheme Disbursal", icon: IndianRupee },
  { key: "grievances", label: "Grievances", icon: MessageSquareWarning },
  { key: "reports", label: "Reports & Analytics", icon: BarChart3 },
  { key: "users", label: "User & Role Management", icon: UserCog },
];

const PERM_COLS = [
  { key: "view", label: "View" },
  { key: "create", label: "Create" },
  { key: "edit", label: "Edit" },
  { key: "approve", label: "Approve" },
  { key: "delete", label: "Delete" },
];

const ROLE_ICON_MAP = {
  Admin: {
    Icon: Crown,
    box: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
  },
  "Department Officer": {
    Icon: Shield,
    box: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  },
  "Verifying Officer": {
    Icon: UserCheck,
    box: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300",
  },
  "Data Operator": {
    Icon: FileEdit,
    box: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  Reviewer: {
    Icon: Award,
    box: "bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300",
  },
  "Read Only": {
    Icon: Eye,
    box: "bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300",
  },
};

const ROLE_CHIP_CLASS = {
  Admin:
    "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  "Department Officer":
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30",
  "Verifying Officer":
    "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
  "Data Operator":
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  Reviewer:
    "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30",
  "Read Only":
    "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30",
};

const AVATAR_TONES = [
  "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",
  "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300",
  "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  "bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300",
];

function initialsOf(name) {
  return (name || "U")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function StatusBadge({ status }) {
  const isGreen = status === "Active" || status === "Approved";
  const isRed = status === "Suspended" || status === "Rejected";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
        isGreen
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
          : isRed
            ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
            : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isGreen ? "bg-emerald-500" : isRed ? "bg-rose-500" : "bg-slate-400"
        }`}
      />
      {status}
    </span>
  );
}

function AddEditUserPanel({
  editingId,
  initialData,
  roles,
  onCancel,
  onSubmit,
}) {
  const [form, setForm] = useState(initialData);

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    onSubmit(form);
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]"
    >
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <div className="space-y-4">
          <h2 className="border-b border-slate-100 pb-2.5 text-[16px] font-bold dark:border-white/10">
            Basic Information
          </h2>
          <div>
            <label
              htmlFor="au-name"
              className="mb-1.5 block text-[12.5px] font-semibold"
            >
              Full Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="au-name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Anil Sharma"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[13.5px] outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5"
            />
          </div>
          <div>
            <label
              htmlFor="au-email"
              className="mb-1.5 block text-[12.5px] font-semibold"
            >
              Email Address <span className="text-rose-500">*</span>
            </label>
            <input
              id="au-email"
              type="email"
              required
              value={form.email}
              onChange={(e) =>
                setForm((f) => ({ ...f, email: e.target.value }))
              }
              placeholder="anil.sharma@gov.in"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[13.5px] outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5"
            />
          </div>
          <div>
            <label
              htmlFor="au-mob"
              className="mb-1.5 block text-[12.5px] font-semibold"
            >
              Mobile Number <span className="text-rose-500">*</span>
            </label>
            <input
              id="au-mob"
              required
              value={form.mobile}
              onChange={(e) =>
                setForm((f) => ({ ...f, mobile: e.target.value }))
              }
              placeholder="+91 98765 43210"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-[13px] outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5"
            />
          </div>
          <div>
            <label
              htmlFor="au-oid"
              className="mb-1.5 block text-[12.5px] font-semibold"
            >
              Officer ID / Employee ID <span className="text-rose-500">*</span>
            </label>
            <input
              id="au-oid"
              required
              value={form.officerId}
              onChange={(e) =>
                setForm((f) => ({ ...f, officerId: e.target.value }))
              }
              placeholder="OFF-28506"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-[13px] outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5"
            />
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="border-b border-slate-100 pb-2.5 text-[16px] font-bold dark:border-white/10">
            Role &amp; Access
          </h2>
          <div>
            <label
              htmlFor="au-role"
              className="mb-1.5 block text-[12.5px] font-semibold"
            >
              Role <span className="text-rose-500">*</span>
            </label>
            <CustomSelect
              id="au-role"
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[13.5px] outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5 cursor-pointer"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.name}>
                  {r.name}
                </option>
              ))}
            </CustomSelect>
          </div>
          <div>
            <label
              htmlFor="au-dept"
              className="mb-1.5 block text-[12.5px] font-semibold"
            >
              Department <span className="text-rose-500">*</span>
            </label>
            <CustomSelect
              id="au-dept"
              value={form.department}
              onChange={(e) =>
                setForm((f) => ({ ...f, department: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[13.5px] outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5 cursor-pointer"
            >
              <option value="Health & Family Welfare">
                Health &amp; Family Welfare
              </option>
              <option value="Social Welfare">Social Welfare</option>
              <option value="Revenue">Revenue</option>
              <option value="Women & Child">Women &amp; Child</option>
              <option value="Rural Development">Rural Development</option>
              <option value="Verification">Verification</option>
              <option value="IT Cell">IT Cell</option>
              <option value="System">System</option>
            </CustomSelect>
          </div>
          <div>
            <label
              htmlFor="au-jur"
              className="mb-1.5 block text-[12.5px] font-semibold"
            >
              Jurisdiction
            </label>
            <CustomSelect
              id="au-jur"
              value={form.jurisdiction}
              onChange={(e) =>
                setForm((f) => ({ ...f, jurisdiction: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[13.5px] outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5 cursor-pointer"
            >
              <option value="Pune District">Pune District</option>
              <option value="Nagpur District">Nagpur District</option>
              <option value="Nashik District">Nashik District</option>
              <option value="Mumbai City">Mumbai City</option>
              <option value="Maharashtra State">Maharashtra State</option>
            </CustomSelect>
          </div>

          <label className="flex items-center gap-2.5 pt-2 text-[13px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.notifyUser}
              onChange={(e) =>
                setForm((f) => ({ ...f, notifyUser: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 accent-blue-600"
            />
            Send account activation notification
          </label>
        </div>
      </div>

      <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-5 dark:border-white/10">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-slate-200 bg-white px-5 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="rounded-xl bg-[#1d4ed8] px-6 py-2 text-[13px] font-semibold text-white hover:bg-blue-700 cursor-pointer"
        >
          {editingId ? "Save Changes" : "Create User"}
        </button>
      </div>
    </form>
  );
}

function PermissionsMatrixPanel({
  roleName,
  roles,
  rolePermissions,
  canManageRoles,
  onSelectRole,
  onTogglePerm,
  onSave,
}) {
  const matrix = rolePermissions[roleName] || {};

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
        <div className="flex items-center gap-3">
          <span className="text-[13px] font-semibold text-slate-500">
            {canManageRoles
              ? "Editing Permissions For:"
              : "Viewing Permissions For:"}
          </span>
          <CustomSelect
            value={roleName}
            onChange={(e) => onSelectRole(e.target.value)}
            aria-label="Select role to view permissions"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] font-bold text-slate-900 outline-none dark:border-white/15 dark:bg-white/5 dark:text-white cursor-pointer"
          >
            {roles.map((r) => (
              <option key={r.id} value={r.name}>
                {r.name}
              </option>
            ))}
          </CustomSelect>
        </div>

        {canManageRoles ? (
          <button
            type="button"
            onClick={onSave}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1d4ed8] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" /> Save Access Matrix
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-[12px] font-semibold text-slate-500 dark:bg-white/5 dark:text-slate-400">
            <Lock className="h-3.5 w-3.5" /> Read-Only Matrix (Admin Managed)
          </span>
        )}
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-labelledby="perm-matrix-caption"
        className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/10 dark:bg-[#0b101d]"
      >
        <table className="w-full min-w-[680px] border-collapse text-left text-[13.5px]">
          <caption id="perm-matrix-caption" className="sr-only">
            Module-wise role permissions matrix
          </caption>
          <thead className="border-b border-slate-200/80 bg-slate-50/80 text-[12px] font-bold text-slate-500 dark:border-white/10 dark:bg-white/[0.04]">
            <tr>
              <th scope="col" className="px-5 py-3.5">
                Module / Feature
              </th>
              {PERM_COLS.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className="px-4 py-3.5 text-center"
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
            {PERMISSION_MODULES.map((mod) => {
              const ModIcon = mod.icon;
              const modPerms = matrix[mod.key] || {};
              return (
                <tr
                  key={mod.key}
                  className="hover:bg-slate-50/60 dark:hover:bg-white/[0.03]"
                >
                  <th scope="row" className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5 font-semibold text-slate-800 dark:text-slate-100">
                      <ModIcon className="h-4 w-4 text-slate-400" />
                      {mod.label}
                    </div>
                  </th>
                  {PERM_COLS.map((col) => (
                    <td key={col.key} className="px-4 py-3.5 text-center">
                      <input
                        type="checkbox"
                        disabled={!canManageRoles}
                        checked={Boolean(modPerms[col.key])}
                        onChange={() =>
                          onTogglePerm(roleName, mod.key, col.key)
                        }
                        aria-label={`${mod.label} ${col.label} permission`}
                        className={`h-4.5 w-4.5 rounded border-slate-300 accent-[#1d4ed8] ${
                          canManageRoles
                            ? "cursor-pointer"
                            : "cursor-not-allowed opacity-70"
                        }`}
                      />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function VerificationReviewPanel({
  req,
  roles,
  canManageRoles,
  isUserRecord,
  onBack,
  onDecision,
}) {
  const [innerTab, setInnerTab] = useState("documents"); // 'documents' | 'details' | 'remarks'
  const [previewDoc, setPreviewDoc] = useState(null);
  const [decisionNote, setDecisionNote] = useState(req.remarks || "");
  const [grantedRole, setGrantedRole] = useState(req.roleRequested);

  const docs = req.docs || [
    {
      name: "Government ID (Aadhaar)",
      issuer: "UIDAI Offline e-KYC",
      verified: true,
    },
    {
      name: "Employee ID / Posting Order",
      issuer: `${req.department} Directorate`,
      verified: true,
    },
    {
      name: "Department Authorization Letter",
      issuer: "Government of Maharashtra HR",
      verified: true,
    },
    {
      name: "Profile Photo",
      issuer: "NIC Parichay Biometric Capture",
      verified: true,
    },
  ];

  const statusTone =
    req.status === "Approved" || req.status === "Active"
      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
      : req.status === "Rejected" || req.status === "Suspended"
        ? "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300"
        : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300";

  const canModifyDecision = canManageRoles;

  return (
    <div className="space-y-6">
      {/* Two-Column Split matching Verify Officer Details Screen */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Profile Card */}
        <div className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-5">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-5 dark:border-white/10">
            <img
              src={defaultUserAvatar}
              alt={req.name}
              className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-slate-200 dark:ring-white/15"
            />
            <div className="min-w-0">
              <h2 className="truncate text-[20px] font-bold text-slate-900 dark:text-white">
                {req.name}
              </h2>
              <span
                className={`mt-1 inline-block rounded-full px-3 py-0.5 text-[11.5px] font-bold ${statusTone}`}
              >
                {req.status}
              </span>
              <p className="mt-1 font-mono text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                {req.officerId || req.id}
              </p>
            </div>
          </div>

          <dl className="mt-5 space-y-4 text-[13.5px]">
            <div className="flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <Building2 className="h-4 w-4 shrink-0 text-slate-400" />
                Department
              </dt>
              <dd className="text-right font-semibold text-slate-900 dark:text-white">
                {req.department}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <Users className="h-4 w-4 shrink-0 text-slate-400" />
                Role
              </dt>
              <dd className="text-right font-semibold text-slate-900 dark:text-white">
                {canManageRoles ? (
                  <CustomSelect
                    value={grantedRole}
                    onChange={(e) => setGrantedRole(e.target.value)}
                    aria-label="Assign role to officer"
                    className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[12.5px] font-bold text-blue-800 outline-none dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-200 cursor-pointer"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.name}>
                        {r.name}
                      </option>
                    ))}
                  </CustomSelect>
                ) : (
                  req.roleRequested
                )}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                Email
              </dt>
              <dd className="truncate font-mono text-[12.5px] font-medium text-slate-800 dark:text-slate-200">
                {req.email}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <Phone className="h-4 w-4 shrink-0 text-slate-400" />
                Mobile
              </dt>
              <dd className="font-mono text-[12.5px] font-medium text-slate-800 dark:text-slate-200">
                {req.mobile || "+91 98765 43210"}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                Applied On
              </dt>
              <dd className="text-right font-medium text-slate-800 dark:text-slate-200">
                {req.submittedAt || "27 Nov 2026, 10:24 AM"}
              </dd>
            </div>
          </dl>
        </div>

        {/* Right Tabbed Card (`Documents | Details | Remarks`) */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-7">
          <div
            className="flex gap-8 border-b border-slate-200 text-[14px] font-semibold dark:border-white/10"
            role="tablist"
          >
            {[
              { id: "documents", label: "Documents" },
              { id: "details", label: "Details" },
              { id: "remarks", label: "Remarks" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={innerTab === t.id}
                onClick={() => setInnerTab(t.id)}
                className={`border-b-2 pb-3 transition-colors cursor-pointer ${
                  innerTab === t.id
                    ? "border-[#1d4ed8] text-[#1d4ed8] dark:border-blue-400 dark:text-blue-400"
                    : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Documents Tab */}
          {innerTab === "documents" && (
            <div className="mt-5 space-y-3">
              {docs.map((d) => (
                <div
                  key={d.name}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/40 px-4 py-3.5 transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.02]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 dark:border-white/15 dark:bg-white/5 dark:text-slate-300">
                      <FileText className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-slate-900 dark:text-white">
                        {d.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {d.issuer}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`rounded-full px-3 py-0.5 text-[11.5px] font-bold ${
                        d.verified
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                      }`}
                    >
                      {d.verified ? "Verified" : "Pending"}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc(previewDoc === d.name ? null : d.name)
                      }
                      aria-label={`Inspect ${d.name}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/60 hover:text-blue-700 dark:text-slate-400 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}

              {previewDoc && (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-[12.5px] font-medium text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200">
                  <strong>Cryptographic Verification Proof:</strong> &ldquo;
                  {previewDoc}&rdquo; signature and DigiLocker / NIC Vault hash
                  verified with 0.00% drift.
                </div>
              )}
            </div>
          )}

          {/* Details Tab */}
          {innerTab === "details" && (
            <div className="mt-5 space-y-5">
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:grid-cols-2 dark:border-white/10 dark:bg-white/[0.03]">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Record / App ID
                  </p>
                  <p className="mt-0.5 font-mono text-[13.5px] font-bold">
                    {req.id}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Jurisdiction
                  </p>
                  <p className="mt-0.5 text-[13.5px] font-semibold">
                    {req.jurisdiction || "Pune District"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    MFA Credential
                  </p>
                  <p className="mt-0.5 font-mono text-[12.5px] font-semibold">
                    {req.mfa || "NIC Parichay + DSC"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Assigned / Requested Role
                  </p>
                  <p className="mt-0.5 text-[13.5px] font-bold text-blue-700 dark:text-blue-400">
                    {grantedRole}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-2 text-[12.5px] font-bold text-slate-500">
                  Permitted Module Access Scope
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    req.accessScope || [
                      "Officer Dashboard",
                      "Application Inbox",
                      "Verification Hub",
                    ]
                  ).map((sc) => (
                    <span
                      key={sc}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[12px] font-semibold text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300"
                    >
                      {sc}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Remarks Tab */}
          {innerTab === "remarks" && (
            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="verif-remarks-box"
                  className="mb-1.5 block text-[12.5px] font-semibold text-slate-600 dark:text-slate-300"
                >
                  Officer Review &amp; Decision Remarks
                </label>
                <textarea
                  id="verif-remarks-box"
                  rows={3}
                  disabled={!canManageRoles}
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder={
                    canManageRoles
                      ? "Enter remarks regarding identity documents, jurisdiction, or authorization letter..."
                      : "Read-only remarks log"
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-[13px] outline-none focus:border-blue-600 focus:bg-white disabled:cursor-not-allowed disabled:opacity-65 dark:border-white/15 dark:bg-white/5"
                />
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-white/10">
                <p className="text-[12px] font-bold uppercase text-slate-400">
                  Review Timeline
                </p>
                {(
                  req.history || [
                    {
                      at: req.submittedAt || "27 Nov 2026",
                      event: `Profile active under ${req.department}`,
                    },
                  ]
                ).map((h) => (
                  <div
                    key={`${h.at}-${h.event}`}
                    className="border-l-2 border-blue-600 pl-3 py-0.5"
                  >
                    <p className="text-[13px] font-medium">{h.event}</p>
                    <p className="font-mono text-[11px] text-slate-400">
                      {h.at}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-200 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        {canModifyDecision ? (
          <div className="flex flex-wrap items-center gap-3">
            {isUserRecord ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onDecision(req.id, "Rejected", decisionNote, null)
                  }
                  className="rounded-xl border border-rose-300 bg-white px-6 py-2.5 text-[13.5px] font-bold text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-500/40 dark:bg-transparent dark:text-rose-400 cursor-pointer"
                >
                  Suspend
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onDecision(
                      req.id,
                      "Approved",
                      decisionNote,
                      canManageRoles ? grantedRole : null,
                    )
                  }
                  className="rounded-xl bg-emerald-600 px-6 py-2.5 text-[13.5px] font-bold text-white shadow-xs transition-colors hover:bg-emerald-700 cursor-pointer"
                >
                  Activate
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onDecision(req.id, "Rejected", decisionNote, null)
                  }
                  className="rounded-xl border border-rose-300 bg-white px-6 py-2.5 text-[13.5px] font-bold text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-500/40 dark:bg-transparent dark:text-rose-400 cursor-pointer"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onDecision(
                      req.id,
                      "Approved",
                      decisionNote,
                      canManageRoles ? grantedRole : null,
                    )
                  }
                  className="rounded-xl bg-emerald-600 px-6 py-2.5 text-[13.5px] font-bold text-white shadow-xs transition-colors hover:bg-emerald-700 cursor-pointer"
                >
                  Approve &amp; Activate
                </button>
              </>
            )}
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-4 py-2 text-[12px] font-semibold text-slate-600 dark:bg-white/5 dark:text-slate-300">
            <Lock className="h-3.5 w-3.5" /> Administrator Action Required —
            Read-Only View for Officers
          </span>
        )}
      </div>
    </div>
  );
}

export default function PortalUsersPage({ roleLabel = "Admin" }) {
  const { user } = useContext(AuthContext);
  const {
    ops,
    addUserAccount,
    updateUserAccount,
    toggleUserStatus,
    assignRoleToPerson,
    createRole,
    updateRole,
    toggleRolePermission,
    decideOfficerVerification,
    notify,
  } = usePortalOps();

  const canManageRoles = roleLabel === "Admin";

  const [view, setView] = useState("overview"); // 'overview' | 'users' | 'add-user' | 'roles' | 'role-details' | 'permissions' | 'verifications' | 'verification-review'
  const [editingUserId, setEditingUserId] = useState(null);
  const [userDraft, setUserDraft] = useState({
    name: "",
    email: "",
    mobile: "+91 98765 43210",
    officerId: "OFF-28506",
    role: "Verifying Officer",
    department: "Health & Family Welfare",
    jurisdiction: "Pune District",
    notifyUser: true,
  });

  // Users directory filters & pagination
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("All Roles");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [page, setPage] = useState(1);
  const pageSize = 5;

  // Roles & Details state
  const [selectedRoleId, setSelectedRoleId] = useState("ROL-DEPT");
  const [roleDetailTab, setRoleDetailTab] = useState("details"); // 'details' | 'permissions' | 'assigned'
  const [permRoleName, setPermRoleName] = useState("Department Officer");

  // Role Create/Edit Modal
  const roleModalRef = useRef(null);
  const pointerDownOutsideRef = useRef(false);
  const [editingRoleId, setEditingRoleId] = useState(null);
  const [roleForm, setRoleForm] = useState({
    name: "",
    accessLevel: "Departmental (Manage & Approve)",
    description: "",
  });

  // Admin: Assign Specific Role to Specific Person Modal
  const assignModalRef = useRef(null);
  const assignPointerDownOutsideRef = useRef(false);
  const [assignForm, setAssignForm] = useState({
    userId: "",
    role: "Department Officer",
    department: "Social Welfare",
    jurisdiction: "Pune District",
  });

  // Officer Verification queue + User click detail state
  const [verifTab, setVerifTab] = useState("Pending Verification");
  const [verifDeptFilter, setVerifDeptFilter] = useState("All");
  const [selectedVerifId, setSelectedVerifId] = useState("OFF-APP-1047");
  const [selectedDirectoryUserId, setSelectedDirectoryUserId] = useState(null);

  const roles = useMemo(() => ops.roles || [], [ops.roles]);
  const verifications = useMemo(
    () => ops.officerVerifications || [],
    [ops.officerVerifications],
  );
  const actorName = user?.name || roleLabel;

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || roles[1] || roles[0],
    [roles, selectedRoleId],
  );

  const selectedVerif = useMemo(
    () =>
      verifications.find((v) => v.id === selectedVerifId) || verifications[0],
    [verifications, selectedVerifId],
  );

  const selectedDirectoryUser = useMemo(() => {
    if (!selectedDirectoryUserId) return null;
    const found = ops.users.find((u) => u.id === selectedDirectoryUserId);
    if (!found) return null;
    return {
      ...found,
      roleRequested: found.role,
      submittedAt: "27 Nov 2026, 10:24 AM",
      docs: [
        {
          name: "Government ID (Aadhaar)",
          issuer: "UIDAI Offline e-KYC",
          verified: true,
        },
        {
          name: "Employee ID / Posting Order",
          issuer: `${found.department} Directorate`,
          verified: true,
        },
        {
          name: "Department Authorization Letter",
          issuer: "Government of Maharashtra HR",
          verified: true,
        },
        {
          name: "Profile Photo",
          issuer: "NIC Parichay Biometric Capture",
          verified: true,
        },
      ],
      accessScope: [
        "Officer Dashboard",
        "Application Inbox",
        "Verification Hub",
        found.department,
      ],
    };
  }, [ops.users, selectedDirectoryUserId]);

  const selectedAssignPerson = useMemo(
    () =>
      ops.users.find((u) => u.id === assignForm.userId) || ops.users[0] || null,
    [ops.users, assignForm.userId],
  );

  const kpiStats = useMemo(() => {
    const activeInList = ops.users.filter((u) => u.status === "Active").length;
    const pendingV = verifications.filter(
      (v) => v.status === "Pending Verification",
    ).length;
    const approvedV = verifications.filter(
      (v) => v.status === "Approved",
    ).length;
    const rejectedV = verifications.filter(
      (v) => v.status === "Rejected",
    ).length;
    return {
      totalUsers: 2834 + ops.users.length,
      activeUsers: 2704 + activeInList,
      pendingVerif: 81 + pendingV,
      approvedVerif: 2711 + approvedV,
      rejectedVerif: 44 + rejectedV,
      pendingActual: pendingV,
    };
  }, [ops.users, verifications]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (ops.users || []).filter((u) => {
      if (!u) return false;
      if (roleFilter !== "All Roles" && u.role !== roleFilter) return false;
      if (statusFilter !== "All Status" && u.status !== statusFilter)
        return false;
      if (!q) return true;
      return (
        String(u.name || "")
          .toLowerCase()
          .includes(q) ||
        String(u.email || "")
          .toLowerCase()
          .includes(q) ||
        String(u.officerId || "")
          .toLowerCase()
          .includes(q) ||
        String(u.department || "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [ops.users, query, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedUsers = filteredUsers.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const filteredVerifs = useMemo(
    () =>
      verifications.filter((v) => {
        if (v.status !== verifTab) return false;
        if (verifDeptFilter !== "All" && v.department !== verifDeptFilter)
          return false;
        return true;
      }),
    [verifications, verifTab, verifDeptFilter],
  );

  const openRoleModal = (existingRole = null) => {
    if (!canManageRoles) return;
    if (existingRole) {
      setEditingRoleId(existingRole.id);
      setRoleForm({
        name: existingRole.name,
        accessLevel: existingRole.accessLevel,
        description: existingRole.description || "",
      });
    } else {
      setEditingRoleId(null);
      setRoleForm({
        name: "",
        accessLevel: "Departmental (Manage & Approve)",
        description: "",
      });
    }
    roleModalRef.current?.showModal();
  };

  const closeRoleModal = () => {
    if (roleModalRef.current) {
      roleModalRef.current.returnValue = "";
      roleModalRef.current.close();
    }
  };

  const openAssignModal = (targetUser = null, presetRole = null) => {
    if (!canManageRoles) return;
    const person = targetUser || ops.users[0];
    if (!person) return;
    setAssignForm({
      userId: person.id,
      role: presetRole || person.role || "Department Officer",
      department: person.department || "Social Welfare",
      jurisdiction: person.jurisdiction || "Pune District",
    });
    assignModalRef.current?.showModal();
  };

  const closeAssignModal = () => {
    if (assignModalRef.current) {
      assignModalRef.current.returnValue = "";
      assignModalRef.current.close();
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

  const handleSaveRoleModal = (e) => {
    e.preventDefault();
    if (!canManageRoles || !roleForm.name.trim()) return;
    if (editingRoleId) {
      updateRole(editingRoleId, roleForm, actorName);
    } else {
      createRole(roleForm, actorName);
    }
    closeRoleModal();
  };

  const handleAssignSubmit = (e) => {
    e.preventDefault();
    if (!canManageRoles || !assignForm.userId) return;
    assignRoleToPerson(
      assignForm.userId,
      assignForm.role,
      assignForm.department,
      assignForm.jurisdiction,
      actorName,
    );
    closeAssignModal();
  };

  const startAddUser = () => {
    if (!canManageRoles) return;
    setEditingUserId(null);
    setUserDraft({
      name: "",
      email: "",
      mobile: "+91 98765 43210",
      officerId: `OFF-${Math.floor(28506 + ops.users.length)}`,
      role: "Verifying Officer",
      department: "Health & Family Welfare",
      jurisdiction: "Pune District",
      notifyUser: true,
    });
    setView("add-user");
  };

  const startEditUser = (u) => {
    if (!canManageRoles) return;
    setEditingUserId(u.id);
    setUserDraft({
      name: u.name,
      email: u.email,
      mobile: u.mobile || "+91 98765 43210",
      officerId: u.officerId || u.id,
      role: u.role,
      department: u.department,
      jurisdiction: u.jurisdiction || "Pune District",
      notifyUser: false,
    });
    setView("add-user");
  };

  const handleUserSubmit = (formData) => {
    if (!canManageRoles) return;
    if (editingUserId) {
      updateUserAccount(editingUserId, formData, actorName);
    } else {
      addUserAccount(formData, actorName);
    }
    setView("users");
  };

  // Sub-page title & breadcrumb computation
  let pageTitle = "User & Role Management";
  let pageSubtitle =
    "Manage officers, admins and their access across departments.";
  let breadcrumbTail = "User & Role Management";
  if (view === "users") {
    pageTitle = "Users";
    pageSubtitle = canManageRoles
      ? "View, verify, assign roles, and manage all officers and staff accounts."
      : "View verified officers, departments, and account directory.";
    breadcrumbTail = "User & Role Management › Users";
  } else if (view === "add-user") {
    pageTitle = editingUserId ? "Edit Officer Account" : "Add New User";
    pageSubtitle = editingUserId
      ? "Update officer profile, role and departmental access."
      : "Create a new officer or staff account with role and department access.";
    breadcrumbTail = editingUserId
      ? "User & Role Management › Edit User"
      : "User & Role Management › Add User";
  } else if (view === "roles") {
    pageTitle = "Roles";
    pageSubtitle = canManageRoles
      ? "Create, edit and manage system roles and their access levels."
      : "Inspect system roles and departmental access levels.";
    breadcrumbTail = "User & Role Management › Roles";
  } else if (view === "role-details" && selectedRole) {
    pageTitle = selectedRole.name;
    pageSubtitle = canManageRoles
      ? "Manage role details, assigned users and permissions."
      : "Inspect role configuration, assigned staff and module permissions.";
    breadcrumbTail = `User & Role Management › Roles › ${selectedRole.name}`;
  } else if (view === "permissions") {
    pageTitle = `Permissions – ${permRoleName}`;
    pageSubtitle = canManageRoles
      ? "Configure module-wise access for this role."
      : "Inspect module-wise access boundaries (Administrator controlled).";
    breadcrumbTail = "User & Role Management › Roles › Permissions";
  } else if (view === "verifications") {
    pageTitle = "Officer Verification";
    pageSubtitle =
      "Review and verify newly registered officers before activation.";
    breadcrumbTail = "User & Role Management › Officer Verification";
  } else if (view === "verification-review" && selectedVerif) {
    pageTitle = "Verify Officer Details";
    pageSubtitle =
      "Review the officer's details, documents and approve or reject the request.";
    breadcrumbTail = "Officer Verification › Review Application";
  } else if (view === "user-review" && selectedDirectoryUser) {
    pageTitle = "Verify Officer Details";
    pageSubtitle =
      "Review the officer's details, documents and approve or reject the request.";
    breadcrumbTail = "Users › Review Application";
  }

  const navTab =
    view === "overview"
      ? "overview"
      : view === "users" || view === "add-user" || view === "user-review"
        ? "users"
        : view === "roles" || view === "role-details"
          ? "roles"
          : view === "permissions"
            ? "permissions"
            : "verifications";

  return (
    <div className="w-full space-y-5">
      {/* Header + Action CTAs (Admin Only Mutation Actions) */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] text-slate-400">
            {roleLabel} &rsaquo;{" "}
            <span className="text-slate-600 dark:text-slate-300">
              {breadcrumbTail}
            </span>
          </p>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
            {pageTitle}
          </h1>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
            {pageSubtitle}
          </p>
        </div>

        {canManageRoles && (
          <div className="flex flex-wrap items-center gap-2.5">
            {view === "roles" && (
              <button
                type="button"
                onClick={() => openRoleModal(null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1d4ed8] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Create Role
              </button>
            )}

            {view === "role-details" && selectedRole && (
              <>
                <button
                  type="button"
                  onClick={() => openAssignModal(null, selectedRole.name)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-[13px] font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300 cursor-pointer"
                >
                  <UserCog className="h-4 w-4" /> Assign Person to Role
                </button>
                <button
                  type="button"
                  onClick={() => openRoleModal(selectedRole)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-200 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit Role
                </button>
              </>
            )}

            {view !== "add-user" &&
              view !== "roles" &&
              view !== "role-details" && (
                <>
                  <button
                    type="button"
                    onClick={() => openAssignModal(null, null)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-[13px] font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300 cursor-pointer"
                  >
                    <UserCog className="h-4 w-4" /> Assign Role to Person
                  </button>
                  <button
                    type="button"
                    onClick={startAddUser}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1d4ed8] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" /> Add User
                  </button>
                </>
              )}
          </div>
        )}
      </div>

      {/* Officer Read-Only Governance Policy Banner */}
      {!canManageRoles && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-[13px] font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200"
        >
          <Lock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
          <span>
            <strong>Officer Read-Only Access:</strong> You may inspect user
            profiles, roles, module permission matrices, and pending onboarding
            records. Creating, approving, suspending, activating, or changing
            roles for officer accounts is restricted to{" "}
            <strong>Administrators</strong>.
          </span>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div
        className="flex flex-wrap items-center gap-2 border-b border-slate-200/90 pb-3 dark:border-white/10"
        role="tablist"
        aria-label="User and role management sections"
      >
        {[
          { id: "overview", label: "Overview" },
          { id: "users", label: "Users" },
          { id: "roles", label: "Roles" },
          { id: "permissions", label: "Permissions" },
          {
            id: "verifications",
            label: "Officer Verification",
            badge: kpiStats.pendingActual,
          },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={navTab === t.id}
            onClick={() => {
              if (t.id === "permissions")
                setPermRoleName(selectedRole?.name || "Department Officer");
              setView(t.id);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
              navTab === t.id
                ? "bg-[#0b2247] text-white dark:bg-blue-600"
                : "text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10"
            }`}
          >
            {t.label}
            {typeof t.badge === "number" && t.badge > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10.5px] font-bold ${
                  navTab === t.id
                    ? "bg-white/20 text-white"
                    : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                }`}
              >
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* 1. OVERVIEW PANEL */}
      {view === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <button
              type="button"
              onClick={() => setView("users")}
              className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-2xs transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-[#0b101d] cursor-pointer"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15">
                <Users className="h-5.5 w-5.5" />
              </span>
              <div>
                <p className="text-[12.5px] font-medium text-slate-500">
                  Total Users
                </p>
                <p className="font-mono text-[24px] font-bold">
                  {kpiStats.totalUsers.toLocaleString("en-IN")}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setView("users")}
              className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-2xs transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-[#0b101d] cursor-pointer"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15">
                <UserCheck className="h-5.5 w-5.5" />
              </span>
              <div>
                <p className="text-[12.5px] font-medium text-slate-500">
                  Active Users
                </p>
                <div className="flex items-baseline gap-1.5">
                  <p className="font-mono text-[24px] font-bold">
                    {kpiStats.activeUsers.toLocaleString("en-IN")}
                  </p>
                  <span className="text-[11px] font-bold text-emerald-600">
                    (+95.4%)
                  </span>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setView("verifications")}
              className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-2xs transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-[#0b101d] cursor-pointer"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15">
                <Clock className="h-5.5 w-5.5" />
              </span>
              <div>
                <p className="text-[12.5px] font-medium text-slate-500">
                  Pending Verification
                </p>
                <p className="font-mono text-[24px] font-bold">
                  {kpiStats.pendingVerif}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setView("roles")}
              className="flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-2xs transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-[#0b101d] cursor-pointer"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-500/15">
                <FolderCheck className="h-5.5 w-5.5" />
              </span>
              <div>
                <p className="text-[12.5px] font-medium text-slate-500">
                  Total Roles
                </p>
                <p className="font-mono text-[24px] font-bold">
                  {roles.length}
                </p>
              </div>
            </button>
          </div>

          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[17px] font-bold">Roles Overview</h2>
              <button
                type="button"
                onClick={() => setView("roles")}
                className="text-[12.5px] font-semibold text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
              >
                View All &rsaquo;
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {roles.map((r) => {
                const styleMeta = ROLE_ICON_MAP[r.name] || {
                  Icon: Shield,
                  box: "bg-blue-50 text-blue-600 dark:bg-blue-500/15",
                };
                const RoleIcon = styleMeta.Icon;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedRoleId(r.id);
                      setRoleDetailTab("details");
                      setView("role-details");
                    }}
                    className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 text-left transition-all hover:border-blue-300 hover:bg-white dark:border-white/10 dark:bg-white/[0.02] dark:hover:bg-white/[0.05] cursor-pointer"
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${styleMeta.box}`}
                    >
                      <RoleIcon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-[15px] font-bold text-slate-900 dark:text-white">
                        {r.name}
                      </p>
                      <p className="text-[12.5px] font-medium text-slate-500">
                        {r.usersCount.toLocaleString("en-IN")} Users
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* 2. USERS MANAGEMENT TABLE PANEL */}
      {view === "users" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 sm:flex-row sm:items-center dark:border-white/10 dark:bg-[#0b101d]">
            <search className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by name, email, officer ID..."
                aria-label="Search officers and staff"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-10 pr-4 text-[13.5px] outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white"
              />
            </search>

            <CustomSelect
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter users by role"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13px] font-semibold text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
            >
              <option value="All Roles">All Roles</option>
              {roles.map((r) => (
                <option key={r.id} value={r.name}>
                  {r.name}
                </option>
              ))}
            </CustomSelect>

            <CustomSelect
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter users by status"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13px] font-semibold text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
            >
              <option value="All Status">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Suspended">Suspended</option>
            </CustomSelect>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="users-directory-caption"
            className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/10 dark:bg-[#0b101d]"
          >
            <table className="w-full min-w-[820px] border-collapse text-left text-[13.5px]">
              <caption id="users-directory-caption" className="sr-only">
                Officers and staff management directory
              </caption>
              <thead className="border-b border-slate-200/80 bg-slate-50/80 text-[12px] font-bold text-slate-500 dark:border-white/10 dark:bg-white/[0.04]">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Name
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Officer ID
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Role
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Department
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                {pagedUsers.map((u, idx) => (
                  <tr
                    key={u.id}
                    onClick={() => {
                      setSelectedDirectoryUserId(u.id);
                      setView("user-review");
                    }}
                    className="cursor-pointer hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                  >
                    <th scope="row" className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11.5px] font-bold ${
                            AVATAR_TONES[idx % AVATAR_TONES.length]
                          }`}
                        >
                          {initialsOf(u.name)}
                        </span>
                        <div>
                          <p className="font-bold text-slate-900 hover:text-blue-700 dark:text-white">
                            {u.name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-400">
                            {u.email}
                          </p>
                        </div>
                      </div>
                    </th>
                    <td className="px-4 py-3.5 font-mono text-[12.5px] font-semibold text-slate-700 dark:text-slate-300">
                      {u.officerId || u.id}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-block rounded-md border px-2.5 py-0.5 text-[11.5px] font-bold ${
                          ROLE_CHIP_CLASS[u.role] ||
                          "bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                      {u.department}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={u.status} />
                    </td>
                    <td
                      className="px-5 py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {canManageRoles ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDirectoryUserId(u.id);
                              setView("user-review");
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" /> User Detail
                          </button>
                          <button
                            type="button"
                            onClick={() => openAssignModal(u, u.role)}
                            className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11.5px] font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300 cursor-pointer"
                          >
                            <UserCog className="h-3.5 w-3.5" /> Assign Role
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditUser(u)}
                            aria-label={`Edit ${u.name}`}
                            className="rounded-xl border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-white/15 dark:text-slate-300 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleUserStatus(u.id, actorName)}
                            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[12px] font-semibold cursor-pointer ${
                              u.status === "Active"
                                ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                                : "bg-emerald-600 text-white hover:bg-emerald-500"
                            }`}
                          >
                            {u.status === "Active" ? (
                              <>
                                <Ban className="h-3.5 w-3.5" /> Suspend
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />{" "}
                                Activate
                              </>
                            )}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDirectoryUserId(u.id);
                            setView("user-review");
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-[11.5px] font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" /> User Detail
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 px-5 py-3 text-[12.5px] text-slate-500 dark:border-white/10">
              <span>
                Showing{" "}
                {filteredUsers.length === 0 ? 0 : (safePage - 1) * pageSize + 1}
                –{Math.min(safePage * pageSize, filteredUsers.length)} of{" "}
                {filteredUsers.length} listed records (
                {kpiStats.totalUsers.toLocaleString("en-IN")} directory total)
              </span>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPage(p)}
                      className={`h-8 w-8 rounded-lg text-[12px] font-bold cursor-pointer ${
                        safePage === p
                          ? "bg-[#1d4ed8] text-white"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-300"
                      }`}
                    >
                      {p}
                    </button>
                  ),
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. ADD / EDIT USER PANEL (ADMIN ONLY) */}
      {view === "add-user" && canManageRoles && (
        <AddEditUserPanel
          editingId={editingUserId}
          initialData={userDraft}
          roles={roles}
          onCancel={() => setView("users")}
          onSubmit={handleUserSubmit}
        />
      )}

      {/* 4. ROLES MANAGEMENT PANEL */}
      {view === "roles" && (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="roles-table-caption"
          className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/10 dark:bg-[#0b101d]"
        >
          <table className="w-full min-w-[740px] border-collapse text-left text-[13.5px]">
            <caption id="roles-table-caption" className="sr-only">
              System roles table
            </caption>
            <thead className="border-b border-slate-200/80 bg-slate-50/80 text-[12px] font-bold text-slate-500 dark:border-white/10 dark:bg-white/[0.04]">
              <tr>
                <th scope="col" className="px-5 py-3.5">
                  Role Name
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Users
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Access Level
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Status
                </th>
                <th scope="col" className="px-5 py-3.5 text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
              {roles.map((r) => {
                const styleMeta = ROLE_ICON_MAP[r.name] || {
                  Icon: Shield,
                  box: "bg-blue-50 text-blue-600 dark:bg-blue-500/15",
                };
                const RoleIcon = styleMeta.Icon;
                return (
                  <tr
                    key={r.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                  >
                    <th scope="row" className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${styleMeta.box}`}
                        >
                          <RoleIcon className="h-4.5 w-4.5" />
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {r.name}
                        </span>
                      </div>
                    </th>
                    <td className="px-4 py-4 font-mono font-bold">
                      {r.usersCount.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-4 text-slate-600 dark:text-slate-300">
                      {r.accessLevel}
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {canManageRoles && (
                          <button
                            type="button"
                            onClick={() => openAssignModal(null, r.name)}
                            className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-[12px] font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300 cursor-pointer"
                          >
                            Assign Person
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRoleId(r.id);
                            setRoleDetailTab("details");
                            setView("role-details");
                          }}
                          className="rounded-xl border border-slate-200 px-3 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPermRoleName(r.name);
                            setView("permissions");
                          }}
                          className="rounded-xl bg-[#0b2247] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#133266] dark:bg-blue-600 cursor-pointer"
                        >
                          Permissions
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 5. ROLE DETAILS & ASSIGNED USERS PANEL */}
      {view === "role-details" && selectedRole && (
        <div className="space-y-5">
          <div
            className="flex flex-wrap gap-6 border-b border-slate-200 text-[13.5px] font-semibold dark:border-white/10"
            role="tablist"
          >
            {[
              { id: "details", label: "Role Details" },
              { id: "permissions", label: "Permissions" },
              {
                id: "assigned",
                label: `Assigned Users (${selectedRole.usersCount.toLocaleString("en-IN")})`,
              },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={roleDetailTab === t.id}
                onClick={() => {
                  if (t.id === "permissions") {
                    setPermRoleName(selectedRole.name);
                  }
                  setRoleDetailTab(t.id);
                }}
                className={`border-b-2 pb-2.5 cursor-pointer ${
                  roleDetailTab === t.id
                    ? "border-[#1d4ed8] text-[#1d4ed8] dark:border-blue-400 dark:text-blue-400"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {roleDetailTab === "details" && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5 dark:border-white/10">
                <div className="flex items-start gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-500/15">
                    <Shield className="h-6 w-6" />
                  </span>
                  <div>
                    <h2 className="text-[19px] font-bold">
                      {selectedRole.name}
                    </h2>
                    <p className="mt-0.5 max-w-2xl text-[13.5px] text-slate-500 dark:text-slate-400">
                      {selectedRole.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-6">
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-slate-400">
                      Users
                    </p>
                    <p className="font-mono text-[22px] font-bold">
                      {selectedRole.usersCount.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-slate-400 mb-1">
                      Status
                    </p>
                    <StatusBadge status={selectedRole.status} />
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-[14.5px] font-bold">
                  Role Configuration
                </h3>
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:grid-cols-3 dark:border-white/10 dark:bg-white/[0.03]">
                  <div>
                    <p className="text-[11.5px] text-slate-400">Access Level</p>
                    <p className="mt-0.5 text-[14.5px] font-bold">
                      {selectedRole.shortAccess || selectedRole.accessLevel}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11.5px] text-slate-400">Created On</p>
                    <p className="mt-0.5 font-mono text-[14px] font-semibold">
                      {selectedRole.createdOn}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11.5px] text-slate-400">Last Updated</p>
                    <p className="mt-0.5 font-mono text-[14px] font-semibold">
                      {selectedRole.updatedOn}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {roleDetailTab === "permissions" && (
            <PermissionsMatrixPanel
              roleName={selectedRole.name}
              roles={roles}
              rolePermissions={ops.rolePermissions || {}}
              canManageRoles={canManageRoles}
              onSelectRole={(name) => {
                const match = roles.find((r) => r.name === name);
                if (match) setSelectedRoleId(match.id);
              }}
              onTogglePerm={(rn, modKey, permKey) =>
                toggleRolePermission(rn, modKey, permKey, actorName)
              }
              onSave={() =>
                notify(
                  `Permissions matrix saved for ${selectedRole.name}`,
                  "emerald",
                )
              }
            />
          )}

          {roleDetailTab === "assigned" && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[15.5px] font-bold">
                  Directory Accounts Assigned to {selectedRole.name}
                </h3>
                {canManageRoles && (
                  <button
                    type="button"
                    onClick={() => openAssignModal(null, selectedRole.name)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1d4ed8] px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Assign Person to{" "}
                    {selectedRole.name}
                  </button>
                )}
              </div>
              <div className="divide-y divide-slate-100 dark:divide-white/10">
                {ops.users
                  .filter((u) => u.role === selectedRole.name)
                  .map((u) => (
                    <div
                      key={u.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDirectoryUserId(u.id);
                            setView("user-review");
                          }}
                          className="text-left font-bold text-slate-900 hover:text-blue-700 hover:underline dark:text-white dark:hover:text-blue-400 cursor-pointer"
                        >
                          {u.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDirectoryUserId(u.id);
                            setView("user-review");
                          }}
                          className="ml-2 font-mono text-[11.5px] font-semibold text-[#0b4d8c] hover:underline dark:text-blue-400 cursor-pointer"
                        >
                          {u.officerId || u.id}
                        </button>
                        <p className="text-[12.5px] text-slate-500">
                          {u.department} · {u.email}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDirectoryUserId(u.id);
                            setView("user-review");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11.5px] font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" /> User Detail
                        </button>
                        {canManageRoles && (
                          <button
                            type="button"
                            onClick={() => openAssignModal(u, u.role)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11.5px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 cursor-pointer"
                          >
                            Change Role
                          </button>
                        )}
                        <StatusBadge status={u.status} />
                      </div>
                    </div>
                  ))}
                {ops.users.filter((u) => u.role === selectedRole.name)
                  .length === 0 && (
                  <p className="py-4 text-[13px] text-slate-400">
                    No active sample rows displayed for this role filter.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. STANDALONE PERMISSIONS MATRIX PANEL */}
      {view === "permissions" && (
        <PermissionsMatrixPanel
          roleName={permRoleName}
          roles={roles}
          rolePermissions={ops.rolePermissions || {}}
          canManageRoles={canManageRoles}
          onSelectRole={setPermRoleName}
          onTogglePerm={(rn, modKey, permKey) =>
            toggleRolePermission(rn, modKey, permKey, actorName)
          }
          onSave={() =>
            notify(`Permissions matrix saved for ${permRoleName}`, "emerald")
          }
        />
      )}

      {/* 7. OFFICER VERIFICATION QUEUE PANEL */}
      {view === "verifications" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
            <div
              className="flex flex-wrap gap-2"
              role="tablist"
              aria-label="Officer verification status filter"
            >
              {[
                {
                  key: "Pending Verification",
                  label: `Pending Verification (${kpiStats.pendingVerif})`,
                },
                {
                  key: "Approved",
                  label: `Approved (${kpiStats.approvedVerif.toLocaleString("en-IN")})`,
                },
                {
                  key: "Rejected",
                  label: `Rejected (${kpiStats.rejectedVerif})`,
                },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={verifTab === t.key}
                  onClick={() => setVerifTab(t.key)}
                  className={`rounded-xl px-3.5 py-2 text-[12.5px] font-bold cursor-pointer ${
                    verifTab === t.key
                      ? "bg-[#eff6ff] text-[#1d4ed8] ring-1 ring-blue-200 dark:bg-blue-600 dark:text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <CustomSelect
              value={verifDeptFilter}
              onChange={(e) => setVerifDeptFilter(e.target.value)}
              aria-label="Filter onboarding requests by department"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13px] font-semibold text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
            >
              <option value="All">Filter: All Departments</option>
              <option value="Health & Family Welfare">
                Health &amp; Family Welfare
              </option>
              <option value="Social Welfare">Social Welfare</option>
              <option value="Revenue">Revenue</option>
              <option value="Education">Education</option>
              <option value="Rural Development">Rural Development</option>
            </CustomSelect>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="verif-queue-caption"
            className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/10 dark:bg-[#0b101d]"
          >
            <table className="w-full min-w-[780px] border-collapse text-left text-[13.5px]">
              <caption id="verif-queue-caption" className="sr-only">
                Officer registration verification requests
              </caption>
              <thead className="border-b border-slate-200/80 bg-slate-50/80 text-[12px] font-bold text-slate-500 dark:border-white/10 dark:bg-white/[0.04]">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Application ID
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Officer Name
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Role Requested
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Department
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Submitted On
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                {filteredVerifs.map((req) => (
                  <tr
                    key={req.id}
                    onClick={() => {
                      setSelectedVerifId(req.id);
                      setView("verification-review");
                    }}
                    className="cursor-pointer hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                  >
                    <th
                      scope="row"
                      className="px-5 py-4 font-mono text-[12.5px] font-bold"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedVerifId(req.id);
                          setView("verification-review");
                        }}
                        className="text-[#0b4d8c] hover:underline dark:text-blue-400 cursor-pointer"
                      >
                        {req.id}
                      </button>
                    </th>
                    <td className="px-4 py-4 font-bold">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedVerifId(req.id);
                          setView("verification-review");
                        }}
                        className="text-left text-slate-900 hover:text-blue-700 hover:underline dark:text-white dark:hover:text-blue-400 cursor-pointer"
                      >
                        {req.name}
                      </button>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-block rounded-md border px-2.5 py-0.5 text-[11.5px] font-bold ${
                          ROLE_CHIP_CLASS[req.roleRequested] ||
                          "bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        {req.roleRequested}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-slate-600 dark:text-slate-300">
                      {req.department}
                    </td>
                    <td className="px-4 py-4 text-[12.5px] text-slate-500">
                      {req.submittedAt}
                    </td>
                    <td
                      className="px-5 py-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedVerifId(req.id);
                          setView("verification-review");
                        }}
                        className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-[12px] font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300 cursor-pointer"
                      >
                        {canManageRoles ? "Review" : "View Detail"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. OFFICER VERIFICATION REVIEW & DECISION PANEL */}
      {view === "verification-review" && selectedVerif && (
        <VerificationReviewPanel
          key={`verif-${selectedVerif.id}`}
          req={selectedVerif}
          roles={roles}
          canManageRoles={canManageRoles}
          isUserRecord={false}
          onBack={() => setView("verifications")}
          onDecision={(id, decision, note, grantedRole) => {
            decideOfficerVerification(
              id,
              decision,
              note,
              actorName,
              grantedRole,
            );
            setView("verifications");
          }}
        />
      )}

      {/* 8B. USER ROW CLICK -> VERIFY OFFICER DETAILS PANEL */}
      {view === "user-review" && selectedDirectoryUser && (
        <VerificationReviewPanel
          key={`user-${selectedDirectoryUser.id}`}
          req={selectedDirectoryUser}
          roles={roles}
          canManageRoles={canManageRoles}
          isUserRecord={true}
          onBack={() => setView("users")}
          onDecision={(id, decision, _note, grantedRole) => {
            if (!canManageRoles) return;
            if (decision === "Approved") {
              if (grantedRole && grantedRole !== selectedDirectoryUser.role) {
                assignRoleToPerson(
                  id,
                  grantedRole,
                  selectedDirectoryUser.department,
                  selectedDirectoryUser.jurisdiction,
                  actorName,
                );
              }
              if (selectedDirectoryUser.status !== "Active") {
                toggleUserStatus(id, actorName);
              } else {
                notify(
                  `Verified & confirmed ${selectedDirectoryUser.name}`,
                  "emerald",
                );
              }
            } else if (decision === "Rejected") {
              if (selectedDirectoryUser.status === "Active") {
                toggleUserStatus(id, actorName);
              } else {
                notify(
                  `User ${selectedDirectoryUser.name} remains suspended`,
                  "rose",
                );
              }
            }
            setView("users");
          }}
        />
      )}

      {/* Admin Only: Create / Edit Role Native Dialog */}
      <dialog
        ref={roleModalRef}
        closedby="any"
        aria-labelledby="role-modal-title"
        onCancel={(e) => {
          e.preventDefault();
          closeRoleModal();
        }}
        onPointerDown={(e) => {
          if (roleModalRef.current)
            pointerDownOutsideRef.current = isOutside(e, roleModalRef.current);
        }}
        onPointerUp={(e) => {
          if (
            pointerDownOutsideRef.current &&
            roleModalRef.current &&
            isOutside(e, roleModalRef.current)
          ) {
            closeRoleModal();
          }
          pointerDownOutsideRef.current = false;
        }}
        className="m-auto w-[min(500px,calc(100vw-2rem))] rounded-2xl border border-slate-200/90 bg-white p-6 text-slate-900 shadow-2xl dark:border-white/15 dark:bg-[#0d1424] dark:text-white"
      >
        <div className="flex items-start justify-between border-b border-slate-200/80 pb-3 dark:border-white/10">
          <h1 id="role-modal-title" className="text-[19px] font-bold">
            {editingRoleId ? "Edit Role Configuration" : "Create System Role"}
          </h1>
          <button
            type="button"
            onClick={closeRoleModal}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <form onSubmit={handleSaveRoleModal} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="rl-name"
              className="mb-1 block text-[12.5px] font-semibold"
            >
              Role Name
            </label>
            <input
              id="rl-name"
              required
              value={roleForm.name}
              onChange={(e) =>
                setRoleForm((f) => ({ ...f, name: e.target.value }))
              }
              placeholder="e.g. Nodal Compliance Officer"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] outline-none dark:border-white/15 dark:bg-white/5"
            />
          </div>
          <div>
            <label
              htmlFor="rl-access"
              className="mb-1 block text-[12.5px] font-semibold"
            >
              Access Level
            </label>
            <input
              id="rl-access"
              required
              value={roleForm.accessLevel}
              onChange={(e) =>
                setRoleForm((f) => ({ ...f, accessLevel: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] outline-none dark:border-white/15 dark:bg-white/5"
            />
          </div>
          <div>
            <label
              htmlFor="rl-desc"
              className="mb-1 block text-[12.5px] font-semibold"
            >
              Description
            </label>
            <textarea
              id="rl-desc"
              rows={3}
              value={roleForm.description}
              onChange={(e) =>
                setRoleForm((f) => ({ ...f, description: e.target.value }))
              }
              placeholder="Define allowed duties and approval scope..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-[13.5px] outline-none dark:border-white/15 dark:bg-white/5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeRoleModal}
              className="rounded-xl border border-slate-200 px-4 py-2 text-[13px] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#1d4ed8] px-5 py-2 text-[13px] font-semibold text-white cursor-pointer"
            >
              {editingRoleId ? "Save Changes" : "Create Role"}
            </button>
          </div>
        </form>
      </dialog>

      {/* Admin Only: Assign Specific Role to Specific Person Dialog */}
      <dialog
        ref={assignModalRef}
        closedby="any"
        aria-labelledby="assign-role-title"
        onCancel={(e) => {
          e.preventDefault();
          closeAssignModal();
        }}
        onPointerDown={(e) => {
          if (assignModalRef.current)
            assignPointerDownOutsideRef.current = isOutside(
              e,
              assignModalRef.current,
            );
        }}
        onPointerUp={(e) => {
          if (
            assignPointerDownOutsideRef.current &&
            assignModalRef.current &&
            isOutside(e, assignModalRef.current)
          ) {
            closeAssignModal();
          }
          assignPointerDownOutsideRef.current = false;
        }}
        className="m-auto w-[min(520px,calc(100vw-2rem))] rounded-2xl border border-slate-200/90 bg-white p-6 text-slate-900 shadow-2xl dark:border-white/15 dark:bg-[#0d1424] dark:text-white"
      >
        <div className="flex items-start justify-between border-b border-slate-200/80 pb-3 dark:border-white/10">
          <div>
            <h1 id="assign-role-title" className="text-[19px] font-bold">
              Assign Specific Role to Person
            </h1>
            <p className="text-[12.5px] text-slate-500">
              Grant or reassign departmental &amp; module roles for any
              individual officer.
            </p>
          </div>
          <button
            type="button"
            onClick={closeAssignModal}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <form onSubmit={handleAssignSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="as-person"
              className="mb-1.5 block text-[12.5px] font-semibold"
            >
              Select Person / Officer
            </label>
            <CustomSelect
              id="as-person"
              value={assignForm.userId}
              onChange={(e) => {
                const chosen = ops.users.find((u) => u.id === e.target.value);
                setAssignForm((f) => ({
                  ...f,
                  userId: e.target.value,
                  department: chosen?.department || f.department,
                  jurisdiction: chosen?.jurisdiction || f.jurisdiction,
                }));
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[13.5px] font-semibold outline-none dark:border-white/15 dark:bg-white/5 cursor-pointer"
            >
              {ops.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.officerId || u.id} · Current: {u.role})
                </option>
              ))}
            </CustomSelect>
          </div>

          {selectedAssignPerson && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-[12.5px] dark:border-white/10 dark:bg-white/[0.03]">
              <span>
                Current Role: <strong>{selectedAssignPerson.role}</strong>
              </span>
              <span className="font-mono text-blue-700 dark:text-blue-300 font-bold">
                &rarr; Assigning: {assignForm.role}
              </span>
            </div>
          )}

          <div>
            <label
              htmlFor="as-role"
              className="mb-1.5 block text-[12.5px] font-semibold"
            >
              Assign Specific Role
            </label>
            <CustomSelect
              id="as-role"
              value={assignForm.role}
              onChange={(e) =>
                setAssignForm((f) => ({ ...f, role: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[13.5px] font-bold outline-none dark:border-white/15 dark:bg-white/5 cursor-pointer"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.name}>
                  {r.name} — {r.shortAccess || r.accessLevel}
                </option>
              ))}
            </CustomSelect>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="as-dept"
                className="mb-1.5 block text-[12.5px] font-semibold"
              >
                Department Duty
              </label>
              <input
                id="as-dept"
                value={assignForm.department}
                onChange={(e) =>
                  setAssignForm((f) => ({ ...f, department: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
              />
            </div>
            <div>
              <label
                htmlFor="as-jur"
                className="mb-1.5 block text-[12.5px] font-semibold"
              >
                Jurisdiction
              </label>
              <input
                id="as-jur"
                value={assignForm.jurisdiction}
                onChange={(e) =>
                  setAssignForm((f) => ({ ...f, jurisdiction: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeAssignModal}
              className="rounded-xl border border-slate-200 px-4 py-2 text-[13px] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#1d4ed8] px-5 py-2 text-[13px] font-semibold text-white cursor-pointer"
            >
              Assign Specific Role
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
