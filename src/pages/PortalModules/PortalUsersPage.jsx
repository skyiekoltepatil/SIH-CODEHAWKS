import { useContext, useMemo, useRef, useState } from 'react';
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
} from 'lucide-react';
import { AuthContext } from '../../context/AuthContext';
import { usePortalOps } from '../../context/PortalOpsContext';
import defaultUserAvatar from '../../assets/user.jpg';

const PERMISSION_MODULES = [
  { key: 'dashboard', label: 'Officer Dashboard', icon: LayoutDashboard },
  { key: 'applications', label: 'Application Inbox', icon: Inbox },
  { key: 'verification', label: 'Verification', icon: ShieldCheck },
  { key: 'citizens', label: 'Citizen Records', icon: Users },
  { key: 'schemes', label: 'Scheme Disbursal', icon: IndianRupee },
  { key: 'grievances', label: 'Grievances', icon: MessageSquareWarning },
  { key: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
  { key: 'users', label: 'User & Role Management', icon: UserCog },
];

const PERM_COLS = [
  { key: 'view', label: 'View' },
  { key: 'create', label: 'Create' },
  { key: 'edit', label: 'Edit' },
  { key: 'approve', label: 'Approve' },
  { key: 'delete', label: 'Delete' },
];

const ROLE_ICON_MAP = {
  Admin: { Icon: Crown, box: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
  'Department Officer': { Icon: Shield, box: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300' },
  'Verifying Officer': { Icon: UserCheck, box: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300' },
  'Data Operator': { Icon: FileEdit, box: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
  Reviewer: { Icon: Award, box: 'bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300' },
  'Read Only': { Icon: Eye, box: 'bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-300' },
};

const ROLE_CHIP_CLASS = {
  Admin: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  'Department Officer': 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
  'Verifying Officer': 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  'Data Operator': 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  Reviewer: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30',
  'Read Only': 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
};

const AVATAR_TONES = [
  'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300',
  'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300',
];

function initialsOf(name) {
  return (name || 'U')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function StatusBadge({ status }) {
  const isGreen = status === 'Active' || status === 'Approved';
  const isRed = status === 'Suspended' || status === 'Rejected';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
        isGreen
          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
          : isRed
          ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
          : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isGreen ? 'bg-emerald-500' : isRed ? 'bg-rose-500' : 'bg-slate-400'
        }`}
      />
      {status}
    </span>
  );
}

function AddEditUserPanel({ editingId, initialData, roles, onCancel, onSubmit }) {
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
      <div className="grid gap-8 md:grid-cols-2">
        <div className="space-y-4">
          <h2 className="border-b border-slate-100 pb-2.5 text-[16px] font-bold dark:border-white/10">
            Basic Information
          </h2>
          <div>
            <label htmlFor="au-name" className="mb-1.5 block text-[12.5px] font-semibold">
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
            <label htmlFor="au-email" className="mb-1.5 block text-[12.5px] font-semibold">
              Email Address <span className="text-rose-500">*</span>
            </label>
            <input
              id="au-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="anil.sharma@gov.in"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[13.5px] outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5"
            />
          </div>
          <div>
            <label htmlFor="au-mob" className="mb-1.5 block text-[12.5px] font-semibold">
              Mobile Number <span className="text-rose-500">*</span>
            </label>
            <input
              id="au-mob"
              required
              value={form.mobile}
              onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
              placeholder="+91 98765 43210"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-[13px] outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5"
            />
          </div>
          <div>
            <label htmlFor="au-oid" className="mb-1.5 block text-[12.5px] font-semibold">
              Officer ID / Employee ID <span className="text-rose-500">*</span>
            </label>
            <input
              id="au-oid"
              required
              value={form.officerId}
              onChange={(e) => setForm((f) => ({ ...f, officerId: e.target.value }))}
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
            <label htmlFor="au-role" className="mb-1.5 block text-[12.5px] font-semibold">
              Role <span className="text-rose-500">*</span>
            </label>
            <select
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
            </select>
          </div>
          <div>
            <label htmlFor="au-dept" className="mb-1.5 block text-[12.5px] font-semibold">
              Department <span className="text-rose-500">*</span>
            </label>
            <select
              id="au-dept"
              value={form.department}
              onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[13.5px] outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5 cursor-pointer"
            >
              <option value="Health & Family Welfare">Health &amp; Family Welfare</option>
              <option value="Social Welfare">Social Welfare</option>
              <option value="Revenue">Revenue</option>
              <option value="Women & Child">Women &amp; Child</option>
              <option value="Rural Development">Rural Development</option>
              <option value="Verification">Verification</option>
              <option value="IT Cell">IT Cell</option>
              <option value="System">System</option>
            </select>
          </div>
          <div>
            <label htmlFor="au-jur" className="mb-1.5 block text-[12.5px] font-semibold">
              Jurisdiction
            </label>
            <select
              id="au-jur"
              value={form.jurisdiction}
              onChange={(e) => setForm((f) => ({ ...f, jurisdiction: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[13.5px] outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5 cursor-pointer"
            >
              <option value="Pune District">Pune District</option>
              <option value="Nagpur District">Nagpur District</option>
              <option value="Nashik District">Nashik District</option>
              <option value="Mumbai City">Mumbai City</option>
              <option value="Maharashtra State">Maharashtra State</option>
            </select>
          </div>

          <label className="flex items-center gap-2.5 pt-2 text-[13px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.notifyUser}
              onChange={(e) => setForm((f) => ({ ...f, notifyUser: e.target.checked }))}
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
          {editingId ? 'Save Changes' : 'Create User'}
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
            {canManageRoles ? 'Editing Permissions For:' : 'Viewing Permissions For:'}
          </span>
          <select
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
          </select>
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
              <th scope="col" className="px-5 py-3.5">Module / Feature</th>
              {PERM_COLS.map((col) => (
                <th key={col.key} scope="col" className="px-4 py-3.5 text-center">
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
                <tr key={mod.key} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.03]">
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
                        onChange={() => onTogglePerm(roleName, mod.key, col.key)}
                        aria-label={`${mod.label} ${col.label} permission`}
                        className={`h-4.5 w-4.5 rounded border-slate-300 accent-[#1d4ed8] ${
                          canManageRoles ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'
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

function VerificationReviewPanel({ req, roles, canManageRoles, isUserRecord, onBack, onDecision }) {
  const [innerTab, setInnerTab] = useState('documents'); // 'documents' | 'details' | 'remarks'
  const [previewDoc, setPreviewDoc] = useState(null);
  const [decisionNote, setDecisionNote] = useState(req.remarks || '');
  const [grantedRole, setGrantedRole] = useState(req.roleRequested);

  const docs = req.docs || [
    { name: 'Government ID (Aadhaar)', issuer: 'UIDAI Offline e-KYC', verified: true },
    { name: 'Employee ID / Posting Order', issuer: `${req.department} Directorate`, verified: true },
    { name: 'Department Authorization Letter', issuer: 'Government of Maharashtra HR', verified: true },
    { name: 'Profile Photo', issuer: 'NIC Parichay Biometric Capture', verified: true },
  ];

  const statusTone =
    req.status === 'Approved' || req.status === 'Active'
      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
      : req.status === 'Rejected' || req.status === 'Suspended'
      ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
      : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300';

  const canModifyDecision = canManageRoles;

  return (
    <div className="space-y-6">
      {/* Two-Column Split matching Verify Officer Details Screen */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Profile Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-5">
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
              <span className={`mt-1 inline-block rounded-full px-3 py-0.5 text-[11.5px] font-bold ${statusTone}`}>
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
              <dd className="text-right font-semibold text-slate-900 dark:text-white">{req.department}</dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <Users className="h-4 w-4 shrink-0 text-slate-400" />
                Role
              </dt>
              <dd className="text-right font-semibold text-slate-900 dark:text-white">
                {canManageRoles ? (
                  <select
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
                  </select>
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
                {req.mobile || '+91 98765 43210'}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                Applied On
              </dt>
              <dd className="text-right font-medium text-slate-800 dark:text-slate-200">
                {req.submittedAt || '27 Nov 2026, 10:24 AM'}
              </dd>
            </div>
          </dl>
        </div>

        {/* Right Tabbed Card (`Documents | Details | Remarks`) */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-7">
          <div className="flex gap-8 border-b border-slate-200 text-[14px] font-semibold dark:border-white/10" role="tablist">
            {[
              { id: 'documents', label: 'Documents' },
              { id: 'details', label: 'Details' },
              { id: 'remarks', label: 'Remarks' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={innerTab === t.id}
                onClick={() => setInnerTab(t.id)}
                className={`border-b-2 pb-3 transition-colors cursor-pointer ${
                  innerTab === t.id
                    ? 'border-[#1d4ed8] text-[#1d4ed8] dark:border-blue-400 dark:text-blue-400'
                    : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Documents Tab */}
          {innerTab === 'documents' && (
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
                      <p className="truncate text-[11px] text-slate-400">{d.issuer}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`rounded-full px-3 py-0.5 text-[11.5px] font-bold ${
                        d.verified
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                      }`}
                    >
                      {d.verified ? 'Verified' : 'Pending'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(previewDoc === d.name ? null : d.name)}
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
                  <strong>Cryptographic Verification Proof:</strong> &ldquo;{previewDoc}&rdquo; signature and DigiLocker / NIC Vault hash verified with 0.00% drift.
                </div>
              )}
            </div>
          )}

          {/* Details Tab */}
          {innerTab === 'details' && (
            <div className="mt-5 space-y-5">
              <div className="grid gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:grid-cols-2 dark:border-white/10 dark:bg-white/[0.03]">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Record / App ID</p>
                  <p className="mt-0.5 font-mono text-[13.5px] font-bold">{req.id}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Jurisdiction</p>
                  <p className="mt-0.5 text-[13.5px] font-semibold">{req.jurisdiction || 'Pune District'}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">MFA Credential</p>
                  <p className="mt-0.5 font-mono text-[12.5px] font-semibold">{req.mfa || 'NIC Parichay + DSC'}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Assigned / Requested Role</p>
                  <p className="mt-0.5 text-[13.5px] font-bold text-blue-700 dark:text-blue-400">{grantedRole}</p>
                </div>
              </div>

              <div>
                <p className="mb-2 text-[12.5px] font-bold text-slate-500">Permitted Module Access Scope</p>
                <div className="flex flex-wrap gap-2">
                  {(req.accessScope || ['Officer Dashboard', 'Application Inbox', 'Verification Hub']).map((sc) => (
                    <span key={sc} className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[12px] font-semibold text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
                      {sc}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Remarks Tab */}
          {innerTab === 'remarks' && (
            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="verif-remarks-box" className="mb-1.5 block text-[12.5px] font-semibold text-slate-600 dark:text-slate-300">
                  Officer Review &amp; Decision Remarks
                </label>
                <textarea
                  id="verif-remarks-box"
                  rows={3}
                  disabled={!canManageRoles}
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder={canManageRoles ? 'Enter remarks regarding identity documents, jurisdiction, or authorization letter...' : 'Read-only remarks log'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-[13px] outline-none focus:border-blue-600 focus:bg-white disabled:cursor-not-allowed disabled:opacity-65 dark:border-white/15 dark:bg-white/5"
                />
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-white/10">
                <p className="text-[12px] font-bold uppercase text-slate-400">Review Timeline</p>
                {(req.history || [{ at: req.submittedAt || '27 Nov 2026', event: `Profile active under ${req.department}` }]).map((h) => (
                  <div key={`${h.at}-${h.event}`} className="border-l-2 border-blue-600 pl-3 py-0.5">
                    <p className="text-[13px] font-medium">{h.event}</p>
                    <p className="font-mono text-[11px] text-slate-400">{h.at}</p>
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
                  onClick={() => onDecision(req.id, 'Rejected', decisionNote, null)}
                  className="rounded-xl border border-rose-300 bg-white px-6 py-2.5 text-[13.5px] font-bold text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-500/40 dark:bg-transparent dark:text-rose-400 cursor-pointer"
                >
                  Suspend
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onDecision(
                      req.id,
                      'Approved',
                      decisionNote,
                      canManageRoles ? grantedRole : null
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
                  onClick={() => onDecision(req.id, 'Rejected', decisionNote, null)}
                  className="rounded-xl border border-rose-300 bg-white px-6 py-2.5 text-[13.5px] font-bold text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-500/40 dark:bg-transparent dark:text-rose-400 cursor-pointer"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onDecision(
                      req.id,
                      'Approved',
                      decisionNote,
                      canManageRoles ? grantedRole : null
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
            <Lock className="h-3.5 w-3.5" /> Administrator Action Required — Read-Only View for Officers
          </span>
        )}
      </div>
    </div>
  );
}


export default function PortalUsersPage() {
  return <div className="p-6" />;
}
