import { useContext, useEffect, useMemo, useState } from 'react';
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
  ChevronDown,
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
} from 'lucide-react';
import { AuthContext } from '../../context/AuthContext';
import { usePortalOps } from '../../context/PortalOpsContext';
import { AreaSparkline, useSparklineHover } from '../../components/ui/charts';
import praamanIcon from '../../assets/praaman-icon.png';
import indiaEmblem from '../../assets/emblem-of-india.svg';

function AadhaarSvgIcon({ className = 'h-6 w-7' }) {
  return (
    <svg viewBox="0 0 42 30" className={className} fill="none" aria-hidden="true">
      <g stroke="#f59e0b" strokeWidth="1.6" strokeLinecap="round">
        <path d="M9 17c0-6.6 5.4-12 12-12s12 5.4 12 12" strokeDasharray="1.8 2.2" />
      </g>
      <path d="M12.5 17a8.5 8.5 0 0 1 17 0" stroke="#dc2626" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M15.3 17a5.7 5.7 0 0 1 11.4 0" stroke="#dc2626" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M18 17a3 3 0 0 1 6 0" stroke="#ea580c" strokeWidth="1.7" strokeLinecap="round" />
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

function MoHFWHeartSvgIcon({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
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

function MoSPWelfareSvgIcon({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
      <circle cx="14" cy="9.5" r="2.7" stroke="#d97706" strokeWidth="1.8" fill="#fef3c7" />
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

function DepartmentLogo({ targetName, boxClassName = 'h-9 w-9', iconScale = 'md' }) {
  const lower = String(targetName || '').toLowerCase();
  const sz = iconScale === 'lg' ? 'h-10 w-10' : iconScale === 'sm' ? 'h-4.5 w-4.5' : 'h-5 w-5';
  const uidaiSz = iconScale === 'lg' ? 'h-9 w-11' : iconScale === 'sm' ? 'h-4.5 w-5.5' : 'h-5 w-6';

  if (lower.includes('uidai') || lower.includes('aadhaar')) {
    return (
      <span className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-amber-200/80 bg-amber-50/80 dark:border-amber-500/30 dark:bg-amber-500/10 ${boxClassName}`}>
        <AadhaarSvgIcon className={uidaiSz} />
      </span>
    );
  }
  if (lower.includes('mohfw') || lower.includes('health')) {
    return (
      <span className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-sky-200/80 bg-sky-50/85 dark:border-sky-500/30 dark:bg-sky-500/10 ${boxClassName}`}>
        <MoHFWHeartSvgIcon className={sz} />
      </span>
    );
  }
  if (lower.includes('mosp') || lower.includes('welfare')) {
    return (
      <span className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-amber-200/80 bg-amber-50/85 dark:border-amber-500/30 dark:bg-amber-500/10 ${boxClassName}`}>
        <MoSPWelfareSvgIcon className={sz} />
      </span>
    );
  }
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 dark:border-white/15 dark:bg-white/10 ${boxClassName}`}>
      <img
        src={indiaEmblem}
        alt=""
        aria-hidden="true"
        className={`${iconScale === 'lg' ? 'h-10 w-10' : 'h-5 w-5'} object-contain opacity-85 grayscale contrast-125 dark:invert`}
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
            lvl <= bars ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-white/15'
          }`}
        />
      ))}
    </span>
  );
}

function getDeptShortCode(name = '') {
  const lower = name.toLowerCase();
  if (lower.includes('uidai')) return 'UIDAI';
  if (lower.includes('mohfw')) return 'MoHFW';
  if (lower.includes('mosp')) return 'MoSP';
  if (lower.includes('state db') || lower.includes('mahaonline')) return 'MH-DB';
  return 'GOV-API';
}

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

const AVATAR_TONES = [
  'bg-indigo-100 text-indigo-700 ring-1 ring-indigo-200/70 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-500/30',
  'bg-rose-100 text-rose-700 ring-1 ring-rose-200/70 dark:bg-rose-500/20 dark:text-rose-300 dark:ring-rose-500/30',
  'bg-sky-100 text-sky-700 ring-1 ring-sky-200/70 dark:bg-sky-500/20 dark:text-sky-300 dark:ring-sky-500/30',
  'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-500/30',
  'bg-amber-100 text-amber-700 ring-1 ring-amber-200/70 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-500/30',
];

function CitizenInitialBadge({ name, index }) {
  const tone = AVATAR_TONES[index % AVATAR_TONES.length];
  return (
    <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11.5px] font-bold ${tone}`}>
      {getInitials(name)}
    </span>
  );
}

function TransferStatusBadge({ status }) {
  const normalized = status === 'Active' ? 'Completed' : status;

  if (normalized === 'Completed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" /> Completed
      </span>
    );
  }
  if (normalized === 'In Progress') {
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
      {normalized === 'Revoked' ? <ShieldOff className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
      {normalized}
    </span>
  );
}

const SPARK_TOTAL = [
  { day: 'Nov 20', value: 132, display: '132', unit: 'transfers' },
  { day: 'Nov 21', value: 146, display: '146', unit: 'transfers' },
  { day: 'Nov 22', value: 158, display: '158', unit: 'transfers' },
  { day: 'Nov 23', value: 151, display: '151', unit: 'transfers' },
  { day: 'Nov 24', value: 179, display: '179', unit: 'transfers' },
  { day: 'Nov 25', value: 192, display: '192', unit: 'transfers' },
  { day: 'Nov 26', value: 204, display: '204', unit: 'transfers' },
  { day: 'Nov 27', value: 196, display: '196', unit: 'transfers' },
];

const SPARK_SUCCESS = [
  { day: 'Nov 20', value: 126, display: '126', unit: 'verified' },
  { day: 'Nov 21', value: 139, display: '139', unit: 'verified' },
  { day: 'Nov 22', value: 152, display: '152', unit: 'verified' },
  { day: 'Nov 23', value: 146, display: '146', unit: 'verified' },
  { day: 'Nov 24', value: 174, display: '174', unit: 'verified' },
  { day: 'Nov 25', value: 187, display: '187', unit: 'verified' },
  { day: 'Nov 26', value: 199, display: '199', unit: 'verified' },
  { day: 'Nov 27', value: 191, display: '191', unit: 'verified' },
];

const SPARK_FAILED = [
  { day: 'Nov 20', value: 6, display: '6', unit: 'blocked' },
  { day: 'Nov 21', value: 4.5, display: '5', unit: 'blocked' },
  { day: 'Nov 22', value: 5.2, display: '5', unit: 'blocked' },
  { day: 'Nov 23', value: 3.4, display: '3', unit: 'blocked' },
  { day: 'Nov 24', value: 4.8, display: '5', unit: 'blocked' },
  { day: 'Nov 25', value: 3.9, display: '4', unit: 'blocked' },
  { day: 'Nov 26', value: 4.6, display: '5', unit: 'blocked' },
  { day: 'Nov 27', value: 4.1, display: '4', unit: 'blocked' },
];

const SPARK_LATENCY = [
  { day: 'Nov 20', value: 17.4, display: '17.4 s', unit: '' },
  { day: 'Nov 21', value: 16.9, display: '16.9 s', unit: '' },
  { day: 'Nov 22', value: 16.2, display: '16.2 s', unit: '' },
  { day: 'Nov 23', value: 15.6, display: '15.6 s', unit: '' },
  { day: 'Nov 24', value: 15.0, display: '15.0 s', unit: '' },
  { day: 'Nov 25', value: 14.4, display: '14.4 s', unit: '' },
  { day: 'Nov 26', value: 14.0, display: '14.0 s', unit: '' },
  { day: 'Nov 27', value: 13.8, display: '13.8 s', unit: '' },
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
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${iconClass}`}>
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
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
              : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400'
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
  { id: 'shard-id', label: 'Identity Vault', sample: 'fullName · dob', y: 21, blocked: false, color: '#38bdf8' },
  { id: 'shard-kyc', label: 'e-KYC Token', sample: 'aadhaarLast4', y: 63, blocked: false, color: '#60a5fa' },
  { id: 'shard-fam', label: 'Family Graph', sample: 'familyTree · age', y: 107, blocked: false, color: '#2dd4bf' },
  { id: 'shard-pii', label: 'Restricted PII', sample: 'bank · biometric', y: 150, blocked: true, color: '#fb7185' },
];

const MINISTRY_PAYLOAD_PREVIEWS = {
  'DEPT-01': {
    code: 'UIDAI',
    scope: '{ "name": "R. Patil", "aadhaarLast4": "3921", "dob": "1958-04-12" }',
    masked: 'bankAccount · biometric · irisScan',
  },
  'DEPT-02': {
    code: 'MoHFW',
    scope: '{ "name": "S. Deshmukh", "bplCategory": "AAY", "familyTree": 4 }',
    masked: 'income · bankAccount · education',
  },
  'DEPT-03': {
    code: 'MoSP',
    scope: '{ "name": "V. Kulkarni", "ageProof": true, "ifscMasked": "SBIN••041" }',
    masked: 'medicalHistory · casteCertificate',
  },
  'DEPT-04': {
    code: 'MH-DB',
    scope: '{ "name": "N. More", "district": "Pune", "rationTier": "PHH" }',
    masked: 'bankAccount · biometric · aadhaarFull',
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
  const [cipherTag, setCipherTag] = useState('0x9f4a·cbb1·c320');
  const [blockedCount, setBlockedCount] = useState(32);

  const activeDept = useMemo(
    () => departments.find((d) => d.id === selectedDeptId) || departments[0],
    [departments, selectedDeptId]
  );

  const triggerCipherScramble = (seedLabel = 'sig') => {
    const alphabet = '0123456789abcdef';
    let ticks = 0;
    const timer = setInterval(() => {
      ticks += 1;
      const hex = () =>
        Array.from({ length: 4 }, (_, k) => alphabet[(ticks * 7 + k * 3 + seedLabel.length) % 16]).join('');
      setCipherTag(`0x${hex()}·${hex()}·${hex()}`);
      if (ticks >= 7) {
        clearInterval(timer);
      }
    }, 38);
  };

  const handleLeakDefenseTest = () => {
    setAttackPulse(true);
    setBlockedCount((c) => c + 1);
    triggerCipherScramble('deflect');
    notify('Zero-Leakage Firewall deflected unconsented bankAccount & biometric probe (0 bytes leaked)', 'emerald');
    setTimeout(() => setAttackPulse(false), 1200);
  };

  const activePreview = MINISTRY_PAYLOAD_PREVIEWS[activeDept?.id] || MINISTRY_PAYLOAD_PREVIEWS['DEPT-01'];

  return (
    <section
      className="relative flex min-h-[304px] flex-col justify-between overflow-hidden rounded-2xl border border-[#1a2b52] bg-[radial-gradient(ellipse_at_center,#102657_0%,#08142e_56%,#040917_100%)] p-5 text-white shadow-[0_20px_48px_-16px_rgba(6,16,42,0.55)] lg:col-span-7"
    >
      {/* Subtle Blueprint Grid + Ambient Aurora */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.22]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(56,189,248,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.16) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 left-1/2 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-colors duration-500 ${
          attackPulse ? 'bg-rose-500/30' : 'bg-emerald-500/20'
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
            <Cpu className="h-3 w-3 text-sky-400" /> {blockedCount} Probes Neutralized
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
              triggerCipherScramble('tx');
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
      <div className="relative z-10 my-2 flex items-center justify-between gap-2">
        {/* Left Vault Shards Column */}
        <div className="z-10 flex w-[136px] shrink-0 flex-col gap-1.5 sm:w-[152px]">
          {VAULT_SOURCE_SHARDS.map((shard) => (
            <div
              key={shard.id}
              className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 backdrop-blur-md transition ${
                shard.blocked
                  ? attackPulse
                    ? 'border-rose-400/80 bg-rose-950/60 shadow-[0_0_16px_rgba(244,63,94,0.45)]'
                    : 'border-rose-500/30 bg-rose-950/35'
                  : 'border-white/12 bg-white/[0.06] hover:border-sky-400/45'
              }`}
            >
              <div className="min-w-0">
                <p className="truncate text-[10.5px] font-bold text-white/95">{shard.label}</p>
                <p className={`truncate font-mono text-[9.5px] ${shard.blocked ? 'text-rose-300 line-through' : 'text-sky-200/75'}`}>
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
        <div className="relative hidden flex-1 items-center justify-center sm:flex" style={{ height: '176px' }}>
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
              <linearGradient id="cm-beam-out" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#34d399" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.7" />
              </linearGradient>
              <linearGradient id="cm-beam-block" x1="0%" y1="0%" x2="100%" y2="0%">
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
                    stroke={shard.blocked ? 'url(#cm-beam-block)' : 'url(#cm-beam-in)'}
                    strokeWidth={shard.blocked ? 1.5 : 1.75}
                    strokeDasharray={shard.blocked ? '4 4' : undefined}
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
                          style={{ transition: 'all 0.2s ease' }}
                        />
                        <path d="M-2.5 -2.5 L2.5 2.5 M2.5 -2.5 L-2.5 2.5" stroke="#fda4af" strokeWidth="1.5" strokeLinecap="round" />
                      </g>
                      <circle r={attackPulse ? '3.4' : '2.2'} fill="#fb7185" opacity={attackPulse ? '1' : '0.65'}>
                        <animateMotion dur={attackPulse ? '0.65s' : '2.6s'} repeatCount="indefinite">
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
                    style={{ transition: 'all 0.25s ease' }}
                  />
                  <circle
                    r={isSelected ? '3.2' : '2'}
                    fill={isSelected ? '#34d399' : '#7dd3fc'}
                    opacity={isSelected ? 1 : 0.45}
                  >
                    <animateMotion
                      dur={isSelected ? '1.35s' : `${2.3 + idx * 0.25}s`}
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
                    ? 'scale-110 border-rose-400 bg-rose-950/90 shadow-rose-500/40'
                    : 'border-emerald-400/50 bg-[#0b1f3b] shadow-emerald-500/25'
                }`}
              >
                <img src={praamanIcon} alt="PRAAMAN Core" className="h-7 w-7 object-contain" />
                <span className="mt-0.5 font-mono text-[7px] font-extrabold tracking-widest text-emerald-300">
                  AES-256
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Interactive 4 Ministry Endpoints */}
        <div className="z-10 flex w-[132px] shrink-0 flex-col gap-1.5 sm:w-[144px]">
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
                    ? 'border-emerald-400/80 bg-emerald-500/18 shadow-[0_0_16px_rgba(16,185,129,0.28)]'
                    : 'border-white/12 bg-white/[0.06] hover:border-sky-400/45 hover:bg-white/[0.1]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <DepartmentLogo targetName={d.name} boxClassName="h-6 w-6 rounded-lg bg-white" iconScale="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-bold text-white">{getDeptShortCode(d.name)}</p>
                    <p className="font-mono text-[9.5px] text-emerald-300/90">{d.latencyMs} ms</p>
                  </div>
                </div>
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full transition ${
                    isSelected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-white/30'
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
          <span className="truncate text-sky-200/90">{activePreview.scope}</span>
        </div>

        <div className="flex shrink-0 items-center gap-2 font-mono text-[10px]">
          <span className="hidden rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-300 md:inline">
            MASKED: {activePreview.masked}
          </span>
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-slate-300">{cipherTag}</span>
        </div>
      </div>
    </section>
  );
}


export default function PortalDataTransferPage() {
  return <div className="p-6" />;
}
