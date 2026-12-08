import { useContext, useEffect, useMemo, useState } from "react";
import CustomSelect from "../../components/CustomSelect";
import {
  ArrowLeftRight,
  ShieldCheck,
  ShieldOff,
  Lock,
  CheckCircle2,
  Copy,
  Check,
  AlertTriangle,
  Clock,
  Calendar,
  Filter,
  Search,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  Zap,
  Files,
  X,
  RefreshCw,
  Server,
  Plus,
  Send,
  RotateCcw,
  ShieldAlert,
  Cpu,
  Ban,
} from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { usePortalOps } from "../../context/PortalOpsContext";
import {
  LINKED_DEPARTMENTS,
  MIDDLEWARE_SCOPES,
  exportLegacyCsv,
  importLegacyRecords,
} from "../../services/middlewareApi";
import { AreaSparkline, useSparklineHover } from "../../components/ui/charts";
import praamanIcon from "../../assets/praaman-icon.png";
import indiaEmblem from "../../assets/emblem-of-india.svg";

function AadhaarSvgIcon({ className = "h-6 w-7" }) {
  return (
    <svg
      viewBox="0 0 42 30"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <g stroke="#f59e0b" strokeWidth="1.6" strokeLinecap="round">
        <path
          d="M9 17c0-6.6 5.4-12 12-12s12 5.4 12 12"
          strokeDasharray="1.8 2.2"
        />
      </g>
      <path
        d="M12.5 17a8.5 8.5 0 0 1 17 0"
        stroke="#dc2626"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M15.3 17a5.7 5.7 0 0 1 11.4 0"
        stroke="#dc2626"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M18 17a3 3 0 0 1 6 0"
        stroke="#ea580c"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="21" cy="17" r="1.4" fill="#dc2626" />
      <text
        x="21"
        y="25.5"
        textAnchor="middle"
        fontSize="5.4"
        fontWeight="800"
        letterSpacing="0.4"
        fill="#dc2626"
        fontFamily="system-ui, sans-serif"
      >
        AADHAAR
      </text>
    </svg>
  );
}

function MoHFWHeartSvgIcon({ className = "h-5 w-5" }) {
  return (
    <svg
      viewBox="0 0 28 28"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M14 23.2s-8.2-5-8.2-11.1c0-3.1 2.4-5.5 5.4-5.5 1.7 0 3.2.8 4 2 .8-1.2 2.3-2 4-2 3 0 5.4 2.4 5.4 5.5 0 6.1-8.2 11.1-8.2 11.1h-2.4z"
        stroke="#0284c7"
        strokeWidth="2"
        strokeLinejoin="round"
        fill="#e0f2fe"
      />
      <path
        d="M7.8 13.4h3l1.5-2.6 2 4.8 1.7-2.8 1.4 1.2h2.8"
        stroke="#0369a1"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MoSPWelfareSvgIcon({ className = "h-5 w-5" }) {
  return (
    <svg
      viewBox="0 0 28 28"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="14"
        cy="9.5"
        r="2.7"
        stroke="#d97706"
        strokeWidth="1.8"
        fill="#fef3c7"
      />
      <circle cx="7.8" cy="12" r="2.1" stroke="#f59e0b" strokeWidth="1.6" />
      <circle cx="20.2" cy="12" r="2.1" stroke="#f59e0b" strokeWidth="1.6" />
      <path
        d="M9.4 20.5c0-2.5 2.1-4.3 4.6-4.3s4.6 1.8 4.6 4.3"
        stroke="#d97706"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M4.5 20.2c0-1.9 1.5-3.2 3.3-3.2.8 0 1.5.3 2.1.7M23.5 20.2c0-1.9-1.5-3.2-3.3-3.2-.8 0-1.5.3-2.1.7"
        stroke="#f59e0b"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function DepartmentLogo({
  targetName,
  boxClassName = "h-9 w-9",
  iconScale = "md",
}) {
  const lower = String(targetName || "").toLowerCase();
  const sz =
    iconScale === "lg"
      ? "h-10 w-10"
      : iconScale === "sm"
        ? "h-4.5 w-4.5"
        : "h-5 w-5";
  const uidaiSz =
    iconScale === "lg"
      ? "h-9 w-11"
      : iconScale === "sm"
        ? "h-4.5 w-5.5"
        : "h-5 w-6";

  if (lower.includes("uidai") || lower.includes("aadhaar")) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-amber-200/80 bg-amber-50/80 dark:border-amber-500/30 dark:bg-amber-500/10 ${boxClassName}`}
      >
        <AadhaarSvgIcon className={uidaiSz} />
      </span>
    );
  }
  if (lower.includes("mohfw") || lower.includes("health")) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-sky-200/80 bg-sky-50/85 dark:border-sky-500/30 dark:bg-sky-500/10 ${boxClassName}`}
      >
        <MoHFWHeartSvgIcon className={sz} />
      </span>
    );
  }
  if (lower.includes("mosp") || lower.includes("welfare")) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-amber-200/80 bg-amber-50/85 dark:border-amber-500/30 dark:bg-amber-500/10 ${boxClassName}`}
      >
        <MoSPWelfareSvgIcon className={sz} />
      </span>
    );
  }
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 dark:border-white/15 dark:bg-white/10 ${boxClassName}`}
    >
      <img
        src={indiaEmblem}
        alt=""
        aria-hidden="true"
        className={`${iconScale === "lg" ? "h-10 w-10" : "h-5 w-5"} object-contain opacity-85 grayscale contrast-125 dark:invert`}
      />
    </span>
  );
}

function SignalBars({ latencyMs = 30 }) {
  const bars = latencyMs <= 34 ? 4 : latencyMs <= 44 ? 3 : 2;
  return (
    <span className="inline-flex items-end gap-[2px]" aria-hidden="true">
      {[1, 2, 3, 4].map((lvl) => (
        <span
          key={lvl}
          style={{ height: `${lvl * 3 + 2}px` }}
          className={`w-[2.5px] rounded-full transition-colors ${
            lvl <= bars ? "bg-emerald-500" : "bg-slate-200 dark:bg-white/15"
          }`}
        />
      ))}
    </span>
  );
}

function getDeptShortCode(name = "") {
  const lower = name.toLowerCase();
  if (lower.includes("uidai")) return "UIDAI";
  if (lower.includes("mohfw")) return "MoHFW";
  if (lower.includes("mosp")) return "MoSP";
  if (lower.includes("state db") || lower.includes("mahaonline"))
    return "MH-DB";
  return "GOV-API";
}

import { getUserInitials } from "../../utils/userAvatar.jsx";

function getInitials(name = "") {
  return getUserInitials(name);
}

const AVATAR_TONES = [
  "bg-indigo-100 text-indigo-700 ring-1 ring-indigo-200/70 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-500/30",
  "bg-rose-100 text-rose-700 ring-1 ring-rose-200/70 dark:bg-rose-500/20 dark:text-rose-300 dark:ring-rose-500/30",
  "bg-sky-100 text-sky-700 ring-1 ring-sky-200/70 dark:bg-sky-500/20 dark:text-sky-300 dark:ring-sky-500/30",
  "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-500/30",
  "bg-amber-100 text-amber-700 ring-1 ring-amber-200/70 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-500/30",
];

function CitizenInitialBadge({ name, index }) {
  const tone = AVATAR_TONES[index % AVATAR_TONES.length];
  return (
    <span
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11.5px] font-bold ${tone}`}
    >
      {getInitials(name)}
    </span>
  );
}

function TransferStatusBadge({ status }) {
  const normalized = status === "Active" ? "Completed" : status;

  if (normalized === "Completed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" /> Completed
      </span>
    );
  }
  if (normalized === "In Progress") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
        </span>
        In Progress
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200/80 bg-rose-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
      {normalized === "Revoked" ? (
        <ShieldOff className="h-3.5 w-3.5" />
      ) : (
        <AlertTriangle className="h-3.5 w-3.5" />
      )}
      {normalized}
    </span>
  );
}

const SPARK_TOTAL = [
  { day: "Nov 20", value: 132, display: "132", unit: "transfers" },
  { day: "Nov 21", value: 146, display: "146", unit: "transfers" },
  { day: "Nov 22", value: 158, display: "158", unit: "transfers" },
  { day: "Nov 23", value: 151, display: "151", unit: "transfers" },
  { day: "Nov 24", value: 179, display: "179", unit: "transfers" },
  { day: "Nov 25", value: 192, display: "192", unit: "transfers" },
  { day: "Nov 26", value: 204, display: "204", unit: "transfers" },
  { day: "Nov 27", value: 196, display: "196", unit: "transfers" },
];

const SPARK_SUCCESS = [
  { day: "Nov 20", value: 126, display: "126", unit: "verified" },
  { day: "Nov 21", value: 139, display: "139", unit: "verified" },
  { day: "Nov 22", value: 152, display: "152", unit: "verified" },
  { day: "Nov 23", value: 146, display: "146", unit: "verified" },
  { day: "Nov 24", value: 174, display: "174", unit: "verified" },
  { day: "Nov 25", value: 187, display: "187", unit: "verified" },
  { day: "Nov 26", value: 199, display: "199", unit: "verified" },
  { day: "Nov 27", value: 191, display: "191", unit: "verified" },
];

const SPARK_FAILED = [
  { day: "Nov 20", value: 6, display: "6", unit: "blocked" },
  { day: "Nov 21", value: 4.5, display: "5", unit: "blocked" },
  { day: "Nov 22", value: 5.2, display: "5", unit: "blocked" },
  { day: "Nov 23", value: 3.4, display: "3", unit: "blocked" },
  { day: "Nov 24", value: 4.8, display: "5", unit: "blocked" },
  { day: "Nov 25", value: 3.9, display: "4", unit: "blocked" },
  { day: "Nov 26", value: 4.6, display: "5", unit: "blocked" },
  { day: "Nov 27", value: 4.1, display: "4", unit: "blocked" },
];

const SPARK_LATENCY = [
  { day: "Nov 20", value: 17.4, display: "17.4 s", unit: "" },
  { day: "Nov 21", value: 16.9, display: "16.9 s", unit: "" },
  { day: "Nov 22", value: 16.2, display: "16.2 s", unit: "" },
  { day: "Nov 23", value: 15.6, display: "15.6 s", unit: "" },
  { day: "Nov 24", value: 15.0, display: "15.0 s", unit: "" },
  { day: "Nov 25", value: 14.4, display: "14.4 s", unit: "" },
  { day: "Nov 26", value: 14.0, display: "14.0 s", unit: "" },
  { day: "Nov 27", value: 13.8, display: "13.8 s", unit: "" },
];

function TransferKpiCard({
  icon: CardIcon,
  iconClass,
  glowClass,
  value,
  label,
  delta,
  deltaPositive,
  sparkColor,
  sparkData,
}) {
  const { datum, isHovering, sparklineProps } = useSparklineHover();

  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-white ${glowClass} p-4.5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-[#0b101d] dark:bg-none`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${iconClass}`}
          >
            <CardIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="flex items-baseline gap-1.5 font-mono text-[22px] leading-tight font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
              <span>{isHovering && datum ? datum.display : value}</span>
              {isHovering && datum?.unit && (
                <span className="font-sans text-[12px] font-semibold tracking-normal text-slate-500 dark:text-slate-400">
                  {datum.unit}
                </span>
              )}
            </p>
            <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
              {isHovering && datum ? `${label} · ${datum.day}` : label}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
            deltaPositive
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
              : "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400"
          }`}
        >
          {delta}
        </span>
      </div>

      <div className="mt-3 w-full" aria-hidden="true">
        <AreaSparkline
          data={sparkData}
          dataKey="value"
          color={sparkColor}
          height={32}
          strokeWidth={1.9}
          fill="gradient"
          fillOpacity={0.26}
          curve="natural"
          padding={{ top: 4, right: 2, bottom: 3, left: 2 }}
          fadeEdges={{ left: 16, right: 16 }}
          {...sparklineProps}
        />
      </div>
    </div>
  );
}

const VAULT_SOURCE_SHARDS = [
  {
    id: "shard-id",
    label: "Identity Vault",
    sample: "fullName · dob",
    y: 21,
    blocked: false,
    color: "#38bdf8",
  },
  {
    id: "shard-kyc",
    label: "e-KYC Token",
    sample: "aadhaarLast4",
    y: 63,
    blocked: false,
    color: "#60a5fa",
  },
  {
    id: "shard-fam",
    label: "Family Graph",
    sample: "familyTree · age",
    y: 107,
    blocked: false,
    color: "#2dd4bf",
  },
  {
    id: "shard-pii",
    label: "Restricted PII",
    sample: "bank · biometric",
    y: 150,
    blocked: true,
    color: "#fb7185",
  },
];

const MINISTRY_PAYLOAD_PREVIEWS = {
  "DEPT-01": {
    code: "UIDAI",
    scope:
      '{ "name": "R. Patil", "aadhaarLast4": "3921", "dob": "1958-04-12" }',
    masked: "bankAccount · biometric · irisScan",
  },
  "DEPT-02": {
    code: "MoHFW",
    scope: '{ "name": "S. Deshmukh", "bplCategory": "AAY", "familyTree": 4 }',
    masked: "income · bankAccount · education",
  },
  "DEPT-03": {
    code: "MoSP",
    scope:
      '{ "name": "V. Kulkarni", "ageProof": true, "ifscMasked": "SBIN••041" }',
    masked: "medicalHistory · casteCertificate",
  },
  "DEPT-04": {
    code: "MH-DB",
    scope: '{ "name": "N. More", "district": "Pune", "rationTier": "PHH" }',
    masked: "bankAccount · biometric · aadhaarFull",
  },
};

const TARGET_ENDPOINT_Y = [21, 63, 107, 150];

function CrypMeshVisualizer({
  departments,
  selectedDeptId,
  onSelectDept,
  onOpenNewTransfer,
  notify,
}) {
  const [attackPulse, setAttackPulse] = useState(false);
  const [cipherTag, setCipherTag] = useState("0x9f4a·cbb1·c320");
  const [blockedCount, setBlockedCount] = useState(32);

  const activeDept = useMemo(
    () => departments.find((d) => d.id === selectedDeptId) || departments[0],
    [departments, selectedDeptId],
  );

  const triggerCipherScramble = (seedLabel = "sig") => {
    const alphabet = "0123456789abcdef";
    let ticks = 0;
    const timer = setInterval(() => {
      ticks += 1;
      const hex = () =>
        Array.from(
          { length: 4 },
          (_, k) => alphabet[(ticks * 7 + k * 3 + seedLabel.length) % 16],
        ).join("");
      setCipherTag(`0x${hex()}·${hex()}·${hex()}`);
      if (ticks >= 7) {
        clearInterval(timer);
      }
    }, 38);
  };

  const handleLeakDefenseTest = () => {
    setAttackPulse(true);
    setBlockedCount((c) => c + 1);
    triggerCipherScramble("deflect");
    notify(
      "Zero-Leakage Firewall deflected unconsented bankAccount & biometric probe (0 bytes leaked)",
      "emerald",
    );
    setTimeout(() => setAttackPulse(false), 1200);
  };

  const activePreview =
    MINISTRY_PAYLOAD_PREVIEWS[activeDept?.id] ||
    MINISTRY_PAYLOAD_PREVIEWS["DEPT-01"];

  return (
    <section className="relative flex min-h-[304px] flex-col justify-between overflow-hidden rounded-2xl border border-[#1a2b52] bg-[radial-gradient(ellipse_at_center,#102657_0%,#08142e_56%,#040917_100%)] p-5 text-white shadow-[0_20px_48px_-16px_rgba(6,16,42,0.55)] lg:col-span-7">
      {/* Subtle Blueprint Grid + Ambient Aurora */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.22]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(56,189,248,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.16) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 left-1/2 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-colors duration-500 ${
          attackPulse ? "bg-rose-500/30" : "bg-emerald-500/20"
        }`}
      />

      {/* Top Tactical HUD Strip */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 font-mono text-[10.5px] font-bold tracking-wider text-emerald-300 backdrop-blur-sm">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-85" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            CRYP-MESH · ZERO-TRUST DPDP
          </span>

          <span className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[10.5px] text-sky-200/80 sm:inline-flex">
            <Cpu className="h-3 w-3 text-sky-400" /> {blockedCount} Probes
            Neutralized
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLeakDefenseTest}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 transition hover:border-rose-400/60 hover:bg-rose-500/25 cursor-pointer"
          >
            <ShieldAlert className="h-3 w-3 text-rose-400" />
            Test Leak Block
          </button>

          <button
            type="button"
            onClick={() => {
              triggerCipherScramble("tx");
              onOpenNewTransfer();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/20 px-2.5 py-1 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/30 cursor-pointer"
          >
            <Zap className="h-3 w-3 text-sky-300" />
            Dispatch Scoped TX
          </button>
        </div>
      </div>

      {/* Interactive Orbital CrypMesh SVG + HTML Floating Nodes */}
      <div className="relative z-10 my-2 grid grid-cols-2 items-stretch gap-2 sm:flex sm:items-center sm:justify-between">
        {/* Left Vault Shards Column */}
        <div className="z-10 flex min-w-0 flex-col gap-1.5 sm:w-[152px] sm:shrink-0">
          {VAULT_SOURCE_SHARDS.map((shard) => (
            <div
              key={shard.id}
              className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 backdrop-blur-md transition ${
                shard.blocked
                  ? attackPulse
                    ? "border-rose-400/80 bg-rose-950/60 shadow-[0_0_16px_rgba(244,63,94,0.45)]"
                    : "border-rose-500/30 bg-rose-950/35"
                  : "border-white/12 bg-white/[0.06] hover:border-sky-400/45"
              }`}
            >
              <div className="min-w-0">
                <p className="truncate text-[10.5px] font-bold text-white/95">
                  {shard.label}
                </p>
                <p
                  className={`truncate font-mono text-[9.5px] ${shard.blocked ? "text-rose-300 line-through" : "text-sky-200/75"}`}
                >
                  {shard.sample}
                </p>
              </div>
              {shard.blocked ? (
                <Ban className="h-3.5 w-3.5 shrink-0 text-rose-400" />
              ) : (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              )}
            </div>
          ))}
        </div>

        {/* Center Multi-Path Curved Bezier Laser SVG + Rotating PRAAMAN Core */}
        <div
          className="relative hidden flex-1 items-center justify-center sm:flex"
          style={{ height: "176px" }}
        >
          <svg
            viewBox="0 0 360 172"
            preserveAspectRatio="none"
            className="h-full w-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="cm-beam-in" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.25" />
                <stop offset="55%" stopColor="#60a5fa" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#34d399" stopOpacity="0.95" />
              </linearGradient>
              <linearGradient
                id="cm-beam-out"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#34d399" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.7" />
              </linearGradient>
              <linearGradient
                id="cm-beam-block"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#fb7185" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.15" />
              </linearGradient>
            </defs>

            {/* Left Fan-In Bezier Paths */}
            {VAULT_SOURCE_SHARDS.map((shard, idx) => {
              const pathId = `in-track-${idx}`;
              const d = shard.blocked
                ? `M 4 ${shard.y} C 68 ${shard.y}, 92 110, 128 96`
                : `M 4 ${shard.y} C 75 ${shard.y}, 105 86, 166 86`;
              return (
                <g key={pathId}>
                  <path
                    id={pathId}
                    d={d}
                    fill="none"
                    stroke={
                      shard.blocked ? "url(#cm-beam-block)" : "url(#cm-beam-in)"
                    }
                    strokeWidth={shard.blocked ? 1.5 : 1.75}
                    strokeDasharray={shard.blocked ? "4 4" : undefined}
                  />
                  {!shard.blocked && (
                    <circle r="2.7" fill={shard.color} opacity="0.95">
                      <animateMotion
                        dur={`${1.9 + idx * 0.35}s`}
                        repeatCount="indefinite"
                        begin={`${idx * 0.4}s`}
                      >
                        <mpath href={`#${pathId}`} />
                      </animateMotion>
                    </circle>
                  )}
                  {shard.blocked && (
                    <>
                      <g transform="translate(128, 96)">
                        <circle
                          r={attackPulse ? 9 : 6.5}
                          fill="#4c0519"
                          stroke="#fb7185"
                          strokeWidth="1.5"
                          style={{ transition: "all 0.2s ease" }}
                        />
                        <path
                          d="M-2.5 -2.5 L2.5 2.5 M2.5 -2.5 L-2.5 2.5"
                          stroke="#fda4af"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </g>
                      <circle
                        r={attackPulse ? "3.4" : "2.2"}
                        fill="#fb7185"
                        opacity={attackPulse ? "1" : "0.65"}
                      >
                        <animateMotion
                          dur={attackPulse ? "0.65s" : "2.6s"}
                          repeatCount="indefinite"
                        >
                          <mpath href={`#${pathId}`} />
                        </animateMotion>
                      </circle>
                    </>
                  )}
                </g>
              );
            })}

            {/* Right Fan-Out Bezier Laser Paths to 4 Ministries */}
            {TARGET_ENDPOINT_Y.map((ty, idx) => {
              const dept = departments[idx];
              const isSelected = dept && activeDept?.id === dept.id;
              const pathId = `out-track-${idx}`;
              const d = `M 194 86 C 258 86, 285 ${ty}, 356 ${ty}`;
              return (
                <g key={pathId}>
                  <path
                    id={pathId}
                    d={d}
                    fill="none"
                    stroke="url(#cm-beam-out)"
                    strokeWidth={isSelected ? 2.6 : 1.3}
                    strokeOpacity={isSelected ? 1 : 0.32}
                    style={{ transition: "all 0.25s ease" }}
                  />
                  <circle
                    r={isSelected ? "3.2" : "2"}
                    fill={isSelected ? "#34d399" : "#7dd3fc"}
                    opacity={isSelected ? 1 : 0.45}
                  >
                    <animateMotion
                      dur={isSelected ? "1.35s" : `${2.3 + idx * 0.25}s`}
                      repeatCount="indefinite"
                      begin={`${idx * 0.25}s`}
                    >
                      <mpath href={`#${pathId}`} />
                    </animateMotion>
                  </circle>
                </g>
              );
            })}
          </svg>

          {/* Center Orbital PRAAMAN Cryptographic Shield Core */}
          <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
            <div className="relative flex h-24 w-24 items-center justify-center">
              {attackPulse && (
                <span className="dt-shockwave absolute inset-0 rounded-full border-2 border-rose-400/90 shadow-[0_0_24px_rgba(244,63,94,0.65)]" />
              )}
              <span className="dt-spin-slow absolute inset-0 rounded-full border border-dashed border-sky-400/45" />
              <span className="dt-spin-reverse absolute inset-2.5 rounded-full border border-dotted border-emerald-400/60" />

              <div
                className={`relative flex h-13 w-13 flex-col items-center justify-center rounded-2xl border shadow-xl transition-transform duration-300 ${
                  attackPulse
                    ? "scale-110 border-rose-400 bg-rose-950/90 shadow-rose-500/40"
                    : "border-emerald-400/50 bg-[#0b1f3b] shadow-emerald-500/25"
                }`}
              >
                <img
                  src={praamanIcon}
                  alt="PRAAMAN Core"
                  className="h-7 w-7 object-contain"
                />
                <span className="mt-0.5 font-mono text-[7px] font-extrabold tracking-widest text-emerald-300">
                  AES-256
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Interactive 4 Ministry Endpoints */}
        <div className="z-10 flex min-w-0 flex-col gap-1.5 sm:w-[144px] sm:shrink-0">
          {departments.map((d) => {
            const isSelected = activeDept?.id === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onMouseEnter={() => {
                  onSelectDept(d.id);
                  triggerCipherScramble(d.id);
                }}
                onClick={() => {
                  onSelectDept(d.id);
                  triggerCipherScramble(d.id);
                }}
                className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left transition-all duration-150 cursor-pointer ${
                  isSelected
                    ? "border-emerald-400/80 bg-emerald-500/18 shadow-[0_0_16px_rgba(16,185,129,0.28)]"
                    : "border-white/12 bg-white/[0.06] hover:border-sky-400/45 hover:bg-white/[0.1]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <DepartmentLogo
                    targetName={d.name}
                    boxClassName="h-6 w-6 rounded-lg bg-white"
                    iconScale="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-bold text-white">
                      {getDeptShortCode(d.name)}
                    </p>
                    <p className="font-mono text-[9.5px] text-emerald-300/90">
                      {d.latencyMs} ms
                    </p>
                  </div>
                </div>
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full transition ${
                    isSelected
                      ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                      : "bg-white/30"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Live Scoped JSON & Cryptographic Signature Console */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/12 bg-black/40 px-3.5 py-2 backdrop-blur-md">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 font-mono text-[10.5px]">
          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-bold text-emerald-300">
            TO {activePreview.code}
          </span>
          <span className="truncate text-sky-200/90">
            {activePreview.scope}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2 font-mono text-[10px]">
          <span className="hidden rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-300 md:inline">
            MASKED: {activePreview.masked}
          </span>
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-slate-300">
            {cipherTag}
          </span>
        </div>
      </div>
    </section>
  );
}

const SEEDED_EXTRA_TRANSFERS = [];

const ALL_SENSITIVE_FIELDS = [
  "bankAccount",
  "biometric",
  "medicalHistory",
  "income",
  "casteCertificate",
];

function splitTimestamp(ts = "") {
  const parts = String(ts)
    .split(/·|,/)
    .map((p) => p.trim())
    .filter(Boolean);
  return {
    datePart: parts[0] || ts,
    timePart: parts[1] || "",
  };
}

export default function PortalDataTransferPage({ roleLabel = "Admin" }) {
  const { user } = useContext(AuthContext);
  const {
    ops,
    liveCitizens,
    apiKeys,
    middlewareTransfers,
    workflows,
    exceptions,
    monitoringMetrics,
    retryExceptionAction,
    resolveExceptionAction,
    createApiKeyAction,
    dispatchMiddlewareTransferAction,
    toggleTransferConsent,
    pingDepartmentGateway,
    notify,
  } = usePortalOps();

  const [legacyPreview, setLegacyPreview] = useState("");
  const [legacyParsed, setLegacyParsed] = useState(null);

  const [copiedId, setCopiedId] = useState(null);
  const [periodFilter, setPeriodFilter] = useState("Last 7 Days");
  const [deptFilter, setDeptFilter] = useState("All Departments");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [inspectRow, setInspectRow] = useState(null);
  const [inspectDept, setInspectDept] = useState(null);
  const [selectedBridgeDeptId, setSelectedBridgeDeptId] = useState("DEPT-01");
  const [pingingDeptId, setPingingDeptId] = useState(null);

  const [extraStatusOverrides, setExtraStatusOverrides] = useState({});
  const [newTransferOpen, setNewTransferOpen] = useState(false);
  const [apiKeyModalOpen, setApiKeyModalOpen] = useState(false);
  const [issuedRawSecret, setIssuedRawSecret] = useState(null);
  const [keyDraft, setKeyDraft] = useState({
    name: "Health Dept Pull Key",
    departmentId: "health",
    scopes: ["basic", "address", "family"],
  });
  const [draftTransfer, setDraftTransfer] = useState({
    citizenName: "",
    citizenUid: "",
    targetPortal: "uidai",
    rawApiKey: "",
    allowedFields: ["basic", "identity", "address"],
  });

  useEffect(() => {
    const closeMenu = () => setOpenMenuId(null);
    window.addEventListener("click", closeMenu);
    return () => window.removeEventListener("click", closeMenu);
  }, []);

  const pageSize = 5;

  const allTransfers = useMemo(() => {
    const opsIds = new Set(ops.transfers.map((t) => t.id));
    const mwRows = (middlewareTransfers || []).map((t) => ({
      ...t,
      allowedFields: Array.isArray(t.allowedFields) ? t.allowedFields : [],
      blockedFields: Array.isArray(t.blockedFields) ? t.blockedFields : [],
      periodBucket: "7d",
      isFresh: true,
    }));
    const mwIds = new Set(mwRows.map((t) => t.id));
    return [
      ...mwRows,
      ...ops.transfers
        .filter((t) => !mwIds.has(t.id))
        .map((t) => ({ ...t, periodBucket: "7d", fromLiveOps: true })),
      ...SEEDED_EXTRA_TRANSFERS.filter(
        (t) => !opsIds.has(t.id) && !mwIds.has(t.id),
      ).map((t) => ({
        ...t,
        status: extraStatusOverrides[t.id] || t.status,
        fromLiveOps: false,
      })),
    ];
  }, [middlewareTransfers, ops.transfers, extraStatusOverrides]);

  const filteredTransfers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTransfers.filter((trf) => {
      if (periodFilter === "Last 7 Days" && trf.periodBucket !== "7d")
        return false;
      if (periodFilter === "Last 30 Days" && trf.periodBucket === "all")
        return false;
      if (deptFilter !== "All Departments" && trf.targetPortal !== deptFilter)
        return false;
      if (q) {
        const hay =
          `${trf.id} ${trf.citizenName} ${trf.targetPortal} ${trf.consentToken}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allTransfers, periodFilter, deptFilter, searchQuery]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredTransfers.length / pageSize),
  );
  const safePage = Math.min(page, totalPages);
  const pagedTransfers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredTransfers.slice(start, start + pageSize);
  }, [filteredTransfers, safePage]);

  const kpiCounts = useMemo(() => {
    const failedLive = allTransfers.filter(
      (t) => t.status === "Failed" || t.status === "Revoked",
    ).length;
    const completedLive = allTransfers.filter(
      (t) => t.status === "Active" || t.status === "Completed",
    ).length;
    return {
      total: (1241 + allTransfers.length).toLocaleString("en-IN"),
      successful: (1198 + completedLive).toLocaleString("en-IN"),
      failed: (31 + failedLive).toLocaleString("en-IN"),
      avgTime: "13.8 s",
    };
  }, [allTransfers]);

  const allGatewaysOnline = ops.departments.every(
    (d) => d.status === "Connected",
  );

  const handlePingDept = (dept) => {
    setPingingDeptId(dept.id);
    setSelectedBridgeDeptId(dept.id);
    pingDepartmentGateway(dept.id);
    setTimeout(() => setPingingDeptId(null), 650);
  };

  const copyToken = (id, token, label = "Consent token copied") => {
    navigator?.clipboard?.writeText(token);
    setCopiedId(id);
    notify(label, "blue");
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleToggleConsent = (trf, nextStatus) => {
    setOpenMenuId(null);
    if (trf.fromLiveOps) {
      toggleTransferConsent(trf.id, nextStatus, user?.name || roleLabel);
    } else {
      const mapped = nextStatus === "Active" ? "Completed" : "Revoked";
      setExtraStatusOverrides((prev) => ({ ...prev, [trf.id]: mapped }));
      notify(
        `Data exchange ${trf.id} is now ${mapped}`,
        mapped === "Completed" ? "emerald" : "amber",
      );
    }
    if (inspectRow?.id === trf.id) {
      const updatedStatus = trf.fromLiveOps
        ? nextStatus
        : nextStatus === "Active"
          ? "Completed"
          : "Revoked";
      setInspectRow((prev) =>
        prev ? { ...prev, status: updatedStatus } : prev,
      );
    }
  };

  const toggleDraftField = (field) => {
    setDraftTransfer((prev) => {
      const exists = prev.allowedFields.includes(field);
      if (exists && prev.allowedFields.length === 1) return prev;
      return {
        ...prev,
        allowedFields: exists
          ? prev.allowedFields.filter((f) => f !== field)
          : [...prev.allowedFields, field],
      };
    });
  };

  const submitNewTransfer = async (e) => {
    e.preventDefault();
    try {
      const matchedCitizen = (liveCitizens || []).find(
        (c) =>
          c.uid === draftTransfer.citizenUid ||
          c.name === draftTransfer.citizenName,
      );
      const entry = await dispatchMiddlewareTransferAction(
        {
          citizenUid: matchedCitizen?.uid || "citizen-portal",
          citizenName:
            matchedCitizen?.name ||
            draftTransfer.citizenName.trim() ||
            "Citizen Record",
          citizenProfile: matchedCitizen?.citizenProfile || {
            basic: {
              fullName: draftTransfer.citizenName.trim() || "Citizen Record",
            },
          },
          departmentId: draftTransfer.targetPortal,
          requestedScopes: draftTransfer.allowedFields,
          rawApiKey: draftTransfer.rawApiKey.trim() || null,
          direction: "push",
        },
        user?.name || roleLabel,
      );
      const targetDept = LINKED_DEPARTMENTS.find(
        (d) => d.id === draftTransfer.targetPortal,
      );
      const matchingDept = ops.departments.find(
        (d) =>
          d.name ===
            (entry?.targetPortal ||
              targetDept?.name ||
              draftTransfer.targetPortal) ||
          d.id === draftTransfer.targetPortal,
      );
      if (matchingDept) setSelectedBridgeDeptId(matchingDept.id);
      setNewTransferOpen(false);
      setPage(1);
      if (entry) setInspectRow(entry);
    } catch (err) {
      notify(
        err?.message || "Middleware transfer blocked by API key/scope policy",
        "rose",
      );
    }
  };

  const handleQuickCreateApiKey = async (e) => {
    e.preventDefault();
    const dept = LINKED_DEPARTMENTS.find((d) => d.id === keyDraft.departmentId);
    const res = await createApiKeyAction(
      {
        name: keyDraft.name,
        departmentId: keyDraft.departmentId,
        departmentName: dept?.name || keyDraft.departmentId,
        scopes: keyDraft.scopes,
      },
      user?.name || roleLabel,
    );
    if (res?.rawSecret) {
      setIssuedRawSecret(res.rawSecret);
      setDraftTransfer((p) => ({
        ...p,
        rawApiKey: res.rawSecret,
        targetPortal: dept?.id || p.targetPortal,
      }));
    }
  };

  const isFilteredView =
    periodFilter !== "Last 7 Days" ||
    deptFilter !== "All Departments" ||
    searchQuery.trim().length > 0;

  const resetAllFilters = () => {
    setPeriodFilter("Last 7 Days");
    setDeptFilter("All Departments");
    setSearchQuery("");
    setPage(1);
  };

  const showingStart =
    filteredTransfers.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const showingEnd = Math.min(safePage * pageSize, filteredTransfers.length);
  const ledgerDisplayTotal = isFilteredView ? filteredTransfers.length : 1248;

  return (
    <div className="w-full space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[12.5px] font-medium text-slate-400">
            {roleLabel} &rsaquo;{" "}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Data Transfer &amp; Interoperability
            </span>
          </p>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
            Data Transfer &amp; Interoperability
          </h1>
          <p className="mt-0.5 text-[13.5px] text-slate-500 dark:text-slate-400">
            Secure, consent-based data exchange with other government
            departments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {roleLabel === "Admin" && (
            <button
              type="button"
              onClick={() => {
                setIssuedRawSecret(null);
                setApiKeyModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-300/80 bg-amber-50 px-4 py-2 text-[13px] font-semibold text-amber-900 shadow-2xs transition hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200 cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              Create API Key ({(apiKeys || []).length})
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              document
                .getElementById("transfer-history")
                ?.scrollIntoView({ behavior: "smooth" })
            }
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-4 py-2 text-[13px] font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-200 dark:hover:bg-white/5 cursor-pointer"
          >
            <Files className="h-4 w-4 text-slate-500 dark:text-slate-400" />
            Transfer History
          </button>

          <button
            type="button"
            onClick={() => setNewTransferOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0b4d8c] to-blue-600 px-4 py-2 text-[13px] font-semibold text-white shadow-sm shadow-blue-600/25 transition hover:from-[#0a3f73] hover:to-blue-500 hover:shadow-md cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Initiate Transfer
          </button>
        </div>
      </div>

      {/* Top Row: CrypMesh Holographic Visualizer + Linked Departments */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <CrypMeshVisualizer
          departments={ops.departments}
          selectedDeptId={selectedBridgeDeptId}
          onSelectDept={setSelectedBridgeDeptId}
          onOpenNewTransfer={() => setNewTransferOpen(true)}
          notify={notify}
        />

        {/* Right: Linked Departments */}
        <section className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-5">
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
              Linked Departments
            </h2>
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${allGatewaysOnline ? "bg-emerald-500" : "bg-amber-500"}`}
                />
              </span>
              All Gateways Online
            </span>
          </div>

          <div className="space-y-2.5">
            {ops.departments.map((d) => {
              const isSelectedBridge = selectedBridgeDeptId === d.id;
              const isPinging = pingingDeptId === d.id;
              return (
                <div
                  key={d.id}
                  onClick={() => {
                    setSelectedBridgeDeptId(d.id);
                    setInspectDept(d);
                  }}
                  onMouseEnter={() => setSelectedBridgeDeptId(d.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedBridgeDeptId(d.id);
                      setInspectDept(d);
                    }
                  }}
                  className={`group flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-all duration-150 cursor-pointer ${
                    isSelectedBridge
                      ? "border-blue-300/90 bg-blue-50/45 shadow-xs dark:border-blue-500/40 dark:bg-blue-500/10"
                      : "border-slate-200/80 bg-white hover:-translate-y-0.5 hover:border-blue-300/80 hover:shadow-xs dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-blue-500/40"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <DepartmentLogo
                      targetName={d.name}
                      boxClassName="h-9 w-9"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-bold text-slate-900 dark:text-white">
                        {d.name}
                      </p>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {getDeptShortCode(d.name)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePingDept(d);
                      }}
                      title="Ping gateway"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/70 bg-slate-50/80 px-2 py-1 font-mono text-[11.5px] font-medium text-slate-600 transition hover:border-blue-300 hover:bg-white hover:text-blue-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:text-blue-400 cursor-pointer"
                    >
                      <SignalBars latencyMs={d.latencyMs} />
                      <Zap
                        className={`h-3 w-3 ${isPinging ? "animate-spin text-blue-600" : "fill-amber-400 text-amber-500"}`}
                      />
                      {d.latencyMs} ms
                    </button>

                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" /> {d.status}
                    </span>

                    <ChevronRight className="h-4 w-4 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-blue-600" />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Middle Row: 4 Smooth Feathered Sparkline KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TransferKpiCard
          icon={ArrowLeftRight}
          iconClass="bg-blue-50 text-blue-600 ring-1 ring-blue-100 dark:bg-blue-500/15 dark:text-blue-400 dark:ring-blue-500/20"
          glowClass="to-blue-50/55"
          value={kpiCounts.total}
          label="Total Transfers"
          delta="▲ +12%"
          deltaPositive
          sparkColor="#2563eb"
          sparkData={SPARK_TOTAL}
        />

        <TransferKpiCard
          icon={ShieldCheck}
          iconClass="bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/20"
          glowClass="to-emerald-50/55"
          value={kpiCounts.successful}
          label="Successful"
          delta="▲ +14%"
          deltaPositive
          sparkColor="#10b981"
          sparkData={SPARK_SUCCESS}
        />

        <TransferKpiCard
          icon={AlertTriangle}
          iconClass="bg-rose-50 text-rose-500 ring-1 ring-rose-100 dark:bg-rose-500/15 dark:text-rose-400 dark:ring-rose-500/20"
          glowClass="to-rose-50/55"
          value={kpiCounts.failed}
          label="Failed / Blocked"
          delta="▲ +3%"
          deltaPositive={false}
          sparkColor="#ef4444"
          sparkData={SPARK_FAILED}
        />

        <TransferKpiCard
          icon={Clock}
          iconClass="bg-purple-50 text-purple-600 ring-1 ring-purple-100 dark:bg-purple-500/15 dark:text-purple-400 dark:ring-purple-500/20"
          glowClass="to-purple-50/55"
          value={kpiCounts.avgTime}
          label="Avg. Transfer Time"
          delta="▼ -18%"
          deltaPositive
          sparkColor="#7c3aed"
          sparkData={SPARK_LATENCY}
        />
      </div>

      {/* Bottom Section: Recent Citizen Consent Exchange Logs Table */}
      <section
        id="transfer-history"
        className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/10 dark:bg-[#0b101d]"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 pt-5 pb-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-[17px] font-bold text-slate-900 dark:text-white">
                Recent Citizen Consent Exchange Logs
              </h2>
              {isFilteredView && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-300 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
              )}
            </div>
            <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
              Real-time and historical records of consent-based data transfers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-500" />
              <CustomSelect
                value={periodFilter}
                onChange={(e) => {
                  setPeriodFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter transfers by time period"
                className="rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-8.5 text-[12.5px] font-semibold text-slate-700 outline-none transition hover:border-slate-300 focus:border-blue-500 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
              >
                <option value="Last 7 Days">Last 7 Days</option>
                <option value="Last 30 Days">Last 30 Days</option>
                <option value="All Time">All Time</option>
              </CustomSelect>
            </div>

            <div className="relative flex items-center">
              <Filter className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-500" />
              <CustomSelect
                value={deptFilter}
                onChange={(e) => {
                  setDeptFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter transfers by department"
                className="rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-8.5 text-[12.5px] font-semibold text-slate-700 outline-none transition hover:border-slate-300 focus:border-blue-500 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
              >
                <option value="All Departments">All Departments</option>
                {ops.departments.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </CustomSelect>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by TRF ID, citizen name, or token..."
                className="w-64 rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-8.5 text-[12.5px] text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 sm:w-72"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left">
            <thead>
              <tr className="border-y border-slate-100 bg-slate-50/85 text-[11.5px] font-semibold text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                <th className="py-3 pr-3 pl-6">TRF ID</th>
                <th className="px-3 py-3">Citizen</th>
                <th className="px-3 py-3">From &rarr; To (Department)</th>
                <th className="px-3 py-3">Permitted Fields</th>
                <th className="px-3 py-3">Zero-Leakage Masked</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Date &amp; Time</th>
                <th className="py-3 pr-6 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px] dark:divide-white/10">
              {pagedTransfers.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-6 py-12 text-center text-[13.5px] text-slate-500 dark:text-slate-400"
                  >
                    No consent exchange records match your selected filters.
                  </td>
                </tr>
              ) : (
                pagedTransfers.map((trf, rowIdx) => {
                  const allowedList = Array.isArray(trf.allowedFields)
                    ? trf.allowedFields
                    : [];
                  const blockedList = Array.isArray(trf.blockedFields)
                    ? trf.blockedFields
                    : [];
                  const visibleAllowed = allowedList.slice(0, 3);
                  const hiddenCount = Math.max(0, allowedList.length - 3);
                  const { datePart, timePart } = splitTimestamp(trf.timestamp);
                  const isRevokedOrFailed =
                    trf.status === "Revoked" || trf.status === "Failed";

                  return (
                    <tr
                      key={trf.id}
                      className={`group transition-colors hover:bg-blue-50/35 dark:hover:bg-blue-500/[0.04] ${
                        trf.isFresh
                          ? "bg-emerald-50/35 dark:bg-emerald-500/[0.06]"
                          : ""
                      }`}
                    >
                      <td className="py-3.5 pr-3 pl-6">
                        <button
                          type="button"
                          onClick={() => setInspectRow(trf)}
                          className="font-mono text-[12.5px] font-semibold text-[#0b4d8c] hover:underline dark:text-blue-400 cursor-pointer"
                        >
                          {trf.id}
                        </button>
                      </td>

                      <td className="px-3 py-3.5">
                        <button
                          type="button"
                          onClick={() => setInspectRow(trf)}
                          className="inline-flex items-center gap-2.5 text-left group/cid cursor-pointer"
                        >
                          <CitizenInitialBadge
                            name={trf.citizenName}
                            index={(safePage - 1) * pageSize + rowIdx}
                          />
                          <span className="font-semibold text-slate-800 transition-colors group-hover/cid:text-blue-700 dark:text-slate-200 dark:group-hover/cid:text-blue-400">
                            {trf.citizenName}
                          </span>
                        </button>
                      </td>

                      <td className="px-3 py-3.5">
                        <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                          <DepartmentLogo
                            targetName={trf.targetPortal}
                            boxClassName="h-7 w-7"
                            iconScale="sm"
                          />
                          {trf.targetPortal}
                        </span>
                      </td>

                      <td className="px-3 py-3.5">
                        <div className="flex flex-wrap items-center gap-1">
                          {visibleAllowed.map((f) => (
                            <span
                              key={f}
                              className="rounded-md border border-emerald-200/75 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                            >
                              {f}
                            </span>
                          ))}
                          {hiddenCount > 0 && (
                            <button
                              type="button"
                              onClick={() => setInspectRow(trf)}
                              title={`View all ${trf.allowedFields.length} permitted fields`}
                              className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-300 cursor-pointer"
                            >
                              +{hiddenCount}
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3.5">
                        <div className="flex flex-wrap items-center gap-1">
                          {blockedList.map((f) => (
                            <span
                              key={f}
                              className="rounded-md bg-slate-100/90 px-2 py-0.5 font-mono text-[11px] text-slate-400 line-through dark:bg-white/5 dark:text-slate-500"
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="px-3 py-3.5">
                        <TransferStatusBadge status={trf.status} />
                      </td>

                      <td className="px-3 py-3.5 text-[12px] text-slate-600 dark:text-slate-300">
                        <p className="font-medium whitespace-nowrap">
                          {datePart}
                        </p>
                        {timePart && (
                          <p className="text-[11px] text-slate-400 whitespace-nowrap">
                            {timePart}
                          </p>
                        )}
                      </td>

                      <td className="relative py-3.5 pr-6 pl-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => copyToken(trf.id, trf.consentToken)}
                            title={`Copy consent token (${trf.consentToken})`}
                            aria-label={`Copy consent token for ${trf.id}`}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                          >
                            {copiedId === trf.id ? (
                              <Check className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuId((cur) =>
                                cur === trf.id ? null : trf.id,
                              );
                            }}
                            aria-label={`Actions for ${trf.id}`}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                        </div>

                        {openMenuId === trf.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute top-11 right-6 z-30 w-48 rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-xl dark:border-white/15 dark:bg-[#0f172a]"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setInspectRow(trf);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer"
                            >
                              <Files className="h-3.5 w-3.5" /> Inspect Exchange
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                copyToken(trf.id, trf.consentToken);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer"
                            >
                              <Copy className="h-3.5 w-3.5" /> Copy Token
                            </button>
                            {isRevokedOrFailed ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleConsent(trf, "Active")
                                }
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-500/15 cursor-pointer"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" /> Restore
                                Consent
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleConsent(trf, "Revoked")
                                }
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/15 cursor-pointer"
                              >
                                <ShieldOff className="h-3.5 w-3.5" /> Revoke
                                Consent
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer & Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-4 text-[12.5px] text-slate-500 dark:border-white/10 dark:text-slate-400">
          <span>
            Showing{" "}
            <strong className="font-mono text-slate-700 dark:text-slate-200">
              {showingStart}–{showingEnd}
            </strong>{" "}
            of{" "}
            <strong className="font-mono text-slate-700 dark:text-slate-200">
              {ledgerDisplayTotal.toLocaleString("en-IN")}
            </strong>{" "}
            transfers
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition disabled:opacity-40 hover:bg-slate-50 dark:border-white/15 dark:text-slate-300 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
              <button
                key={pNum}
                type="button"
                onClick={() => setPage(pNum)}
                className={`flex h-8 w-8 items-center justify-center rounded-lg text-[12.5px] font-bold transition cursor-pointer ${
                  safePage === pNum
                    ? "bg-blue-600 text-white shadow-xs shadow-blue-600/25"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
                }`}
              >
                {pNum}
              </button>
            ))}

            {!isFilteredView && (
              <>
                <span className="px-1 text-slate-400">...</span>
                <button
                  type="button"
                  onClick={() => setPage(totalPages)}
                  className="flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[12.5px] font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10 cursor-pointer"
                >
                  250
                </button>
              </>
            )}

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition disabled:opacity-40 hover:bg-slate-50 dark:border-white/15 dark:text-slate-300 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* SIH 26129 Interoperability Governance: Monitoring, Configurable Workflows, Legacy Adapter & Exception Handling */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* 1. Live PostgreSQL SLA & Data Quality Metrics */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Monitoring &amp; Data Quality (PG)
            </h2>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              {monitoringMetrics?.dbHealth?.ok ? "PG Healthy" : "Docker API"}
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 text-[12.5px]">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
              <p className="text-[11px] text-slate-500">Avg Quality Score</p>
              <p className="mt-0.5 font-mono text-[18px] font-bold text-emerald-600 dark:text-emerald-400">
                {monitoringMetrics?.metrics?.avg_data_quality_score ?? 100}%
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
              <p className="text-[11px] text-slate-500">Exchange Latency</p>
              <p className="mt-0.5 font-mono text-[18px] font-bold text-blue-600 dark:text-blue-400">
                {monitoringMetrics?.metrics?.avg_exchange_latency_ms ?? 18} ms
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
              <p className="text-[11px] text-slate-500">Connected Portals</p>
              <p className="mt-0.5 font-mono text-[18px] font-bold text-slate-900 dark:text-white">
                {monitoringMetrics?.metrics?.connected_portals ?? ops.departments.length}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
              <p className="text-[11px] text-slate-500">Open Exceptions</p>
              <p className="mt-0.5 font-mono text-[18px] font-bold text-amber-600 dark:text-amber-400">
                {monitoringMetrics?.metrics?.open_exceptions ?? (exceptions?.length || 0)}
              </p>
            </div>
          </div>
        </div>

        {/* 2. Configurable Multi-Department Workflows & Exception Queue */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
          <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
            Workflow Orchestration &amp; Exceptions
          </h2>
          <div className="mt-3 space-y-2">
            {(workflows || []).slice(0, 3).map((wf) => (
              <div
                key={wf.departmentId}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-[12px] dark:border-white/10 dark:bg-white/5"
              >
                <div>
                  <p className="font-semibold text-slate-800 dark:text-white">
                    {wf.departmentName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {(wf.stages || []).length} configurable stages · SLA {wf.slaHours}h
                  </p>
                </div>
                <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[10.5px] font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                  Active
                </span>
              </div>
            ))}
          </div>
          {(exceptions || []).length > 0 && (
            <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 dark:border-white/10">
              <p className="text-[11px] font-bold uppercase text-amber-600">
                Dead-Letter / Retry Queue
              </p>
              {exceptions.slice(0, 2).map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-amber-50/70 px-2.5 py-1.5 text-[11.5px] dark:bg-amber-500/10"
                >
                  <span className="truncate font-mono text-amber-800 dark:text-amber-300">
                    {ex.error_code}: {ex.department_name}
                  </span>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => retryExceptionAction?.(ex.id)}
                      className="rounded bg-amber-600 px-2 py-0.5 text-[10.5px] font-semibold text-white cursor-pointer"
                    >
                      Retry
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveExceptionAction?.(ex.id)}
                      className="rounded border border-slate-300 px-2 py-0.5 text-[10.5px] font-semibold cursor-pointer"
                    >
                      Resolve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Reusable Legacy CSV <-> Canonical Standard Adapter */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Legacy CSV Adapter (v1)
            </h2>
            <button
              type="button"
              onClick={async () => {
                const targetUid = liveCitizens?.[0]?.uid;
                if (!targetUid) {
                  notify("Register at least one citizen to export.", "amber");
                  return;
                }
                try {
                  const csv = await exportLegacyCsv(targetUid);
                  setLegacyPreview(csv);
                  const converted = await importLegacyRecords(csv);
                  setLegacyParsed(converted);
                  notify("Converted PostgreSQL citizen record via Legacy CSV adapter.", "emerald");
                } catch (err) {
                  notify(err?.message || "Adapter export failed", "rose");
                }
              }}
              className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 cursor-pointer"
            >
              Export &amp; Validate CSV
            </button>
          </div>
          <p className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400">
            Bidirectional translation between legacy municipal flat CSV files and
            praaman.citizen.v1 canonical schema.
          </p>
          {legacyPreview ? (
            <pre className="mt-3 max-h-28 overflow-auto rounded-xl bg-slate-950 p-2.5 font-mono text-[10.5px] text-emerald-300">
              {legacyPreview}
            </pre>
          ) : (
            <div className="mt-3 rounded-xl border border-dashed border-slate-200 p-4 text-center text-[11.5px] text-slate-400 dark:border-white/10">
              Click &ldquo;Export &amp; Validate CSV&rdquo; to inspect live canonical translation.
            </div>
          )}
          {legacyParsed?.quality && (
            <p className="mt-2 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
              Data-Quality Score: {legacyParsed.quality.score}% · Schema:{" "}
              {legacyParsed.quality.schemaVersion}
            </p>
          )}
        </div>
      </section>

      {/* Initiate New Consent Transfer Modal */}
      {newTransferOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setNewTransferOpen(false)}
        >
          <form
            onSubmit={submitNewTransfer}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/15 dark:bg-[#0b101d]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/10">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                  <Send className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-[17px] font-bold text-slate-900 dark:text-white">
                    Initiate Scoped DPDP Consent Transfer
                  </h3>
                  <p className="text-[12px] text-slate-500 dark:text-slate-400">
                    Dispatch encrypted minimal fields with zero-leakage masking.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNewTransferOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {(liveCitizens || []).length > 0 && (
                <div>
                  <label className="mb-1.5 block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                    Select Registered Citizen (Site A Vault)
                  </label>
                  <CustomSelect
                    value={draftTransfer.citizenUid}
                    aria-label="Select Registered Citizen"
                    onChange={(e) => {
                      const c = liveCitizens.find(
                        (x) => x.uid === e.target.value,
                      );
                      setDraftTransfer((p) => ({
                        ...p,
                        citizenUid: e.target.value,
                        citizenName: c ? c.name : p.citizenName,
                      }));
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-slate-800 outline-none focus:border-blue-500 dark:border-white/15 dark:bg-white/5 dark:text-white"
                  >
                    <option value="">Manual Citizen Entry</option>
                    {liveCitizens.map((c) => (
                      <option key={c.uid} value={c.uid}>
                        {c.name} ({c.aadhaarMask})
                      </option>
                    ))}
                  </CustomSelect>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Citizen Beneficiary Name
                </label>
                <input
                  type="text"
                  required
                  value={draftTransfer.citizenName}
                  onChange={(e) =>
                    setDraftTransfer((p) => ({
                      ...p,
                      citizenName: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-medium text-slate-900 outline-none focus:border-blue-500 dark:border-white/15 dark:bg-white/5 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Target Department Gateway (Site B)
                </label>
                <CustomSelect
                  value={draftTransfer.targetPortal}
                  aria-label="Target Department Gateway"
                  onChange={(e) =>
                    setDraftTransfer((p) => ({
                      ...p,
                      targetPortal: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-slate-800 outline-none focus:border-blue-500 dark:border-white/15 dark:bg-white/5 dark:text-white"
                >
                  {LINKED_DEPARTMENTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </CustomSelect>
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Middleware API Key (optional — leave blank to use active
                  department bridge)
                </label>
                <input
                  type="text"
                  value={draftTransfer.rawApiKey}
                  onChange={(e) =>
                    setDraftTransfer((p) => ({
                      ...p,
                      rawApiKey: e.target.value,
                    }))
                  }
                  placeholder="prm_gw_..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono text-[12.5px] text-slate-900 outline-none focus:border-blue-500 dark:border-white/15 dark:bg-white/5 dark:text-white"
                />
              </div>

              <div>
                <p className="mb-2 text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Permitted Scopes (DPDP Data Minimization)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {MIDDLEWARE_SCOPES.map((sc) => {
                    const active = draftTransfer.allowedFields.includes(sc.id);
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => toggleDraftField(sc.id)}
                        className={`rounded-lg border px-2.5 py-1 font-mono text-[11.5px] font-semibold transition cursor-pointer ${
                          active
                            ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300"
                            : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-400"
                        }`}
                      >
                        {active ? "✓ " : "+ "}
                        {sc.id}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/[0.03]">
                <p className="text-[11px] font-bold uppercase text-slate-400">
                  Auto-Masked Sensitive Vault Fields
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {ALL_SENSITIVE_FIELDS.slice(0, 4).map((f) => (
                    <span
                      key={f}
                      className="rounded bg-slate-200/70 px-2 py-0.5 font-mono text-[11px] text-slate-500 line-through dark:bg-white/10 dark:text-slate-400"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-white/10">
              <button
                type="button"
                onClick={() => setNewTransferOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0b4d8c] to-blue-600 px-4 py-2 text-[12.5px] font-semibold text-white shadow-sm hover:from-[#0a3f73] hover:to-blue-500 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" /> Encrypt &amp; Dispatch
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Consent Exchange Payload Inspector Modal */}
      {inspectRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setInspectRow(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/15 dark:bg-[#0b101d]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-white/10">
              <div className="flex items-center gap-3">
                <DepartmentLogo
                  targetName={inspectRow.targetPortal}
                  boxClassName="h-10 w-10"
                />
                <div>
                  <span className="font-mono text-[12px] font-bold text-[#0b4d8c] dark:text-blue-400">
                    {inspectRow.id}
                  </span>
                  <h3 className="text-[17px] font-bold text-slate-900 dark:text-white">
                    {inspectRow.citizenName} &rarr; {inspectRow.targetPortal}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInspectRow(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Consent Token
                  </p>
                  <p className="font-mono text-[12.5px] font-semibold text-slate-800 dark:text-slate-200">
                    {inspectRow.consentToken}
                  </p>
                </div>
                <TransferStatusBadge status={inspectRow.status} />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3.5 dark:border-emerald-500/25 dark:bg-emerald-500/10">
                  <p className="mb-2 text-[11.5px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    Permitted Fields ({(inspectRow.allowedFields || []).length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(inspectRow.allowedFields || []).map((f) => (
                      <span
                        key={f}
                        className="rounded-md border border-emerald-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-[#0b101d] dark:text-emerald-300"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
                  <p className="mb-2 text-[11.5px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Zero-Leakage Masked ({(inspectRow.blockedFields || []).length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(inspectRow.blockedFields || []).map((f) => (
                      <span
                        key={f}
                        className="rounded-md bg-slate-200/70 px-2 py-0.5 font-mono text-[11px] text-slate-500 line-through dark:bg-white/10 dark:text-slate-400"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 text-[12px] dark:border-white/10 dark:bg-white/[0.03]">
                <p className="flex items-center gap-1.5 font-mono font-semibold text-slate-600 dark:text-slate-300">
                  <Lock className="h-3.5 w-3.5 text-emerald-600" /> SHA-256 DPDP
                  Signature: {inspectRow.signature}
                </p>
                <p className="mt-1 text-slate-500 dark:text-slate-400">
                  Recorded at {inspectRow.timestamp}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-white/10">
              <button
                type="button"
                onClick={() =>
                  copyToken(inspectRow.id, inspectRow.consentToken)
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" /> Copy Token
              </button>

              {inspectRow.status === "Revoked" ||
              inspectRow.status === "Failed" ? (
                <button
                  type="button"
                  onClick={() => handleToggleConsent(inspectRow, "Active")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" /> Restore Consent
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleToggleConsent(inspectRow, "Revoked")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-[12.5px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 cursor-pointer"
                >
                  <ShieldOff className="h-4 w-4" /> Revoke Consent
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Linked Department Gateway Inspector Modal */}
      {inspectDept && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setInspectDept(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/15 dark:bg-[#0b101d]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/10">
              <div className="flex items-center gap-3">
                <DepartmentLogo
                  targetName={inspectDept.name}
                  boxClassName="h-11 w-11"
                />
                <div>
                  <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
                    {inspectDept.name}
                  </h3>
                  <p className="text-[12px] text-slate-500 dark:text-slate-400">
                    {inspectDept.ministry}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectDept(null)}
                aria-label="Close gateway modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 space-y-3 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  Gateway Code
                </dt>
                <dd className="font-mono font-bold text-slate-900 dark:text-white">
                  {getDeptShortCode(inspectDept.name)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  Live Latency
                </dt>
                <dd className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  {inspectDept.latencyMs} ms
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  Uptime SLA
                </dt>
                <dd className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {inspectDept.uptime}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  Daily Transfers
                </dt>
                <dd className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {Number(inspectDept.dailyCalls || 0).toLocaleString("en-IN")}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-400">
                  <Server className="h-3.5 w-3.5" /> API Endpoint
                </dt>
                <dd className="mt-1 break-all font-mono text-[11.5px] text-slate-700 dark:text-slate-300">
                  {inspectDept.endpoint}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  handlePingDept(inspectDept);
                  setInspectDept(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Ping Gateway
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeptFilter(inspectDept.name);
                  setPage(1);
                  setInspectDept(null);
                  document
                    .getElementById("transfer-history")
                    ?.scrollIntoView({ behavior: "smooth" });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                Filter Exchange Logs
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Quick Create API Key Modal */}
      {apiKeyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setApiKeyModalOpen(false)}
        >
          <form
            onSubmit={handleQuickCreateApiKey}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/15 dark:bg-[#0b101d]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/10">
              <div>
                <h3 className="text-[17px] font-bold text-slate-900 dark:text-white">
                  Create Meaningful Department API Key
                </h3>
                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                  Issue a SHA-256 hashed key scoped to specific citizen fields
                  for Site A &rarr; Site B transfer.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApiKeyModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-[12px] font-semibold">
                  Meaningful Key Name
                </label>
                <input
                  required
                  value={keyDraft.name}
                  onChange={(e) =>
                    setKeyDraft((k) => ({ ...k, name: e.target.value }))
                  }
                  placeholder="e.g. Health Dept Eligibility Pull Key"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold">
                  Linked Department
                </label>
                <CustomSelect
                  value={keyDraft.departmentId}
                  onChange={(e) => {
                    const dept = LINKED_DEPARTMENTS.find(
                      (d) => d.id === e.target.value,
                    );
                    setKeyDraft((k) => ({
                      ...k,
                      departmentId: e.target.value,
                      name: `${dept?.name || e.target.value} Transfer Key`,
                      scopes: dept?.defaultScopes || k.scopes,
                    }));
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
                >
                  {LINKED_DEPARTMENTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </CustomSelect>
              </div>
              <div>
                <p className="mb-1.5 text-[12px] font-semibold">
                  Permitted Scopes
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {MIDDLEWARE_SCOPES.map((sc) => {
                    const on = keyDraft.scopes.includes(sc.id);
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() =>
                          setKeyDraft((k) => ({
                            ...k,
                            scopes:
                              on && k.scopes.length > 1
                                ? k.scopes.filter((x) => x !== sc.id)
                                : on
                                  ? k.scopes
                                  : [...k.scopes, sc.id],
                          }))
                        }
                        className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold cursor-pointer ${
                          on
                            ? "border-blue-300 bg-blue-50 text-blue-700 dark:bg-blue-500/20 dark:text-blue-200"
                            : "border-slate-200 text-slate-500"
                        }`}
                      >
                        {on ? "✓ " : "+ "}
                        {sc.id}
                      </button>
                    );
                  })}
                </div>
              </div>

              {issuedRawSecret && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/15">
                  <p className="text-[11.5px] font-bold text-emerald-800 dark:text-emerald-200">
                    Secret API Key Generated (copy now — hashed in storage):
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <code className="flex-1 break-all font-mono text-[11.5px] font-bold text-slate-900 dark:text-white">
                      {issuedRawSecret}
                    </code>
                    <button
                      type="button"
                      onClick={() =>
                        copyToken(
                          "new-api-key",
                          issuedRawSecret,
                          "API key copied!",
                        )
                      }
                      className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-white/10">
              <button
                type="button"
                onClick={() => setApiKeyModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#0b2247] px-4 py-2 text-[12.5px] font-semibold text-white dark:bg-blue-600 cursor-pointer"
              >
                Issue API Key
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
