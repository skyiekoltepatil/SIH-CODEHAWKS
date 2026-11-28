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


export default function PortalDataTransferPage() {
  return <div className="p-6" />;
}
