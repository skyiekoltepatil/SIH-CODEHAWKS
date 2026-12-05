import { useContext, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import CustomSelect from "../../components/CustomSelect";
import {
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  Users,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { usePortalOps } from "../../context/PortalOpsContext";
import indiaGovBanner from "../../assets/india_gov_banner.jpg";
import indiaEmblem from "../../assets/emblem-of-india.svg";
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
} from "../../components/ui/charts";

const ADMIN_SERIES_30D = [
  { label: "Nov 01", received: 1420, approved: 1080, rejected: 145 },
  { label: "Nov 03", received: 1680, approved: 1290, rejected: 162 },
  { label: "Nov 05", received: 1540, approved: 1190, rejected: 148 },
  { label: "Nov 07", received: 1920, approved: 1510, rejected: 175 },
  { label: "Nov 08", received: 1840, approved: 1460, rejected: 168 },
  { label: "Nov 10", received: 2290, approved: 1820, rejected: 195 },
  { label: "Nov 12", received: 2150, approved: 1710, rejected: 188 },
  { label: "Nov 14", received: 2610, approved: 2140, rejected: 218 },
  { label: "Nov 16", received: 2490, approved: 2050, rejected: 205 },
  { label: "Nov 18", received: 2940, approved: 2460, rejected: 234 },
  { label: "Nov 20", received: 2790, approved: 2340, rejected: 222 },
  { label: "Nov 22", received: 3280, approved: 2790, rejected: 251 },
  { label: "Nov 24", received: 3120, approved: 2660, rejected: 238 },
  { label: "Nov 26", received: 3690, approved: 3180, rejected: 269 },
  { label: "Nov 28", received: 3540, approved: 3060, rejected: 258 },
  { label: "Nov 30", received: 4140, approved: 3590, rejected: 295 },
];

const ADMIN_SERIES_6M = [
  { label: "Jun 01", received: 1620, approved: 1280, rejected: 145 },
  { label: "Jun 15", received: 1890, approved: 1520, rejected: 164 },
  { label: "Jul 01", received: 1780, approved: 1440, rejected: 152 },
  { label: "Jul 15", received: 2240, approved: 1860, rejected: 184 },
  { label: "Aug 01", received: 2110, approved: 1760, rejected: 171 },
  { label: "Aug 15", received: 2690, approved: 2260, rejected: 206 },
  { label: "Sep 01", received: 2540, approved: 2140, rejected: 194 },
  { label: "Sep 15", received: 3180, approved: 2720, rejected: 229 },
  { label: "Oct 01", received: 3010, approved: 2590, rejected: 218 },
  { label: "Oct 15", received: 3740, approved: 3250, rejected: 256 },
  { label: "Nov 01", received: 3590, approved: 3120, rejected: 244 },
  { label: "Nov 15", received: 4320, approved: 3790, rejected: 278 },
  { label: "Nov 30", received: 4920, approved: 4320, rejected: 292 },
];

const OFFICER_SERIES_30D = [
  { label: "Nov 01", received: 2180, approved: 1840, rejected: 210 },
  { label: "Nov 03", received: 2540, approved: 2150, rejected: 235 },
  { label: "Nov 05", received: 2390, approved: 2040, rejected: 218 },
  { label: "Nov 07", received: 2960, approved: 2560, rejected: 255 },
  { label: "Nov 09", received: 2810, approved: 2450, rejected: 240 },
  { label: "Nov 11", received: 3480, approved: 3060, rejected: 278 },
  { label: "Nov 13", received: 3320, approved: 2940, rejected: 262 },
  { label: "Nov 15", received: 4090, approved: 3640, rejected: 298 },
  { label: "Nov 17", received: 3910, approved: 3510, rejected: 284 },
  { label: "Nov 19", received: 4680, approved: 4230, rejected: 322 },
  { label: "Nov 21", received: 4490, approved: 4090, rejected: 308 },
  { label: "Nov 23", received: 5210, approved: 4780, rejected: 341 },
  { label: "Nov 25", received: 5040, approved: 4650, rejected: 326 },
  { label: "Nov 27", received: 5790, approved: 5390, rejected: 354 },
  { label: "Nov 29", received: 5620, approved: 5250, rejected: 342 },
  { label: "Nov 30", received: 6340, approved: 5982, rejected: 358 },
];

const OFFICER_SERIES_6M = [
  { label: "Jun 01", received: 2450, approved: 2120, rejected: 215 },
  { label: "Jun 15", received: 2820, approved: 2460, rejected: 238 },
  { label: "Jul 01", received: 2690, approved: 2350, rejected: 224 },
  { label: "Jul 15", received: 3340, approved: 2960, rejected: 262 },
  { label: "Aug 01", received: 3180, approved: 2840, rejected: 248 },
  { label: "Aug 15", received: 3960, approved: 3580, rejected: 286 },
  { label: "Sep 01", received: 3790, approved: 3440, rejected: 274 },
  { label: "Sep 15", received: 4590, approved: 4190, rejected: 312 },
  { label: "Oct 01", received: 4420, approved: 4060, rejected: 298 },
  { label: "Oct 15", received: 5290, approved: 4890, rejected: 334 },
  { label: "Nov 01", received: 5120, approved: 4750, rejected: 321 },
  { label: "Nov 15", received: 5890, approved: 5510, rejected: 348 },
  { label: "Nov 30", received: 6340, approved: 5982, rejected: 358 },
];

const STATE_METRICS_ADMIN = [
  { key: "utilization", label: "Utilization" },
  { key: "approval", label: "Approval" },
  { key: "reach", label: "Coverage" },
  { key: "speed", label: "SLA Speed" },
  { key: "ekyc", label: "e-KYC Rate" },
];

const STATE_METRICS_OFFICER = [
  { key: "volume", label: "Volume" },
  { key: "sla", label: "SLA Match" },
  { key: "kyc", label: "e-KYC Match" },
  { key: "docs", label: "Doc Clarity" },
  { key: "accuracy", label: "Accuracy" },
];

function DashboardKpiCard({ card }) {
  const CardIcon = card.icon;
  const { index, datum, isHovering, sparklineProps } = useSparklineHover();

  const shownPeriod = isHovering && datum ? datum.pointLabel : "Day 30";
  const shownValue = isHovering && datum ? datum.display : card.value;

  return (
    <Link
      to={card.to}
      className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-[#0b101d]"
    >
      {/* Top row: Icon + Metric Label (left) | Period/Day tag (right) */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-2">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${card.bg}`}
          >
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
            card.positive
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-rose-500 dark:text-rose-400"
          }`}
        >
          {card.positive ? (
            <ArrowUpRight className="h-3.5 w-3.5" />
          ) : (
            <ArrowDownRight className="h-3.5 w-3.5" />
          )}
          {card.delta.replace(/^[+-]/, "")}
        </span>
      </div>

      {/* Bottom full-width large sparkline */}
      <div className="mt-3 w-full" aria-hidden="true">
        {card.sparkType === "bar" ? (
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
        ) : card.sparkType === "line" ? (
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

export default function PortalDashboardOverview({ roleMode = "admin" }) {
  const { user } = useContext(AuthContext);
  const { ops } = usePortalOps();
  const [range, setRange] = useState("Last 30 Days");
  const [hoveredStateIdx, setHoveredStateIdx] = useState(null);
  const [selectedMetricKey, setSelectedMetricKey] = useState(null);
  const [hoveredLineKey, setHoveredLineKey] = useState(null);

  const isAdmin = roleMode === "admin";
  const stateMetrics = isAdmin ? STATE_METRICS_ADMIN : STATE_METRICS_OFFICER;
  const activeMetricKey = stateMetrics.some((m) => m.key === selectedMetricKey)
    ? selectedMetricKey
    : stateMetrics[0].key;
  const basePath = isAdmin ? "/admin" : "/officer";
  const appsPath = `${basePath}/applications`;
  const citizensPath = `${basePath}/citizens`;
  const verifPath = `${basePath}/verification`;
  const displayName =
    user?.name || (isAdmin ? "Bhushan Kolte" : "Shri Rajeshwar Kulkarni");
  const titleText = isAdmin ? "Admin Dashboard" : "Officer Dashboard";

  const counts = useMemo(() => {
    const pending = ops.applications.filter(
      (a) =>
        a.status === "Pending" ||
        a.status === "In Review" ||
        a.status === "Escalated",
    ).length;
    const approved = ops.applications.filter(
      (a) => a.status === "Approved",
    ).length;
    const rejected = ops.applications.filter(
      (a) => a.status === "Rejected",
    ).length;
    const verifiedDocs = ops.kycDocuments.filter(
      (d) => d.status === "Verified",
    ).length;
    const pendingDocs = ops.kycDocuments.filter(
      (d) => d.status !== "Verified",
    ).length;
    return {
      total: ops.applications.length,
      pending,
      approved,
      rejected,
      verifiedDocs,
      pendingDocs,
    };
  }, [ops.applications, ops.kycDocuments]);

  const activeAppsFormatted = (6334 + counts.total).toLocaleString("en-IN");

  const trendData = useMemo(() => {
    if (isAdmin) {
      const base =
        range === "Last 30 Days" ? ADMIN_SERIES_30D : ADMIN_SERIES_6M;
      return base.map((pt, idx) =>
        idx === base.length - 1
          ? {
              ...pt,
              received: pt.received + counts.total,
              approved: pt.approved + counts.approved,
              rejected: pt.rejected + counts.rejected,
            }
          : pt,
      );
    }

    const base =
      range === "Last 30 Days" ? OFFICER_SERIES_30D : OFFICER_SERIES_6M;
    return base.map((pt, idx) =>
      idx === base.length - 1
        ? {
            ...pt,
            received: 6334 + counts.total,
            approved: 5980 + counts.verifiedDocs,
            rejected: 355 + counts.rejected,
          }
        : pt,
    );
  }, [
    isAdmin,
    range,
    counts.total,
    counts.approved,
    counts.rejected,
    counts.verifiedDocs,
  ]);

  const lineLegend = useMemo(
    () => [
      { key: "received", label: "Received", color: "#2563eb" },
      { key: "approved", label: "Approved", color: "#10b981" },
      { key: "rejected", label: "Rejected", color: "#ef4444" },
    ],
    [],
  );

  const stateMapData = useMemo(() => {
    if (isAdmin) {
      return [
        {
          id: "mh",
          label: "Maharashtra",
          count: 12834 + counts.total,
          color: "#1d4ed8",
          values: {
            utilization: 92,
            approval: 88,
            reach: 90,
            speed: 82,
            ekyc: 94,
          },
        },
        {
          id: "up",
          label: "Uttar Pradesh",
          count: 8420 + counts.approved * 12,
          color: "#2563eb",
          values: {
            utilization: 84,
            approval: 81,
            reach: 86,
            speed: 78,
            ekyc: 88,
          },
        },
        {
          id: "ka",
          label: "Karnataka",
          count: 5921,
          color: "#3b82f6",
          values: {
            utilization: 76,
            approval: 83,
            reach: 72,
            speed: 80,
            ekyc: 86,
          },
        },
        {
          id: "gj",
          label: "Gujarat",
          count: 4803,
          color: "#0d9488",
          values: {
            utilization: 68,
            approval: 79,
            reach: 69,
            speed: 85,
            ekyc: 84,
          },
        },
        {
          id: "tn",
          label: "Tamil Nadu",
          count: 4119,
          color: "#f59e0b",
          values: {
            utilization: 62,
            approval: 75,
            reach: 64,
            speed: 74,
            ekyc: 79,
          },
        },
      ];
    }

    const activeTotal = 6334 + counts.total;
    return [
      {
        id: "mh",
        label: "Maharashtra",
        count: activeTotal,
        color: "#1d4ed8",
        values: { volume: 94, sla: 90, kyc: 96, docs: 92, accuracy: 95 },
      },
      {
        id: "up",
        label: "Uttar Pradesh",
        count: 4890,
        color: "#10b981",
        values: { volume: 82, sla: 84, kyc: 87, docs: 83, accuracy: 88 },
      },
      {
        id: "ka",
        label: "Karnataka",
        count: 3740,
        color: "#2563eb",
        values: { volume: 74, sla: 86, kyc: 89, docs: 81, accuracy: 86 },
      },
      {
        id: "gj",
        label: "Gujarat",
        count: 3120,
        color: "#0d9488",
        values: { volume: 68, sla: 88, kyc: 84, docs: 79, accuracy: 84 },
      },
      {
        id: "tn",
        label: "Tamil Nadu",
        count: 2680,
        color: "#f59e0b",
        values: { volume: 59, sla: 81, kyc: 78, docs: 75, accuracy: 82 },
      },
    ];
  }, [isAdmin, counts.approved, counts.total]);

  const legendItems = useMemo(
    () =>
      stateMapData.map((s) => ({
        label: s.label,
        value: s.values[activeMetricKey] ?? 0,
        maxValue: 100,
        color: s.color,
      })),
    [stateMapData, activeMetricKey],
  );

  const kpiCards = useMemo(() => {
    if (isAdmin) {
      return [
        {
          label: "Total Applications",
          value: (12834 + counts.total).toLocaleString("en-IN"),
          delta: "+12.6%",
          positive: true,
          icon: FileText,
          bg: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
          to: appsPath,
          sparkType: "area",
          sparkColor: "#2563eb",
          sparkData: [
            { value: 8420, pointLabel: "Day 02", display: "8,420" },
            { value: 8910, pointLabel: "Day 04", display: "8,910" },
            { value: 8650, pointLabel: "Day 06", display: "8,650" },
            { value: 9380, pointLabel: "Day 08", display: "9,380" },
            { value: 9120, pointLabel: "Day 10", display: "9,120" },
            { value: 10240, pointLabel: "Day 12", display: "10,240" },
            { value: 9980, pointLabel: "Day 14", display: "9,980" },
            { value: 10720, pointLabel: "Day 16", display: "10,720" },
            { value: 11290, pointLabel: "Day 18", display: "11,290" },
            { value: 10840, pointLabel: "Day 20", display: "10,840" },
            { value: 11680, pointLabel: "Day 22", display: "11,680" },
            { value: 12350, pointLabel: "Day 24", display: "12,350" },
            { value: 11990, pointLabel: "Day 26", display: "11,990" },
            { value: 12490, pointLabel: "Day 28", display: "12,490" },
            {
              value: 12834 + counts.total,
              pointLabel: "Day 30",
              display: (12834 + counts.total).toLocaleString("en-IN"),
            },
          ],
        },
        {
          label: "Pending Review",
          value: (1239 + counts.pending).toLocaleString("en-IN"),
          delta: "-5.4%",
          positive: false,
          icon: Clock,
          bg: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
          to: appsPath,
          sparkType: "line",
          sparkColor: "#f59e0b",
          sparkData: [
            { value: 1580, pointLabel: "Day 02", display: "1,580" },
            { value: 1620, pointLabel: "Day 04", display: "1,620" },
            { value: 1490, pointLabel: "Day 06", display: "1,490" },
            { value: 1540, pointLabel: "Day 08", display: "1,540" },
            { value: 1430, pointLabel: "Day 10", display: "1,430" },
            { value: 1510, pointLabel: "Day 12", display: "1,510" },
            { value: 1390, pointLabel: "Day 14", display: "1,390" },
            { value: 1440, pointLabel: "Day 16", display: "1,440" },
            { value: 1350, pointLabel: "Day 18", display: "1,350" },
            { value: 1380, pointLabel: "Day 20", display: "1,380" },
            { value: 1290, pointLabel: "Day 22", display: "1,290" },
            { value: 1330, pointLabel: "Day 24", display: "1,330" },
            { value: 1275, pointLabel: "Day 26", display: "1,275" },
            { value: 1260, pointLabel: "Day 28", display: "1,260" },
            {
              value: 1239 + counts.pending,
              pointLabel: "Day 30",
              display: (1239 + counts.pending).toLocaleString("en-IN"),
            },
          ],
        },
        {
          label: "Approved",
          value: (10981 + counts.approved).toLocaleString("en-IN"),
          delta: "+18.9%",
          positive: true,
          icon: CheckCircle2,
          bg: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
          to: appsPath,
          sparkType: "bar",
          sparkColor: "#10b981",
          sparkData: [
            { value: 6820, pointLabel: "Day 02", display: "6,820" },
            { value: 7140, pointLabel: "Day 04", display: "7,140" },
            { value: 6990, pointLabel: "Day 06", display: "6,990" },
            { value: 7580, pointLabel: "Day 08", display: "7,580" },
            { value: 7890, pointLabel: "Day 10", display: "7,890" },
            { value: 8210, pointLabel: "Day 12", display: "8,210" },
            { value: 8040, pointLabel: "Day 14", display: "8,040" },
            { value: 8670, pointLabel: "Day 16", display: "8,670" },
            { value: 8950, pointLabel: "Day 18", display: "8,950" },
            { value: 9320, pointLabel: "Day 20", display: "9,320" },
            { value: 9190, pointLabel: "Day 22", display: "9,190" },
            { value: 9740, pointLabel: "Day 24", display: "9,740" },
            { value: 10210, pointLabel: "Day 26", display: "10,210" },
            { value: 10590, pointLabel: "Day 28", display: "10,590" },
            {
              value: 10981 + counts.approved,
              pointLabel: "Day 30",
              display: (10981 + counts.approved).toLocaleString("en-IN"),
            },
          ],
        },
        {
          label: "Rejected",
          value: (614 + counts.rejected).toLocaleString("en-IN"),
          delta: "-2.1%",
          positive: false,
          icon: XCircle,
          bg: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
          to: appsPath,
          sparkType: "line",
          sparkColor: "#ef4444",
          sparkData: [
            { value: 740, pointLabel: "Day 02", display: "740" },
            { value: 720, pointLabel: "Day 04", display: "720" },
            { value: 760, pointLabel: "Day 06", display: "760" },
            { value: 705, pointLabel: "Day 08", display: "705" },
            { value: 685, pointLabel: "Day 10", display: "685" },
            { value: 715, pointLabel: "Day 12", display: "715" },
            { value: 675, pointLabel: "Day 14", display: "675" },
            { value: 655, pointLabel: "Day 16", display: "655" },
            { value: 680, pointLabel: "Day 18", display: "680" },
            { value: 645, pointLabel: "Day 20", display: "645" },
            { value: 635, pointLabel: "Day 22", display: "635" },
            { value: 650, pointLabel: "Day 24", display: "650" },
            { value: 628, pointLabel: "Day 26", display: "628" },
            { value: 620, pointLabel: "Day 28", display: "620" },
            {
              value: 614 + counts.rejected,
              pointLabel: "Day 30",
              display: (614 + counts.rejected).toLocaleString("en-IN"),
            },
          ],
        },
      ];
    }

    return [
      {
        label: "Total Citizens",
        value: (24884 + ops.citizens.length).toLocaleString("en-IN"),
        delta: "+2.8%",
        positive: true,
        icon: Users,
        bg: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
        to: citizensPath,
        sparkType: "area",
        sparkColor: "#2563eb",
        sparkData: [
          { value: 21400, pointLabel: "Day 02", display: "21,400" },
          { value: 21820, pointLabel: "Day 04", display: "21,820" },
          { value: 21610, pointLabel: "Day 06", display: "21,610" },
          { value: 22240, pointLabel: "Day 08", display: "22,240" },
          { value: 22010, pointLabel: "Day 10", display: "22,010" },
          { value: 22890, pointLabel: "Day 12", display: "22,890" },
          { value: 22680, pointLabel: "Day 14", display: "22,680" },
          { value: 23310, pointLabel: "Day 16", display: "23,310" },
          { value: 23740, pointLabel: "Day 18", display: "23,740" },
          { value: 23490, pointLabel: "Day 20", display: "23,490" },
          { value: 24010, pointLabel: "Day 22", display: "24,010" },
          { value: 24380, pointLabel: "Day 24", display: "24,380" },
          { value: 24190, pointLabel: "Day 26", display: "24,190" },
          { value: 24590, pointLabel: "Day 28", display: "24,590" },
          {
            value: 24884 + ops.citizens.length,
            pointLabel: "Day 30",
            display: (24884 + ops.citizens.length).toLocaleString("en-IN"),
          },
        ],
      },
      {
        label: "Active Applications",
        value: activeAppsFormatted,
        delta: "+4.1%",
        positive: true,
        icon: FileText,
        bg: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400",
        to: appsPath,
        sparkType: "area",
        sparkColor: "#4f46e5",
        sparkData: [
          { value: 4920, pointLabel: "Day 02", display: "4,920" },
          { value: 5110, pointLabel: "Day 04", display: "5,110" },
          { value: 4990, pointLabel: "Day 06", display: "4,990" },
          { value: 5340, pointLabel: "Day 08", display: "5,340" },
          { value: 5210, pointLabel: "Day 10", display: "5,210" },
          { value: 5580, pointLabel: "Day 12", display: "5,580" },
          { value: 5470, pointLabel: "Day 14", display: "5,470" },
          { value: 5820, pointLabel: "Day 16", display: "5,820" },
          { value: 5990, pointLabel: "Day 18", display: "5,990" },
          { value: 5840, pointLabel: "Day 20", display: "5,840" },
          { value: 6040, pointLabel: "Day 22", display: "6,040" },
          { value: 6190, pointLabel: "Day 24", display: "6,190" },
          { value: 6080, pointLabel: "Day 26", display: "6,080" },
          { value: 6230, pointLabel: "Day 28", display: "6,230" },
          {
            value: 6334 + counts.total,
            pointLabel: "Day 30",
            display: activeAppsFormatted,
          },
        ],
      },
      {
        label: "Verified Records",
        value: (5980 + counts.verifiedDocs).toLocaleString("en-IN"),
        delta: "+5.8%",
        positive: true,
        icon: CheckCircle2,
        bg: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
        to: verifPath,
        sparkType: "bar",
        sparkColor: "#10b981",
        sparkData: [
          { value: 4510, pointLabel: "Day 02", display: "4,510" },
          { value: 4680, pointLabel: "Day 04", display: "4,680" },
          { value: 4590, pointLabel: "Day 06", display: "4,590" },
          { value: 4820, pointLabel: "Day 08", display: "4,820" },
          { value: 4990, pointLabel: "Day 10", display: "4,990" },
          { value: 5110, pointLabel: "Day 12", display: "5,110" },
          { value: 5040, pointLabel: "Day 14", display: "5,040" },
          { value: 5290, pointLabel: "Day 16", display: "5,290" },
          { value: 5430, pointLabel: "Day 18", display: "5,430" },
          { value: 5560, pointLabel: "Day 20", display: "5,560" },
          { value: 5490, pointLabel: "Day 22", display: "5,490" },
          { value: 5690, pointLabel: "Day 24", display: "5,690" },
          { value: 5790, pointLabel: "Day 26", display: "5,790" },
          { value: 5890, pointLabel: "Day 28", display: "5,890" },
          {
            value: 5980 + counts.verifiedDocs,
            pointLabel: "Day 30",
            display: (5980 + counts.verifiedDocs).toLocaleString("en-IN"),
          },
        ],
      },
      {
        label: "Pending Verification",
        value: (355 + counts.pendingDocs).toLocaleString("en-IN"),
        delta: "-6.2%",
        positive: false,
        icon: Clock,
        bg: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
        to: verifPath,
        sparkType: "line",
        sparkColor: "#ef4444",
        sparkData: [
          { value: 495, pointLabel: "Day 02", display: "495" },
          { value: 478, pointLabel: "Day 04", display: "478" },
          { value: 505, pointLabel: "Day 06", display: "505" },
          { value: 465, pointLabel: "Day 08", display: "465" },
          { value: 448, pointLabel: "Day 10", display: "448" },
          { value: 462, pointLabel: "Day 12", display: "462" },
          { value: 432, pointLabel: "Day 14", display: "432" },
          { value: 418, pointLabel: "Day 16", display: "418" },
          { value: 435, pointLabel: "Day 18", display: "435" },
          { value: 402, pointLabel: "Day 20", display: "402" },
          { value: 392, pointLabel: "Day 22", display: "392" },
          { value: 405, pointLabel: "Day 24", display: "405" },
          { value: 378, pointLabel: "Day 26", display: "378" },
          { value: 368, pointLabel: "Day 28", display: "368" },
          {
            value: 355 + counts.pendingDocs,
            pointLabel: "Day 30",
            display: (355 + counts.pendingDocs).toLocaleString("en-IN"),
          },
        ],
      },
    ];
  }, [
    isAdmin,
    counts.total,
    counts.pending,
    counts.approved,
    counts.rejected,
    counts.verifiedDocs,
    counts.pendingDocs,
    ops.citizens.length,
    activeAppsFormatted,
    appsPath,
    citizensPath,
    verifPath,
  ]);

  return (
    <div className="w-full space-y-6">
      {/* Breadcrumb + Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium text-slate-400">
            {isAdmin ? "Dashboard" : "Officer"} &rsaquo;{" "}
            <span className="text-slate-600 dark:text-slate-300">
              {isAdmin ? "Admin Dashboard" : "Dashboard"}
            </span>
          </p>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
            {titleText}
          </h1>
          <p className="mt-0.5 text-[13.5px] text-slate-500 dark:text-slate-400">
            {isAdmin
              ? "Manage citizens, applications, schemes, and system operations."
              : "Central control for service delivery, verification, and inter-department coordination."}
          </p>
        </div>

        <CustomSelect
          value={range}
          onChange={(e) => setRange(e.target.value)}
          aria-label="Select dashboard reporting period"
          className="rounded-xl border border-slate-200 bg-white py-2 pl-4 pr-3.5 text-[13px] font-semibold text-slate-700 shadow-2xs outline-none hover:border-slate-300 dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-200 cursor-pointer"
        >
          <option value="Last 30 Days">Last 30 Days</option>
          <option value="Last 6 Months">Last 6 Months</option>
        </CustomSelect>
      </div>

      {/* Hero Welcome Banner Card */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-[#0b2247] shadow-sm dark:border-white/10 dark:bg-[#0f172a]">
        <img
          src={indiaGovBanner}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-right opacity-85 dark:opacity-35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background: isAdmin
              ? "linear-gradient(95deg, #2b456d 0%, rgba(49, 76, 118, 0.92) 38%, rgba(49, 76, 118, 0.52) 72%, rgba(49, 76, 118, 0.12) 100%)"
              : "linear-gradient(95deg, #0b1b36 0%, rgba(16, 40, 82, 0.92) 45%, rgba(16, 40, 82, 0.50) 76%, rgba(16, 40, 82, 0.14) 100%)",
          }}
        />

        <div className="relative z-10 flex flex-col justify-between gap-5 px-7 py-7 text-white sm:flex-row sm:items-center sm:px-9">
          <div className="flex items-center gap-5">
            {isAdmin && (
              <img
                src={indiaEmblem}
                alt="State Emblem of India"
                className="hidden h-20 w-auto shrink-0 object-contain brightness-0 invert opacity-90 sm:block"
              />
            )}
            <div>
              {isAdmin ? (
                <>
                  <p className="text-[13.5px] font-medium text-blue-100/90">
                    Welcome, Admin
                  </p>
                  <h2 className="mt-0.5 text-[28px] font-bold tracking-tight text-white sm:text-[32px]">
                    {displayName}
                  </h2>
                  <p className="mt-1 text-[13px] text-blue-100/90">
                    System Administrator · PRAAMAN PORTAL
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-[28px] font-bold tracking-tight text-white sm:text-[32px]">
                    Welcome, {displayName}
                  </h2>
                  <p className="mt-1 max-w-2xl text-[13.5px] text-blue-100/90">
                    Manage citizens, schemes, applications and integrations
                    across departments.
                  </p>
                </>
              )}
              <div className="mt-3.5 flex flex-wrap gap-2 text-[11px] font-semibold">
                <span className="rounded-md bg-white/15 px-2.5 py-1 backdrop-blur-sm">
                  {isAdmin ? "Central Admin" : "Department Officer"}
                </span>
                <span className="rounded-md bg-white/15 px-2.5 py-1 backdrop-blur-sm">
                  Maharashtra
                </span>
                <span className="rounded-md bg-white/15 px-2.5 py-1 backdrop-blur-sm">
                  Last Login:{" "}
                  {new Date().toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 KPI Stat Cards matching Image 4 */}
      <section
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Dashboard summary metrics"
      >
        {kpiCards.map((card) => (
          <DashboardKpiCard key={card.label} card={card} />
        ))}
      </section>

      {/* Two Bottom Visualizations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 3-Line Wave Chart matching Image 6 (6 cols) */}
        <section className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-bold text-slate-900 dark:text-white">
                {isAdmin ? "Application Trends" : "Application Trend"}
              </h2>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                Received, Approved &amp; Rejected trajectory over{" "}
                {range.toLowerCase()}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[12px] font-semibold text-slate-600 dark:text-slate-300">
              {lineLegend.map((item) => {
                const isDimmed =
                  hoveredLineKey !== null && hoveredLineKey !== item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onMouseEnter={() => setHoveredLineKey(item.key)}
                    onMouseLeave={() => setHoveredLineKey(null)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 transition-opacity cursor-pointer ${
                      isDimmed ? "opacity-40" : "opacity-100"
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 w-full">
            <AreaChart
              key={`${range}-${roleMode}`}
              data={trendData}
              xDataKey="label"
              aspectRatio="1.85 / 1"
              margin={{ top: 16, right: 16, bottom: 28, left: 40 }}
            >
              <Grid horizontal vertical={false} fadeHorizontal />
              <Area
                dataKey="received"
                label="Received"
                fill="#2563eb"
                fillOpacity={0.3}
                strokeWidth={2.2}
                curve="natural"
                fadeEdges
                highlighted={hoveredLineKey === "received"}
                dimmed={
                  hoveredLineKey !== null && hoveredLineKey !== "received"
                }
              />
              <Area
                dataKey="approved"
                label="Approved"
                fill="#10b981"
                fillOpacity={0.26}
                strokeWidth={2.2}
                curve="natural"
                fadeEdges
                highlighted={hoveredLineKey === "approved"}
                dimmed={
                  hoveredLineKey !== null && hoveredLineKey !== "approved"
                }
              />
              <Area
                dataKey="rejected"
                label="Rejected"
                fill="#ef4444"
                fillOpacity={0.22}
                strokeWidth={2}
                curve="natural"
                fadeEdges
                highlighted={hoveredLineKey === "rejected"}
                dimmed={
                  hoveredLineKey !== null && hoveredLineKey !== "rejected"
                }
              />
              <XAxis numTicks={5} />
              <ChartTooltip
                showCrosshair
                valueFormatter={(v) => v.toLocaleString("en-IN")}
              />
            </AreaChart>
          </div>
        </section>

        {/* Right: India State Map on LEFT + Written State Legend on RIGHT (6 cols) */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[17px] font-bold text-slate-900 dark:text-white">
                {isAdmin ? "Scheme Utilization" : "Applications by State"}
              </h2>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                {isAdmin
                  ? "Highlighted Indian states scored across scheme utilization & SLA KPIs"
                  : "Highlighted Indian states scored across verification & SLA KPIs"}
              </p>
            </div>
            <Link
              to={`${basePath}/reports`}
              className="shrink-0 text-[12.5px] font-semibold text-blue-700 hover:underline dark:text-blue-400"
            >
              Details &rarr;
            </Link>
          </div>

          <div className="my-auto grid grid-cols-1 items-center gap-5 pt-4 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)]">
            <IndiaStateMap
              data={stateMapData}
              metrics={stateMetrics}
              activeMetricKey={activeMetricKey}
              onMetricChange={setSelectedMetricKey}
              hoveredIndex={hoveredStateIdx}
              onHoverChange={setHoveredStateIdx}
              showStatesOnly
            />

            <div className="w-full">
              <Legend
                items={legendItems}
                title={isAdmin ? "Top States" : "State Breakdown"}
                titleClassName="text-[14px] font-bold text-slate-900 dark:text-white mb-2.5"
                hoveredIndex={hoveredStateIdx}
                onHoverChange={setHoveredStateIdx}
              >
                <LegendItemComponent className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2.5 gap-y-1.5 rounded-lg px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-white/5">
                  <LegendMarker />
                  <LegendLabel />
                  <LegendValue formatValue={(val) => `${val}%`} />
                  <div className="col-span-3 pl-5">
                    <LegendProgress height="h-1" />
                  </div>
                </LegendItemComponent>
              </Legend>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
