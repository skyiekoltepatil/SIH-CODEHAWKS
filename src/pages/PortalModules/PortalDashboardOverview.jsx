import { useContext, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Clock, CheckCircle2, XCircle, ChevronDown, Users, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { AuthContext } from '../../context/AuthContext';
import { usePortalOps } from '../../context/PortalOpsContext';
import indiaGovBanner from '../../assets/india_gov_banner.jpg';
import indiaEmblem from '../../assets/emblem-of-india.svg';
import {
  AreaChart,
  Area,
  XAxis,
  Grid,
  ChartTooltip,
  IndiaStateMap,
  Legend,
  LegendItemComponent,
  LegendMarker,
  LegendLabel,
  LegendValue,
  LegendProgress,
  AreaSparkline,
  LineSparkline,
  BarSparkline,
  useSparklineHover,
} from '../../components/ui/charts';

const ADMIN_SERIES_30D = [
  { label: 'Nov 01', received: 1420, approved: 1080, rejected: 145 },
  { label: 'Nov 03', received: 1680, approved: 1290, rejected: 162 },
  { label: 'Nov 05', received: 1540, approved: 1190, rejected: 148 },
  { label: 'Nov 07', received: 1920, approved: 1510, rejected: 175 },
  { label: 'Nov 08', received: 1840, approved: 1460, rejected: 168 },
  { label: 'Nov 10', received: 2290, approved: 1820, rejected: 195 },
  { label: 'Nov 12', received: 2150, approved: 1710, rejected: 188 },
  { label: 'Nov 14', received: 2610, approved: 2140, rejected: 218 },
  { label: 'Nov 16', received: 2490, approved: 2050, rejected: 205 },
  { label: 'Nov 18', received: 2940, approved: 2460, rejected: 234 },
  { label: 'Nov 20', received: 2790, approved: 2340, rejected: 222 },
  { label: 'Nov 22', received: 3280, approved: 2790, rejected: 251 },
  { label: 'Nov 24', received: 3120, approved: 2660, rejected: 238 },
  { label: 'Nov 26', received: 3690, approved: 3180, rejected: 269 },
  { label: 'Nov 28', received: 3540, approved: 3060, rejected: 258 },
  { label: 'Nov 30', received: 4140, approved: 3590, rejected: 295 },
];

const ADMIN_SERIES_6M = [
  { label: 'Jun 01', received: 1620, approved: 1280, rejected: 145 },
  { label: 'Jun 15', received: 1890, approved: 1520, rejected: 164 },
  { label: 'Jul 01', received: 1780, approved: 1440, rejected: 152 },
  { label: 'Jul 15', received: 2240, approved: 1860, rejected: 184 },
  { label: 'Aug 01', received: 2110, approved: 1760, rejected: 171 },
  { label: 'Aug 15', received: 2690, approved: 2260, rejected: 206 },
  { label: 'Sep 01', received: 2540, approved: 2140, rejected: 194 },
  { label: 'Sep 15', received: 3180, approved: 2720, rejected: 229 },
  { label: 'Oct 01', received: 3010, approved: 2590, rejected: 218 },
  { label: 'Oct 15', received: 3740, approved: 3250, rejected: 256 },
  { label: 'Nov 01', received: 3590, approved: 3120, rejected: 244 },
  { label: 'Nov 15', received: 4320, approved: 3790, rejected: 278 },
  { label: 'Nov 30', received: 4920, approved: 4320, rejected: 292 },
];

const OFFICER_SERIES_30D = [
  { label: 'Nov 01', received: 2180, approved: 1840, rejected: 210 },
  { label: 'Nov 03', received: 2540, approved: 2150, rejected: 235 },
  { label: 'Nov 05', received: 2390, approved: 2040, rejected: 218 },
  { label: 'Nov 07', received: 2960, approved: 2560, rejected: 255 },
  { label: 'Nov 09', received: 2810, approved: 2450, rejected: 240 },
  { label: 'Nov 11', received: 3480, approved: 3060, rejected: 278 },
  { label: 'Nov 13', received: 3320, approved: 2940, rejected: 262 },
  { label: 'Nov 15', received: 4090, approved: 3640, rejected: 298 },
  { label: 'Nov 17', received: 3910, approved: 3510, rejected: 284 },
  { label: 'Nov 19', received: 4680, approved: 4230, rejected: 322 },
  { label: 'Nov 21', received: 4490, approved: 4090, rejected: 308 },
  { label: 'Nov 23', received: 5210, approved: 4780, rejected: 341 },
  { label: 'Nov 25', received: 5040, approved: 4650, rejected: 326 },
  { label: 'Nov 27', received: 5790, approved: 5390, rejected: 354 },
  { label: 'Nov 29', received: 5620, approved: 5250, rejected: 342 },
  { label: 'Nov 30', received: 6340, approved: 5982, rejected: 358 },
];

const OFFICER_SERIES_6M = [
  { label: 'Jun 01', received: 2450, approved: 2120, rejected: 215 },
  { label: 'Jun 15', received: 2820, approved: 2460, rejected: 238 },
  { label: 'Jul 01', received: 2690, approved: 2350, rejected: 224 },
  { label: 'Jul 15', received: 3340, approved: 2960, rejected: 262 },
  { label: 'Aug 01', received: 3180, approved: 2840, rejected: 248 },
  { label: 'Aug 15', received: 3960, approved: 3580, rejected: 286 },
  { label: 'Sep 01', received: 3790, approved: 3440, rejected: 274 },
  { label: 'Sep 15', received: 4590, approved: 4190, rejected: 312 },
  { label: 'Oct 01', received: 4420, approved: 4060, rejected: 298 },
  { label: 'Oct 15', received: 5290, approved: 4890, rejected: 334 },
  { label: 'Nov 01', received: 5120, approved: 4750, rejected: 321 },
  { label: 'Nov 15', received: 5890, approved: 5510, rejected: 348 },
  { label: 'Nov 30', received: 6340, approved: 5982, rejected: 358 },
];

const STATE_METRICS_ADMIN = [
  { key: 'utilization', label: 'Utilization' },
  { key: 'approval', label: 'Approval' },
  { key: 'reach', label: 'Coverage' },
  { key: 'speed', label: 'SLA Speed' },
  { key: 'ekyc', label: 'e-KYC Rate' },
];

const STATE_METRICS_OFFICER = [
  { key: 'volume', label: 'Volume' },
  { key: 'sla', label: 'SLA Match' },
  { key: 'kyc', label: 'e-KYC Match' },
  { key: 'docs', label: 'Doc Clarity' },
  { key: 'accuracy', label: 'Accuracy' },
];

function DashboardKpiCard({ card }) {
  const CardIcon = card.icon;
  const { index, datum, isHovering, sparklineProps } = useSparklineHover();

  const shownPeriod = isHovering && datum ? datum.pointLabel : 'Day 30';
  const shownValue = isHovering && datum ? datum.display : card.value;

  return (
    <Link
      to={card.to}
      className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-[#0b101d]"
    >
      {/* Top row: Icon + Metric Label (left) | Period/Day tag (right) */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-2">
          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${card.bg}`}>
            <CardIcon className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-[13px] font-medium text-slate-500 dark:text-slate-400">
            {card.label}
          </span>
        </span>
        <span className="shrink-0 font-mono text-[11.5px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
          {shownPeriod}
        </span>
      </div>

      {/* Second row: Big tabular value + inline delta arrow matching Image 4 */}
      <div className="mt-2 flex items-baseline gap-2.5">
        <p className="font-mono text-[26px] font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
          {shownValue}
        </p>
        <span
          className={`inline-flex items-center gap-0.5 text-[12px] font-bold tabular-nums ${
            card.positive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'
          }`}
        >
          {card.positive ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
          {card.delta.replace(/^[+-]/, '')}
        </span>
      </div>

      {/* Bottom full-width large sparkline */}
      <div className="mt-3 w-full" aria-hidden="true">
        {card.sparkType === 'bar' ? (
          <BarSparkline
            data={card.sparkData}
            dataKey="value"
            height={54}
            barGap={3}
            barRadius={2.5}
            color={card.sparkColor}
            hoverIndex={index}
            {...sparklineProps}
          />
        ) : card.sparkType === 'line' ? (
          <LineSparkline
            data={card.sparkData}
            dataKey="value"
            height={54}
            strokeWidth={2}
            endDot
            color={card.sparkColor}
            hoverIndex={index}
            {...sparklineProps}
          />
        ) : (
          <AreaSparkline
            data={card.sparkData}
            dataKey="value"
            height={54}
            strokeWidth={2}
            fill="gradient"
            fillOpacity={0.34}
            color={card.sparkColor}
            hoverIndex={index}
            {...sparklineProps}
          />
        )}
      </div>
    </Link>
  );
}

export default function PortalDashboardOverview() {
  return <div className="p-6" />;
}
