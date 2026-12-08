import { useContext, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import CustomSelect from "../../components/CustomSelect";
import {
  User,
  Building2,
  ShieldCheck,
  History,
  Lock,
  Pencil,
  CheckCircle2,
  BadgeCheck,
  FileText,
  Clock,
  AlertTriangle,
  Search,
  ChevronLeft,
  ChevronRight,
  Download,
  Laptop,
  Tablet,
  Monitor,
  KeyRound,
  Camera,
  Check,
  Shield,
  ArrowUpRight,
  X,
  CreditCard,
  Mail,
  Phone,
  CheckSquare,
  Link2,
  FileSearch,
  FileBarChart2,
} from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { usePortalOps } from "../../context/PortalOpsContext";
import { downloadFile } from "../../services/portalOpsStore";
import {
  RadarChart,
  RadarGrid,
  RadarAxis,
  RadarLabels,
  RadarArea,
  Legend,
  LegendItemComponent,
  LegendMarker,
  LegendLabel,
  LegendValue,
  LegendProgress,
  AreaChart,
  Area,
  Grid,
  XAxis,
  ChartTooltip,
} from "../../components/ui/charts";
import { uploadProfilePhoto } from "../../utils/fileUpload.js";
import { UserAvatar } from "../../utils/userAvatar.jsx";

const PROFILE_TABS = [
  { id: "overview", label: "Overview", icon: User },
  { id: "official", label: "Official Details", icon: Building2 },
  { id: "access", label: "Access & Roles", icon: ShieldCheck },
  { id: "activity", label: "Activity Logs", icon: History },
  { id: "security", label: "Security", icon: Lock },
];

const VERIFICATION_TREND = [
  { label: "21 Nov", verified: 42 },
  { label: "22 Nov", verified: 56 },
  { label: "23 Nov", verified: 48 },
  { label: "24 Nov", verified: 78 },
  { label: "25 Nov", verified: 94 },
  { label: "26 Nov", verified: 128 },
  { label: "27 Nov", verified: 92 },
];

const VERIFICATION_RADAR_METRICS = [
  { key: "volume", label: "Volume" },
  { key: "sla", label: "SLA" },
  { key: "kyc", label: "e-KYC" },
  { key: "auth", label: "Integrity" },
  { key: "accuracy", label: "Accuracy" },
];

const SEEDED_ACTIVITY = [
  {
    id: "ACT-1",
    time: "27 Nov 2026, 10:24 AM",
    action: "Verified Application",
    module: "Verification Hub",
    ref: "APP-2026-9921",
    status: "Success",
  },
  {
    id: "ACT-2",
    time: "27 Nov 2026, 09:58 AM",
    action: "Viewed Documents",
    module: "Applications",
    ref: "APP-2026-9918",
    status: "Info",
  },
  {
    id: "ACT-3",
    time: "26 Nov 2026, 05:41 PM",
    action: "Approved Application",
    module: "Verification Hub",
    ref: "APP-2026-9904",
    status: "Success",
  },
  {
    id: "ACT-4",
    time: "26 Nov 2026, 03:12 PM",
    action: "Checked Eligibility",
    module: "Scheme Management",
    ref: "SCH-ELG-4832",
    status: "Success",
  },
  {
    id: "ACT-5",
    time: "25 Nov 2026, 11:07 AM",
    action: "Logged In",
    module: "System",
    ref: "—",
    status: "Info",
  },
];

const INITIAL_DEVICES = [
  {
    id: "dev-1",
    name: "MacBook Pro (macOS)",
    location: "Pune, India",
    timestamp: "27 Nov 2026, 10:24 AM",
    current: true,
    icon: "laptop",
  },
  {
    id: "dev-2",
    name: "Windows PC",
    location: "Pune, India",
    timestamp: "26 Nov 2026, 08:12 PM",
    current: false,
    icon: "desktop",
  },
  {
    id: "dev-3",
    name: "iPad Pro",
    location: "Mumbai, India",
    timestamp: "24 Nov 2026, 11:03 AM",
    current: false,
    icon: "tablet",
  },
];

export default function PortalProfilePage({ roleLabel = "Admin" }) {
  const { user, updateLocalUser } = useContext(AuthContext);
  const { ops, logCustomAudit, notify } = usePortalOps();

  const isAdmin = roleLabel === "Admin";
  const basePath = isAdmin ? "/admin" : "/officer";

  const [activeTab, setActiveTab] = useState("overview");
  const [editingProfile, setEditingProfile] = useState(false);

  const [profile, setProfile] = useState(() => ({
    fullName:
      user?.name || (isAdmin ? "Bhushan Kolte" : "Shri Rajeshwar Kulkarni"),
    roleTitle: isAdmin ? "System Administrator" : "Verifying Officer",
    department: "Ministry of Electronics & IT (MeitY)",
    employeeId: isAdmin ? "MEITY-ADM-1041" : "MEITY-VO-1043",
    badgeCode: isAdmin ? "ADM-10401" : "OFF-33492",
    gradeLevel: isAdmin ? "Level-11" : "Level-8",
    dateOfJoining: isAdmin ? "04 Jan 2020" : "12 Mar 2022",
    employmentType: "Government (Regular)",
    reportingTo: isAdmin
      ? "Joint Secretary (Digital Services)"
      : "Deputy Director (Digital Services)",
    officeRegion: isAdmin
      ? "Central Command · Mumbai Division, Maharashtra"
      : "Pune Division, Maharashtra",
    officeAddress: isAdmin
      ? "MeitY State Secretariat Complex, Nariman Point, Mumbai - 400021"
      : "MeitY Regional Office, Senapati Bapat Rd, Pune - 411016",
    workPhone: isAdmin ? "+91 22 2284 4100" : "+91 20 2567 3980",
    email:
      user?.email || (isAdmin ? "bhushan.kolte@nic.in" : "rajeshwar.k@nic.in"),
    mobile: isAdmin ? "+91 98201 44012" : "+91 98203 45120",
    dob: isAdmin ? "18 Aug 1984" : "14 Jan 1987",
    gender: "Male",
    status: "Active",
    avatar: user?.photoURL || "",
  }));

  const [draft, setDraft] = useState(profile);
  const photoInputRef = useRef(null);

  // Activity Log state
  const [actSearch, setActSearch] = useState("");
  const [actModule, setActModule] = useState("All Modules");
  const [actPeriod, setActPeriod] = useState("Last 30 Days");
  const [actPage, setActPage] = useState(1);

  // Security tab state
  const [twoFactorOtp, setTwoFactorOtp] = useState(true);
  const [showPwdForm, setShowPwdForm] = useState(false);
  const [pwdForm, setPwdForm] = useState({
    current: "",
    next: "",
    confirm: "",
  });
  const [lastChangedPwd, setLastChangedPwd] = useState("15 Nov 2026");
  const [devices, setDevices] = useState(INITIAL_DEVICES);
  const [manageDevicesOpen, setManageDevicesOpen] = useState(false);
  const [overviewPeriod, setOverviewPeriod] = useState("Last 7 Days");
  const [hoveredRadarIdx, setHoveredRadarIdx] = useState(null);

  const counts = useMemo(() => {
    const verified = ops.kycDocuments.filter(
      (d) => d.status === "Verified",
    ).length;
    const pending = ops.kycDocuments.filter(
      (d) => d.status === "Pending Review" || d.status === "Pending",
    ).length;
    const flagged = ops.kycDocuments.filter(
      (d) => d.status === "Flagged",
    ).length;

    const scale =
      overviewPeriod === "Last 30 Days"
        ? { v: 11240, p: 412, f: 118 }
        : overviewPeriod === "All Time"
          ? { v: 24890, p: 640, f: 195 }
          : { v: 2610, p: 165, f: 59 };

    const v = scale.v + verified;
    const p = scale.p + pending;
    const f = scale.f + flagged;
    const tot = v + p + f;

    return {
      appsTile: 322 + ops.applications.length,
      approvedTile:
        311 + ops.applications.filter((a) => a.status === "Approved").length,
      pendingTile:
        10 +
        ops.applications.filter(
          (a) => a.status === "Pending" || a.status === "In Review",
        ).length,
      flaggedTile: 3 + flagged,
      total: tot,
      verified: v,
      pending: p,
      flagged: f,
      vPct: ((v / tot) * 100).toFixed(1),
      pPct: ((p / tot) * 100).toFixed(1),
      fPct: ((f / tot) * 100).toFixed(1),
    };
  }, [ops.kycDocuments, ops.applications, overviewPeriod]);

  const statusLegendData = useMemo(
    () => [
      {
        label: "Verified",
        value: counts.verified,
        maxValue: counts.total,
        pct: counts.vPct,
        color: "#10b981",
      },
      {
        label: "Pending Review",
        value: counts.pending,
        maxValue: counts.total,
        pct: counts.pPct,
        color: "#f59e0b",
      },
      {
        label: "Flagged",
        value: counts.flagged,
        maxValue: counts.total,
        pct: counts.fPct,
        color: "#ef4444",
      },
    ],
    [counts],
  );

  const statusRadarData = useMemo(
    () => [
      {
        label: "Verified",
        color: "#10b981",
        values: { volume: 95, sla: 91, kyc: 96, auth: 94, accuracy: 93 },
      },
      {
        label: "Pending Review",
        color: "#f59e0b",
        values: { volume: 42, sla: 62, kyc: 70, auth: 66, accuracy: 74 },
      },
      {
        label: "Flagged",
        color: "#ef4444",
        values: { volume: 18, sla: 48, kyc: 36, auth: 28, accuracy: 40 },
      },
    ],
    [],
  );

  const combinedLogs = useMemo(() => {
    const liveLogs = (ops.auditLogs || []).map((l, idx) => ({
      id: `LIVE-${l.id || idx}`,
      time: l.timestamp || l.createdAt || "—",
      action: l.action || l.whatChanged || "Activity",
      module: l.target || l.module || "System",
      ref: l.id || "—",
      status:
        l.severity === "Warning"
          ? "Warning"
          : l.severity === "Auth"
            ? "Success"
            : "Info",
    }));
    return [...liveLogs, ...SEEDED_ACTIVITY];
  }, [ops.auditLogs]);

  const filteredLogs = useMemo(() => {
    const q = actSearch.trim().toLowerCase();
    return combinedLogs.filter((entry) => {
      if (actModule !== "All Modules" && entry.module !== actModule)
        return false;
      if (!q) return true;
      return (
        String(entry.action || "")
          .toLowerCase()
          .includes(q) ||
        String(entry.module || "")
          .toLowerCase()
          .includes(q) ||
        String(entry.ref || "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [combinedLogs, actModule, actSearch]);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const safePage = Math.min(actPage, totalPages);
  const visibleLogs = filteredLogs.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const startEdit = () => {
    setDraft(profile);
    setEditingProfile(true);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      notify("Image exceeds 5 MB limit", "amber");
      return;
    }
    try {
      const { url } = await uploadProfilePhoto(file);
      setDraft((d) => ({ ...d, avatar: url }));
      setProfile((p) => ({ ...p, avatar: url }));
      updateLocalUser?.({ photoURL: url });
      notify("Profile photo uploaded cleanly", "emerald");
    } catch (err) {
      notify(err?.message || "Failed to upload photo", "red");
    }
  };

  const saveProfileChanges = (e) => {
    e.preventDefault();
    if (!draft.fullName.trim() || !draft.email.trim() || !draft.mobile.trim())
      return;
    setProfile({ ...draft });
    setEditingProfile(false);
    logCustomAudit({
      actor: draft.fullName,
      action: "Updated Official Profile Details",
      target: "My Profile",
      severity: "Info",
    });
    notify("Profile updated cleanly", "emerald");
  };

  const handlePasswordChange = (e) => {
    e.preventDefault();
    if (
      !pwdForm.current ||
      pwdForm.next.length < 6 ||
      pwdForm.next !== pwdForm.confirm
    ) {
      notify(
        "Ensure new password is 6+ characters and matches confirmation",
        "amber",
      );
      return;
    }
    setPwdForm({ current: "", next: "", confirm: "" });
    setShowPwdForm(false);
    setLastChangedPwd("Today");
    logCustomAudit({
      actor: profile.fullName,
      action: "Updated Account Password",
      target: "Security",
      severity: "Auth",
    });
    notify("Account password updated securely", "emerald");
  };

  const handleRevokeDevice = (devId) => {
    setDevices((prev) => prev.filter((d) => d.id !== devId));
    logCustomAudit({
      actor: profile.fullName,
      action: "Revoked Device Login Session",
      target: "Security",
      severity: "Warning",
    });
    notify("Device session signed out", "amber");
  };

  const exportActivityLogs = () => {
    const headers = [
      "Date & Time",
      "Action",
      "Module",
      "Reference ID",
      "Status",
    ];
    const rows = filteredLogs.map((r) =>
      [r.time, r.action, r.module, r.ref, r.status]
        .map((v) => `"${v}"`)
        .join(","),
    );
    downloadFile(
      `praaman_${roleLabel.toLowerCase()}_activity_logs.csv`,
      [headers.join(","), ...rows].join("\n"),
      "text/csv;charset=utf-8",
    );
    notify("Personal activity log exported", "emerald");
  };

  const hierarchyLevels = [
    {
      title: "Admin",
      desc: "System Control & Role Assignment",
      active: isAdmin,
    },
    {
      title: "Department Officer",
      desc: "Scheme & Application Management",
      active: false,
    },
    {
      title: isAdmin ? "Verifying Officer" : "Verifying Officer (You)",
      desc: "Verification & Approvals",
      active: !isAdmin,
    },
    {
      title: "Field Officer",
      desc: "On-ground Verification",
      active: false,
    },
  ];

  const assignedPermissions = isAdmin
    ? [
        "Manage System Users & Roles",
        "Assign Officer Role Scopes",
        "Verify Applications",
        "Approve / Reject Applications",
        "Create & Modify Schemes",
        "View Citizen Records",
        "Data Transfer & DPDP Consents",
        "Audit Ledger & Security Policies",
      ]
    : [
        "Verify Applications",
        "Approve / Reject Applications",
        "Check Scheme Eligibility",
        "Access Documents & SHA-256",
        "View Citizen Records",
        "Create Schemes & Notices",
        "View Reports & Analytics",
        "Data Transfer (Read-Only)",
      ];

  const tabBreadcrumbLabel = editingProfile
    ? "Edit Profile"
    : PROFILE_TABS.find((t) => t.id === activeTab)?.label || "Overview";

  // Sub-view 6: Edit Profile Form matching Panel 6 cleanly
  if (editingProfile) {
    return (
      <div className="w-full space-y-6">
        <div>
          <p className="text-[12px] font-medium text-slate-400">
            My Profile &rsaquo;{" "}
            <span className="text-slate-600 dark:text-slate-300">
              Edit Profile
            </span>
          </p>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
            Edit Profile
          </h1>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
            Update your personal and contact information.
          </p>
        </div>

        <form
          onSubmit={saveProfileChanges}
          className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]"
        >
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            {/* Avatar Column */}
            <div className="flex flex-col items-center justify-center border-b border-slate-100 pb-6 md:col-span-4 md:border-r md:border-b-0 md:pr-6 md:pb-0 dark:border-white/10">
              <UserAvatar
                src={draft.avatar}
                name={draft.fullName}
                email={draft.email}
                alt={draft.fullName}
                className="h-32 w-32 text-[36px] ring-4 ring-slate-100 dark:ring-white/10"
              />
              <input
                ref={photoInputRef}
                type="file"
                accept="image/png,image/jpeg"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
              >
                <Camera className="h-4 w-4" /> Change Photo
              </button>
              <p className="mt-1.5 text-[11.5px] text-slate-400">
                JPG/PNG (Max 5 MB)
              </p>
            </div>

            {/* Form Inputs Column */}
            <div className="min-w-0 space-y-4 md:col-span-8">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ep-name"
                    className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="ep-name"
                    type="text"
                    required
                    value={draft.fullName}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, fullName: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-[13.5px] font-medium outline-none focus:border-blue-600 dark:border-white/15 dark:bg-white/5"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ep-email"
                    className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="ep-email"
                    type="email"
                    required
                    value={draft.email}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, email: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-[13.5px] font-medium outline-none focus:border-blue-600 dark:border-white/15 dark:bg-white/5"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="ep-mobile"
                    className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Mobile <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="ep-mobile"
                    type="text"
                    required
                    value={draft.mobile}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, mobile: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-[13.5px] font-medium outline-none focus:border-blue-600 dark:border-white/15 dark:bg-white/5"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ep-dob"
                    className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Date of Birth
                  </label>
                  <input
                    id="ep-dob"
                    type="text"
                    value={draft.dob}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, dob: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-[13.5px] font-medium outline-none focus:border-blue-600 dark:border-white/15 dark:bg-white/5"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ep-gender"
                    className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Gender
                  </label>
                  <CustomSelect
                    id="ep-gender"
                    value={draft.gender}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, gender: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[13.5px] font-medium outline-none focus:border-blue-600 dark:border-white/15 dark:bg-[#0b101d]"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </CustomSelect>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="rounded-xl border border-slate-200 bg-white px-5 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-transparent dark:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#0b2247] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#133266] dark:bg-blue-600 cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      {/* Page Header + Breadcrumb */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium text-slate-400">
            My Profile &rsaquo;{" "}
            <span className="text-slate-600 dark:text-slate-300">
              {tabBreadcrumbLabel}
            </span>
          </p>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
            {activeTab === "overview" ? "My Profile" : tabBreadcrumbLabel}
          </h1>
          <p className="mt-0.5 text-[13.5px] text-slate-500 dark:text-slate-400">
            {activeTab === "overview"
              ? "View and manage your official profile details."
              : activeTab === "official"
                ? "Your official and organizational information."
                : activeTab === "access"
                  ? "Your assigned role, permissions and system access."
                  : activeTab === "activity"
                    ? "A record of your recent activities on the portal."
                    : "Manage your account security, authentication and login devices."}
          </p>
        </div>

        <button
          type="button"
          onClick={startEdit}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0b2247] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#133266] dark:bg-blue-600 cursor-pointer"
        >
          <Pencil className="h-3.5 w-3.5" /> Edit Profile
        </button>
      </div>

      {/* Hero Profile Header Card + Sub-Navigation Tabs matching Panel 1 */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
        <div className="relative overflow-hidden bg-gradient-to-r from-[#eef5fc] via-[#f7fafe] to-[#e9f2fc] px-8 py-7 dark:from-white/[0.03] dark:via-[#0b101d] dark:to-white/[0.02]">
          <svg
            aria-hidden="true"
            viewBox="0 0 420 140"
            className="pointer-events-none absolute right-0 top-0 h-full w-auto opacity-65 dark:opacity-15"
            fill="none"
          >
            <path
              d="M120 120C210 120 260 65 420 68V140H120V120Z"
              fill="#dbeafe"
              fillOpacity="0.65"
            />
            <path
              d="M170 135C245 100 315 80 420 96V140H170V135Z"
              fill="#bfdbfe"
              fillOpacity="0.55"
            />
          </svg>
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-5">
              <div className="relative shrink-0">
                <UserAvatar
                  src={profile.avatar}
                  name={profile.fullName}
                  email={profile.email}
                  alt={profile.fullName}
                  className="h-24 w-24 text-[28px] ring-4 ring-white shadow-md dark:ring-white/15"
                />
                <span
                  aria-hidden="true"
                  className="absolute right-1 bottom-1 h-4.5 w-4.5 rounded-full border-[2.5px] border-white bg-emerald-500 dark:border-[#0b101d]"
                />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-[24px] font-bold tracking-tight text-slate-900 sm:text-[26px] dark:text-white">
                    {profile.fullName}
                  </h2>
                  <BadgeCheck
                    className="h-6 w-6 text-blue-600 dark:text-blue-400"
                    aria-label="Verified account"
                  />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[12.5px] font-bold text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
                    <ShieldCheck className="h-4 w-4" /> {profile.roleTitle}
                  </span>
                </div>
                <p className="mt-1.5 text-[14px] font-medium text-slate-600 dark:text-slate-400">
                  {profile.department}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-y-1.5 text-[13px] text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5 pr-4 font-mono font-semibold">
                    <CreditCard className="h-4 w-4 text-slate-400" />
                    {profile.badgeCode}
                  </span>
                  <span
                    className="hidden h-4 w-px bg-slate-300 sm:inline-block dark:bg-white/15"
                    aria-hidden="true"
                  />
                  <span className="inline-flex items-center gap-1.5 px-4 font-mono">
                    <Mail className="h-4 w-4 text-slate-400" />
                    {profile.email}
                  </span>
                  <span
                    className="hidden h-4 w-px bg-slate-300 sm:inline-block dark:bg-white/15"
                    aria-hidden="true"
                  />
                  <span className="inline-flex items-center gap-1.5 pl-4 font-mono">
                    <Phone className="h-4 w-4 text-slate-400" />
                    {profile.mobile}
                  </span>
                </div>
              </div>
            </div>

            <div className="relative inline-flex items-center">
              <CheckCircle2
                className={`pointer-events-none absolute left-3.5 h-4 w-4 ${
                  profile.status === "Active"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-amber-600"
                }`}
              />
              <CustomSelect
                value={profile.status}
                onChange={(e) => {
                  const nextStatus = e.target.value;
                  setProfile((p) => ({ ...p, status: nextStatus }));
                  notify(
                    `Duty availability updated to ${nextStatus}`,
                    "emerald",
                  );
                }}
                aria-label="Profile duty status"
                className="rounded-full border border-emerald-200 bg-emerald-50 py-2 pr-3.5 pl-9 text-[13px] font-bold text-emerald-700 outline-none dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 cursor-pointer"
              >
                <option value="Active">Active</option>
                <option value="On Duty">On Duty</option>
                <option value="In Review">In Review</option>
              </CustomSelect>
            </div>
          </div>
        </div>

        {/* Underline Tab Strip */}
        <div
          className="flex flex-wrap gap-4 border-t border-slate-200/80 px-8 pt-1.5 dark:border-white/10"
          role="tablist"
          aria-label="My Profile sections"
        >
          {PROFILE_TABS.map((t) => {
            const TabIcon = t.icon;
            const selected = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-3.5 text-[14px] font-semibold transition-colors cursor-pointer ${
                  selected
                    ? "border-[#1d4ed8] text-[#1d4ed8] dark:border-blue-400 dark:text-blue-400"
                    : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                <TabIcon className="h-4.5 w-4.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Tab 1: Overview (Personal Information + Official Assignment + Image 2 Donut Operational Snapshot & Quick Actions) */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Personal Information Card */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-white/10">
                <span className="inline-flex items-center gap-2 text-[15.5px] font-bold text-slate-900 dark:text-white">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                    <User className="h-4 w-4" />
                  </span>
                  Personal Information
                </span>
                <button
                  type="button"
                  onClick={startEdit}
                  className="text-[12px] font-semibold text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
                >
                  Edit &rsaquo;
                </button>
              </div>

              <dl className="mt-4 space-y-3.5 text-[13px]">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">
                    Full Name
                  </dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {profile.fullName}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">
                    Date of Birth
                  </dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {profile.dob}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Gender</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {profile.gender}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Email</dt>
                  <dd className="font-mono font-medium text-slate-800 dark:text-slate-200">
                    {profile.email}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Mobile</dt>
                  <dd className="font-mono font-medium text-slate-800 dark:text-slate-200">
                    {profile.mobile}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Official Assignment Card */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-white/10">
                <span className="inline-flex items-center gap-2 text-[15.5px] font-bold text-slate-900 dark:text-white">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                    <Building2 className="h-4 w-4" />
                  </span>
                  Official Assignment
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab("official")}
                  className="text-[12px] font-semibold text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
                >
                  Details &rsaquo;
                </button>
              </div>

              <dl className="mt-4 space-y-3.5 text-[13px]">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">
                    Ministry / Department
                  </dt>
                  <dd className="text-right font-semibold text-slate-900 dark:text-white">
                    MeitY
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">
                    Office / Region
                  </dt>
                  <dd className="text-right font-semibold text-slate-900 dark:text-white">
                    {profile.officeRegion}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">
                    Designation
                  </dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">
                    {profile.roleTitle}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">
                    Employee ID
                  </dt>
                  <dd className="font-mono font-bold text-slate-900 dark:text-white">
                    {profile.employeeId}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">
                    Reporting To
                  </dt>
                  <dd className="text-right font-semibold text-slate-900 dark:text-white">
                    {profile.reportingTo}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {/* Operational Snapshot matching Panel 7 + Image 2 Donut Graph */}
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                  <FileText className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-mono text-[22px] font-bold text-slate-900 dark:text-white">
                    {counts.appsTile}
                  </p>
                  <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                    Applications
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-mono text-[22px] font-bold text-slate-900 dark:text-white">
                    {counts.approvedTile}
                  </p>
                  <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                    Approved
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                  <Clock className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-mono text-[22px] font-bold text-slate-900 dark:text-white">
                    {counts.pendingTile}
                  </p>
                  <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                    Pending Review
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-mono text-[22px] font-bold text-slate-900 dark:text-white">
                    {counts.flaggedTile}
                  </p>
                  <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                    Flagged
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Verification Trend Area Chart */}
              <section className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-6">
                <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
                  Verification Trend
                </h3>
                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                  Daily verification clearances completed
                </p>
                <div className="mt-3 w-full">
                  <AreaChart
                    data={VERIFICATION_TREND}
                    xDataKey="label"
                    aspectRatio="2.45 / 1"
                    margin={{ top: 14, right: 14, bottom: 26, left: 36 }}
                  >
                    <Grid horizontal vertical={false} fadeHorizontal />
                    <Area
                      dataKey="verified"
                      label="Verifications"
                      fill="#2563eb"
                      fillOpacity={0.28}
                      strokeWidth={2.2}
                      curve="natural"
                      fadeEdges
                    />
                    <XAxis numTicks={7} />
                    <ChartTooltip
                      showCrosshair
                      valueFormatter={(v) => `${v} verified`}
                    />
                  </AreaChart>
                </div>
              </section>

              {/* Verification Overview replaced with composable RadarChart + synced Legend */}
              <section className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-6">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
                    Verification Overview
                  </h3>
                  <CustomSelect
                    value={overviewPeriod}
                    onChange={(e) => setOverviewPeriod(e.target.value)}
                    aria-label="Profile overview period"
                    className="rounded-lg border border-slate-200 bg-slate-50/70 py-1 pr-2.5 pl-2.5 text-[11.5px] font-semibold text-slate-700 outline-none dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
                  >
                    <option value="Last 7 Days">Last 7 Days</option>
                    <option value="Last 30 Days">Last 30 Days</option>
                    <option value="All Time">All Time</option>
                  </CustomSelect>
                </div>

                <div className="my-auto grid grid-cols-1 items-center gap-4 pt-4 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)]">
                  <div className="flex items-center justify-center">
                    <RadarChart
                      data={statusRadarData}
                      metrics={VERIFICATION_RADAR_METRICS}
                      size={268}
                      levels={5}
                      margin={48}
                      hoveredIndex={hoveredRadarIdx}
                      onHoverChange={setHoveredRadarIdx}
                    >
                      <RadarGrid showLabels />
                      <RadarAxis />
                      <RadarLabels offset={17} fontSize={11} interactive />
                      {statusRadarData.map((item, idx) => (
                        <RadarArea
                          key={item.label}
                          index={idx}
                          showPoints
                          showGlow
                        />
                      ))}
                    </RadarChart>
                  </div>

                  <div className="w-full min-w-0">
                    <Legend
                      items={statusLegendData}
                      hoveredIndex={hoveredRadarIdx}
                      onHoverChange={setHoveredRadarIdx}
                    >
                      <LegendItemComponent className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1 rounded-lg px-2 py-1 hover:bg-slate-50 dark:hover:bg-white/5">
                        <LegendMarker />
                        <LegendLabel className="text-[12.5px] font-medium text-slate-600 dark:text-slate-300" />
                        <LegendValue
                          showPercentage
                          className="font-mono text-[12.5px] font-bold text-slate-900 dark:text-white"
                          percentageClassName="font-mono text-[11px] font-semibold text-slate-400"
                        />
                        <div className="col-span-3 pl-4.5">
                          <LegendProgress height="h-1" />
                        </div>
                      </LegendItemComponent>
                    </Legend>
                  </div>
                </div>
              </section>
            </div>

            {/* Quick Actions Strip matching Panel 7 & uploaded Quick Actions image */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                Quick Actions
              </h3>
              <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Link
                  to={`${basePath}/verification`}
                  className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white px-4 py-4 text-center shadow-2xs transition-all hover:border-blue-300 hover:bg-blue-50/40 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-blue-500/40"
                >
                  <CheckSquare
                    className="h-5 w-5 text-[#0b4d8c] dark:text-blue-400"
                    strokeWidth={1.85}
                  />
                  <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
                    Verify Application
                  </span>
                </Link>
                <Link
                  to={`${basePath}/schemes`}
                  className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white px-4 py-4 text-center shadow-2xs transition-all hover:border-blue-300 hover:bg-blue-50/40 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-blue-500/40"
                >
                  <Link2
                    className="h-5 w-5 text-[#0b4d8c] dark:text-blue-400"
                    strokeWidth={1.85}
                  />
                  <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
                    Check Eligibility
                  </span>
                </Link>
                <Link
                  to={`${basePath}/citizens`}
                  className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white px-4 py-4 text-center shadow-2xs transition-all hover:border-blue-300 hover:bg-blue-50/40 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-blue-500/40"
                >
                  <FileSearch
                    className="h-5 w-5 text-[#0b4d8c] dark:text-blue-400"
                    strokeWidth={1.85}
                  />
                  <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
                    View Records
                  </span>
                </Link>
                <Link
                  to={`${basePath}/reports`}
                  className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white px-4 py-4 text-center shadow-2xs transition-all hover:border-blue-300 hover:bg-blue-50/40 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-blue-500/40"
                >
                  <FileBarChart2
                    className="h-5 w-5 text-[#0b4d8c] dark:text-blue-400"
                    strokeWidth={1.85}
                  />
                  <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
                    Generate Report
                  </span>
                </Link>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Tab 2: Official Details (Panel 2) */}
      {activeTab === "official" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5 dark:border-white/10">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
                Employment Details
              </h2>
            </div>

            <dl className="mt-4 space-y-4 text-[13.5px]">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">
                  Employee ID
                </dt>
                <dd className="font-mono font-bold text-slate-900 dark:text-white">
                  {profile.employeeId}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">
                  Designation
                </dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {profile.roleTitle}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">
                  Grade Level
                </dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {profile.gradeLevel}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">
                  Date of Joining
                </dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {profile.dateOfJoining}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">
                  Employment Type
                </dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {profile.employmentType}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">
                  Reporting To
                </dt>
                <dd className="text-right font-semibold text-slate-900 dark:text-white">
                  {profile.reportingTo}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5 dark:border-white/10">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                <Building2 className="h-4 w-4" />
              </span>
              <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
                Posting &amp; Location
              </h2>
            </div>

            <dl className="mt-4 space-y-4 text-[13.5px]">
              <div className="flex items-start justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">
                  Ministry / Department
                </dt>
                <dd className="text-right font-semibold text-slate-900 dark:text-white">
                  {profile.department}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">
                  Office / Region
                </dt>
                <dd className="text-right font-semibold text-slate-900 dark:text-white">
                  {profile.officeRegion}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">
                  Office Address
                </dt>
                <dd className="max-w-xs text-right font-medium text-slate-800 dark:text-slate-200">
                  {profile.officeAddress}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">
                  Work Phone
                </dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-white">
                  {profile.workPhone}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">
                  Official Email
                </dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-white">
                  {profile.email}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {/* Tab 3: Access & Roles (Panel 3) */}
      {activeTab === "access" && (
        <div className="space-y-6">
          {!isAdmin && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-[13px] font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
              Officer Role Scope: You may inspect your role hierarchy and
              permissions below. Role modification is strictly managed by System
              Administrators.
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* My Role Card */}
            <section className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-[16px] font-bold text-slate-900 dark:text-white">
                    <Shield className="h-4.5 w-4.5 text-blue-600" /> My Role
                  </h2>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-0.5 text-[11.5px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{" "}
                    Active
                  </span>
                </div>

                <div className="mt-4 flex items-start gap-4 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                    <ShieldCheck className="h-6 w-6" />
                  </span>
                  <div>
                    <p className="text-[17px] font-bold text-slate-900 dark:text-white">
                      {profile.roleTitle}
                    </p>
                    <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-300">
                      {isAdmin
                        ? "Full governance access across users, role assignments, system policies, welfare schemes, and security audits."
                        : "Application & document verification, eligibility checks, approvals/revocations, and scheme notifications."}
                    </p>
                  </div>
                </div>
              </div>

              {isAdmin && (
                <div className="mt-4 flex justify-end">
                  <Link
                    to="/admin/users"
                    className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-blue-700 hover:underline dark:text-blue-400"
                  >
                    Manage All System Roles{" "}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </section>

            {/* Role Hierarchy Card */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
              <h2 className="flex items-center gap-2 text-[16px] font-bold text-slate-900 dark:text-white">
                <LayersIconBadge /> Role Hierarchy
              </h2>

              <div className="mt-4 space-y-3 border-l-2 border-slate-200 pl-4 dark:border-white/15">
                {hierarchyLevels.map((lvl) => (
                  <div
                    key={lvl.title}
                    className="relative flex items-start gap-3"
                  >
                    <span
                      className={`mt-1.5 -ml-[23px] h-3 w-3 shrink-0 rounded-full border-2 ${
                        lvl.active
                          ? "border-blue-600 bg-blue-600 ring-4 ring-blue-100 dark:ring-blue-500/20"
                          : "border-slate-300 bg-white dark:border-slate-600 dark:bg-[#0b101d]"
                      }`}
                    />
                    <div>
                      <p
                        className={`text-[13.5px] font-bold ${
                          lvl.active
                            ? "text-blue-700 dark:text-blue-400"
                            : "text-slate-800 dark:text-slate-200"
                        }`}
                      >
                        {lvl.title}
                      </p>
                      <p className="text-[12px] text-slate-500 dark:text-slate-400">
                        ({lvl.desc})
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Assigned Permissions Grid */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
            <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
              Assigned Permissions
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {assignedPermissions.map((perm) => (
                <div
                  key={perm}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-[12.5px] font-semibold text-slate-800 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate">{perm}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Tab 4: Activity Logs (Panel 4) */}
      {activeTab === "activity" && (
        <section className="rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-white/10">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={actSearch}
                onChange={(e) => {
                  setActSearch(e.target.value);
                  setActPage(1);
                }}
                placeholder="Search by action, application ID..."
                aria-label="Search activity logs"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-[12.5px] text-slate-700 outline-none focus:border-blue-500 focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <CustomSelect
                value={actModule}
                onChange={(e) => {
                  setActModule(e.target.value);
                  setActPage(1);
                }}
                aria-label="Filter activity by module"
                className="rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-3 text-[12.5px] font-semibold text-slate-700 outline-none dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-200 cursor-pointer"
              >
                <option value="All Modules">All Modules</option>
                <option value="Verification Hub">Verification Hub</option>
                <option value="Applications">Applications</option>
                <option value="Scheme Management">Scheme Management</option>
                <option value="System">System</option>
              </CustomSelect>

              <CustomSelect
                value={actPeriod}
                onChange={(e) => setActPeriod(e.target.value)}
                aria-label="Filter activity timeframe"
                className="rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-3 text-[12.5px] font-semibold text-slate-700 outline-none dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-200 cursor-pointer"
              >
                <option value="Last 30 Days">Last 30 Days</option>
                <option value="Last 7 Days">Last 7 Days</option>
              </CustomSelect>

              <button
                type="button"
                onClick={exportActivityLogs}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Export
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[12px] font-semibold text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300">
                  <th scope="col" className="px-5 py-3">
                    Date &amp; Time
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Action
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Module
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Reference ID
                  </th>
                  <th scope="col" className="px-5 py-3 text-right">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                {visibleLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-white/[0.02]"
                  >
                    <td className="px-5 py-3.5 font-mono text-[12px] text-slate-600 dark:text-slate-300">
                      {log.time}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-white">
                      {log.action}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                      {log.module}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[12px] text-blue-700 dark:text-blue-400">
                      {log.ref}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                          log.status === "Success"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : log.status === "Warning"
                              ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                              : "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 px-5 py-3.5 text-[12px] text-slate-500 dark:border-white/10 dark:text-slate-400">
            <span>
              Showing {(safePage - 1) * pageSize + 1}–
              {Math.min(filteredLogs.length, safePage * pageSize)} of{" "}
              {filteredLogs.length} entries
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setActPage((p) => Math.max(1, p - 1))}
                aria-label="Previous logs page"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 disabled:opacity-40 dark:border-white/15 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                (pNum) => (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => setActPage(pNum)}
                    className={`h-7 min-w-[28px] rounded-lg px-2 font-mono text-[12px] font-bold cursor-pointer ${
                      pNum === safePage
                        ? "bg-[#0b2247] text-white dark:bg-blue-600"
                        : "border border-slate-200 text-slate-600 dark:border-white/15 dark:text-slate-300"
                    }`}
                  >
                    {pNum}
                  </button>
                ),
              )}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setActPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Next logs page"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 disabled:opacity-40 dark:border-white/15 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Tab 5: Security (Panel 5) */}
      {activeTab === "security" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Security Controls */}
          <div className="space-y-4 lg:col-span-6">
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200">
                    <KeyRound className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <p className="text-[14.5px] font-bold text-slate-900 dark:text-white">
                      Password
                    </p>
                    <p className="text-[12px] text-slate-500 dark:text-slate-400">
                      Last changed: {lastChangedPwd}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPwdForm((v) => !v)}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
                >
                  {showPwdForm ? "Close" : "Change Password"}
                </button>
              </div>

              {showPwdForm && (
                <form
                  onSubmit={handlePasswordChange}
                  className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-white/10"
                >
                  <input
                    type="password"
                    required
                    value={pwdForm.current}
                    onChange={(e) =>
                      setPwdForm((p) => ({ ...p, current: e.target.value }))
                    }
                    placeholder="Current Password"
                    aria-label="Current Password"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] outline-none focus:border-blue-600 dark:border-white/15 dark:bg-white/5"
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="password"
                      required
                      value={pwdForm.next}
                      onChange={(e) =>
                        setPwdForm((p) => ({ ...p, next: e.target.value }))
                      }
                      placeholder="New Password"
                      aria-label="New Password"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] outline-none focus:border-blue-600 dark:border-white/15 dark:bg-white/5"
                    />
                    <input
                      type="password"
                      required
                      value={pwdForm.confirm}
                      onChange={(e) =>
                        setPwdForm((p) => ({ ...p, confirm: e.target.value }))
                      }
                      placeholder="Confirm Password"
                      aria-label="Confirm Password"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] outline-none focus:border-blue-600 dark:border-white/15 dark:bg-white/5"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="rounded-xl bg-[#0b2247] px-4 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#133266] dark:bg-blue-600 cursor-pointer"
                    >
                      Save New Password
                    </button>
                  </div>
                </form>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[14.5px] font-bold text-slate-900 dark:text-white">
                      Two-Factor Authentication (OTP)
                    </p>
                    <p className="text-[12px] text-slate-500 dark:text-slate-400">
                      Add an extra layer of security to your account.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={twoFactorOtp}
                  aria-label="Toggle Two-Factor Authentication"
                  onClick={() => {
                    const next = !twoFactorOtp;
                    setTwoFactorOtp(next);
                    notify(
                      `Two-Factor OTP ${next ? "enabled" : "disabled"}`,
                      next ? "emerald" : "amber",
                    );
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    twoFactorOtp
                      ? "bg-emerald-500"
                      : "bg-slate-300 dark:bg-slate-700"
                  }`}
                >
                  <span
                    className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
                      twoFactorOtp ? "translate-x-5.5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                    <Laptop className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[14.5px] font-bold text-slate-900 dark:text-white">
                      Login Devices
                    </p>
                    <p className="text-[12px] text-slate-500 dark:text-slate-400">
                      {devices.length} active devices
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setManageDevicesOpen((v) => !v)}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
                >
                  {manageDevicesOpen ? "Done" : "Manage Devices"}
                </button>
              </div>
            </section>
          </div>

          {/* Right Recent Login Activity */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-6">
            <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
              Recent Login Activity
            </h2>
            <div className="mt-4 divide-y divide-slate-200/70 dark:divide-white/10">
              {devices.map((dev) => {
                const DevIcon =
                  dev.icon === "desktop"
                    ? Monitor
                    : dev.icon === "tablet"
                      ? Tablet
                      : Laptop;
                return (
                  <div
                    key={dev.id}
                    className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300">
                        <DevIcon className="h-4.5 w-4.5" />
                      </span>
                      <div>
                        <p className="text-[13.5px] font-bold text-slate-900 dark:text-white">
                          {dev.name}
                        </p>
                        <p className="text-[12px] text-slate-500 dark:text-slate-400">
                          {dev.location}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {dev.timestamp}
                        </p>
                      </div>
                    </div>

                    {dev.current ? (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        Current
                      </span>
                    ) : (
                      manageDevicesOpen && (
                        <button
                          type="button"
                          onClick={() => handleRevokeDevice(dev.id)}
                          aria-label={`Sign out ${dev.name}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 cursor-pointer"
                        >
                          <X className="h-3 w-3" /> Sign Out
                        </button>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function LayersIconBadge() {
  return <Shield className="h-4.5 w-4.5 text-blue-600" aria-hidden="true" />;
}
