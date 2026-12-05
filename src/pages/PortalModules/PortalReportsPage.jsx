import { useMemo, useState } from "react";
import {
  Download,
  FileText,
  CheckCircle2,
  Clock,
  Users,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import CustomSelect from "../../components/CustomSelect";
import { usePortalOps } from "../../context/PortalOpsContext";
import { downloadFile } from "../../services/portalOpsStore";
import {
  BarChart,
  Bar,
  BarXAxis,
  BarYAxis,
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

const TOP_STATES = [
  {
    id: "mh",
    name: "Maharashtra",
    count: 12430,
    maxValue: 15000,
    fill: "#1d4ed8",
    approval: 94,
    speed: 88,
    kyc: 96,
    coverage: 92,
    sla: 90,
  },
  {
    id: "up",
    name: "Uttar Pradesh",
    count: 8102,
    maxValue: 15000,
    fill: "#2563eb",
    approval: 89,
    speed: 84,
    kyc: 90,
    coverage: 81,
    sla: 86,
  },
  {
    id: "ka",
    name: "Karnataka",
    count: 5921,
    maxValue: 15000,
    fill: "#3b82f6",
    approval: 85,
    speed: 78,
    kyc: 86,
    coverage: 72,
    sla: 80,
  },
  {
    id: "gj",
    name: "Gujarat",
    count: 4803,
    maxValue: 15000,
    fill: "#0d9488",
    approval: 91,
    speed: 92,
    kyc: 94,
    coverage: 68,
    sla: 89,
  },
  {
    id: "tn",
    name: "Tamil Nadu",
    count: 4119,
    maxValue: 15000,
    fill: "#f59e0b",
    approval: 82,
    speed: 76,
    kyc: 83,
    coverage: 64,
    sla: 77,
  },
];

const STATE_METRICS = [
  { key: "approval", label: "Approval %" },
  { key: "speed", label: "Turnaround" },
  { key: "kyc", label: "e-KYC Rate" },
  { key: "coverage", label: "Coverage" },
  { key: "sla", label: "SLA Score" },
];

const SCHEME_BARS = [
  { name: "Pension Scheme", count: 8420 },
  { name: "Healthcare Aid", count: 5230 },
  { name: "Financial Aid", count: 2184 },
  { name: "Other Schemes", count: 1006 },
];

const PERIOD_SERIES = {
  "Last 6 Months": [
    { month: "Jun", submitted: 1820, approved: 1490 },
    { month: "Jul", submitted: 2290, approved: 1920 },
    { month: "Aug", submitted: 2610, approved: 2210 },
    { month: "Sep", submitted: 3140, approved: 2690 },
    { month: "Oct", submitted: 3890, approved: 3340 },
    { month: "Nov", submitted: 4420, approved: 3890 },
  ],
  "Last 30 Days": [
    { month: "05 Nov", submitted: 680, approved: 590 },
    { month: "10 Nov", submitted: 810, approved: 710 },
    { month: "15 Nov", submitted: 940, approved: 820 },
    { month: "20 Nov", submitted: 1080, approved: 960 },
    { month: "25 Nov", submitted: 1210, approved: 1090 },
    { month: "30 Nov", submitted: 1390, approved: 1240 },
  ],
};

function ReportSummaryCard({ card }) {
  const CIcon = card.icon;
  const { index, datum, isHovering, sparklineProps } = useSparklineHover();

  const shownPeriod = isHovering && datum ? datum.label : "Day 30";
  const shownVal = isHovering && datum ? datum.display : card.val;
  const isPositive = !card.delta.startsWith("-");

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-2">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${card.color}`}
          >
            <CIcon className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-[13px] font-medium text-slate-500 dark:text-slate-400">
            {card.label}
          </span>
        </span>
        <span className="shrink-0 font-mono text-[11.5px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
          {shownPeriod}
        </span>
      </div>

      <div className="mt-2 flex items-baseline gap-2.5">
        <p className="font-mono text-[25px] font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
          {shownVal}
        </p>
        <span
          className={`inline-flex items-center gap-0.5 text-[12px] font-bold tabular-nums ${
            isPositive
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-amber-600 dark:text-amber-400"
          }`}
        >
          {isPositive ? (
            <ArrowUpRight className="h-3.5 w-3.5" />
          ) : (
            <ArrowDownRight className="h-3.5 w-3.5" />
          )}
          {card.delta.replace(/^[+-]/, "")}
        </span>
      </div>

      <div className="mt-3 w-full" aria-hidden="true">
        {card.sparkType === "bar" ? (
          <BarSparkline
            data={card.sparkData}
            dataKey="value"
            height={52}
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
            height={52}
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
            height={52}
            strokeWidth={2}
            fill="gradient"
            fillOpacity={0.34}
            color={card.sparkColor}
            hoverIndex={index}
            {...sparklineProps}
          />
        )}
      </div>
    </div>
  );
}

export default function PortalReportsPage({ roleLabel = "Admin" }) {
  const { ops, notify } = usePortalOps();
  const [period, setPeriod] = useState("Last 6 Months");
  const [hoveredStateIdx, setHoveredStateIdx] = useState(null);
  const [activeMetricKey, setActiveMetricKey] = useState("approval");
  const isOfficer = roleLabel === "Officer";

  const summaryCards = useMemo(() => {
    if (isOfficer) {
      return [
        {
          label: "Total Applications",
          val: "6,340",
          delta: "+4.1%",
          icon: FileText,
          color: "text-blue-600 bg-blue-50 dark:bg-blue-500/15",
          sparkType: "area",
          sparkColor: "#2563eb",
          sparkData: [
            { value: 4920, label: "Day 02", display: "4,920" },
            { value: 5110, label: "Day 05", display: "5,110" },
            { value: 4990, label: "Day 08", display: "4,990" },
            { value: 5340, label: "Day 11", display: "5,340" },
            { value: 5210, label: "Day 14", display: "5,210" },
            { value: 5690, label: "Day 17", display: "5,690" },
            { value: 5540, label: "Day 20", display: "5,540" },
            { value: 5980, label: "Day 23", display: "5,980" },
            { value: 6180, label: "Day 26", display: "6,180" },
            { value: 6040, label: "Day 28", display: "6,040" },
            { value: 6340, label: "Day 30", display: "6,340" },
          ],
        },
        {
          label: "Approval Rate",
          val: "92.4%",
          delta: "+3.1%",
          icon: CheckCircle2,
          color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15",
          sparkType: "line",
          sparkColor: "#10b981",
          sparkData: [
            { value: 87.2, label: "Day 02", display: "87.2%" },
            { value: 88.5, label: "Day 05", display: "88.5%" },
            { value: 87.9, label: "Day 08", display: "87.9%" },
            { value: 89.4, label: "Day 11", display: "89.4%" },
            { value: 89.0, label: "Day 14", display: "89.0%" },
            { value: 90.8, label: "Day 17", display: "90.8%" },
            { value: 90.3, label: "Day 20", display: "90.3%" },
            { value: 91.6, label: "Day 23", display: "91.6%" },
            { value: 92.1, label: "Day 26", display: "92.1%" },
            { value: 91.8, label: "Day 28", display: "91.8%" },
            { value: 92.4, label: "Day 30", display: "92.4%" },
          ],
        },
        {
          label: "Avg. Processing Time",
          val: "3.2 Days",
          delta: "-24%",
          icon: Clock,
          color: "text-amber-600 bg-amber-50 dark:bg-amber-500/15",
          sparkType: "bar",
          sparkColor: "#f59e0b",
          sparkData: [
            { value: 4.5, label: "Day 02", display: "4.5d" },
            { value: 4.3, label: "Day 05", display: "4.3d" },
            { value: 4.4, label: "Day 08", display: "4.4d" },
            { value: 4.1, label: "Day 11", display: "4.1d" },
            { value: 3.9, label: "Day 14", display: "3.9d" },
            { value: 4.0, label: "Day 17", display: "4.0d" },
            { value: 3.7, label: "Day 20", display: "3.7d" },
            { value: 3.6, label: "Day 23", display: "3.6d" },
            { value: 3.4, label: "Day 26", display: "3.4d" },
            { value: 3.3, label: "Day 28", display: "3.3d" },
            { value: 3.2, label: "Day 30", display: "3.2d" },
          ],
        },
        {
          label: "Verified Citizens",
          val: "5,982",
          delta: "+5.8%",
          icon: Users,
          color: "text-indigo-600 bg-indigo-50 dark:bg-indigo-500/15",
          sparkType: "area",
          sparkColor: "#4f46e5",
          sparkData: [
            { value: 4510, label: "Day 02", display: "4,510" },
            { value: 4720, label: "Day 05", display: "4,720" },
            { value: 4650, label: "Day 08", display: "4,650" },
            { value: 4990, label: "Day 11", display: "4,990" },
            { value: 5130, label: "Day 14", display: "5,130" },
            { value: 5390, label: "Day 17", display: "5,390" },
            { value: 5280, label: "Day 20", display: "5,280" },
            { value: 5620, label: "Day 23", display: "5,620" },
            { value: 5790, label: "Day 26", display: "5,790" },
            { value: 5860, label: "Day 28", display: "5,860" },
            { value: 5982, label: "Day 30", display: "5,982" },
          ],
        },
      ];
    }

    return [
      {
        label: "Total Applications",
        val: "12,840",
        delta: "+12.6%",
        icon: FileText,
        color: "text-blue-600 bg-blue-50 dark:bg-blue-500/15",
        sparkType: "area",
        sparkColor: "#2563eb",
        sparkData: [
          { value: 8400, label: "Day 02", display: "8,400" },
          { value: 8920, label: "Day 05", display: "8,920" },
          { value: 8740, label: "Day 08", display: "8,740" },
          { value: 9460, label: "Day 11", display: "9,460" },
          { value: 9850, label: "Day 14", display: "9,850" },
          { value: 10540, label: "Day 17", display: "10,540" },
          { value: 10290, label: "Day 20", display: "10,290" },
          { value: 11220, label: "Day 23", display: "11,220" },
          { value: 11890, label: "Day 26", display: "11,890" },
          { value: 12310, label: "Day 28", display: "12,310" },
          { value: 12840, label: "Day 30", display: "12,840" },
        ],
      },
      {
        label: "Approval Rate",
        val: "85.5%",
        delta: "+3.1%",
        icon: CheckCircle2,
        color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15",
        sparkType: "line",
        sparkColor: "#10b981",
        sparkData: [
          { value: 81.2, label: "Day 02", display: "81.2%" },
          { value: 82.0, label: "Day 05", display: "82.0%" },
          { value: 81.6, label: "Day 08", display: "81.6%" },
          { value: 83.1, label: "Day 11", display: "83.1%" },
          { value: 82.7, label: "Day 14", display: "82.7%" },
          { value: 84.0, label: "Day 17", display: "84.0%" },
          { value: 83.6, label: "Day 20", display: "83.6%" },
          { value: 84.8, label: "Day 23", display: "84.8%" },
          { value: 85.1, label: "Day 26", display: "85.1%" },
          { value: 84.9, label: "Day 28", display: "84.9%" },
          { value: 85.5, label: "Day 30", display: "85.5%" },
        ],
      },
      {
        label: "Avg. Processing Time",
        val: "3.2 Days",
        delta: "-24%",
        icon: Clock,
        color: "text-amber-600 bg-amber-50 dark:bg-amber-500/15",
        sparkType: "bar",
        sparkColor: "#f59e0b",
        sparkData: [
          { value: 4.5, label: "Day 02", display: "4.5d" },
          { value: 4.3, label: "Day 05", display: "4.3d" },
          { value: 4.4, label: "Day 08", display: "4.4d" },
          { value: 4.0, label: "Day 11", display: "4.0d" },
          { value: 3.9, label: "Day 14", display: "3.9d" },
          { value: 4.0, label: "Day 17", display: "4.0d" },
          { value: 3.7, label: "Day 20", display: "3.7d" },
          { value: 3.5, label: "Day 23", display: "3.5d" },
          { value: 3.4, label: "Day 26", display: "3.4d" },
          { value: 3.3, label: "Day 28", display: "3.3d" },
          { value: 3.2, label: "Day 30", display: "3.2d" },
        ],
      },
      {
        label: "Citizen Reach",
        val: "4.8 Lakh",
        delta: "+11.3%",
        icon: Users,
        color: "text-indigo-600 bg-indigo-50 dark:bg-indigo-500/15",
        sparkType: "area",
        sparkColor: "#4f46e5",
        sparkData: [
          { value: 3.4, label: "Day 02", display: "3.4L" },
          { value: 3.6, label: "Day 05", display: "3.6L" },
          { value: 3.5, label: "Day 08", display: "3.5L" },
          { value: 3.9, label: "Day 11", display: "3.9L" },
          { value: 4.0, label: "Day 14", display: "4.0L" },
          { value: 4.2, label: "Day 17", display: "4.2L" },
          { value: 4.1, label: "Day 20", display: "4.1L" },
          { value: 4.4, label: "Day 23", display: "4.4L" },
          { value: 4.6, label: "Day 26", display: "4.6L" },
          { value: 4.7, label: "Day 28", display: "4.7L" },
          { value: 4.8, label: "Day 30", display: "4.8L" },
        ],
      },
    ];
  }, [isOfficer]);

  const stateMapData = useMemo(
    () =>
      TOP_STATES.map((s) => ({
        id: s.id,
        label: s.name,
        count: s.count,
        color: s.fill,
        values: {
          approval: s.approval,
          speed: s.speed,
          kyc: s.kyc,
          coverage: s.coverage,
          sla: s.sla,
        },
      })),
    [],
  );

  const stateLegendItems = useMemo(
    () =>
      TOP_STATES.map((s) => ({
        label: s.name,
        value: s[activeMetricKey] ?? 0,
        maxValue: 100,
        count: s.count,
        color: s.fill,
      })),
    [activeMetricKey],
  );

  const monthlyData = PERIOD_SERIES[period] || PERIOD_SERIES["Last 6 Months"];

  const exportReport = () => {
    const headers = [
      "ID",
      "Citizen",
      "District",
      "Scheme",
      "Department",
      "Status",
    ];
    const rows = ops.applications.map((a) =>
      [a.id, a.citizenName, a.district, a.schemeName, a.department, a.status]
        .map((v) => `"${v}"`)
        .join(","),
    );
    downloadFile(
      `praaman_${roleLabel.toLowerCase()}_analytics_report.csv`,
      [headers.join(","), ...rows].join("\n"),
      "text/csv;charset=utf-8",
    );
    notify("Reports & Analytics CSV exported", "emerald");
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] text-slate-400">
            {roleLabel} &rsaquo;{" "}
            <span className="text-slate-600 dark:text-slate-300">
              Reports &amp; Analytics
            </span>
          </p>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight">
            {isOfficer ? "Reports & Analytics" : "Analytics & Reports"}
          </h1>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
            {isOfficer
              ? "Insights on citizens, applications, schemes, and service delivery."
              : "Insights, performance and scheme impact."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <CustomSelect
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            aria-label="Report period"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-slate-700 dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-200 cursor-pointer"
          >
            <option value="Last 6 Months">Last 6 Months</option>
            <option value="Last 30 Days">Last 30 Days</option>
          </CustomSelect>
          <button
            type="button"
            onClick={exportReport}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0b2247] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#133266] dark:bg-blue-600 cursor-pointer"
          >
            <Download className="h-4 w-4" /> Export Report
          </button>
        </div>
      </div>

      {/* 4 Summary Cards with Sparklines matching Image 4 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((c) => (
          <ReportSummaryCard key={c.label} card={c} />
        ))}
      </div>

      {/* Composable Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-6">
          {/* Horizontal BarChart: Applications by Scheme */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[16.5px] font-bold">
                  Applications by Scheme
                </h2>
                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                  Interactive scheme volume comparison
                </p>
              </div>
              <span className="font-mono text-[11.5px] font-semibold text-blue-700 dark:text-blue-400">
                16,840 Total
              </span>
            </div>

            <div className="mt-4 w-full">
              <BarChart
                data={SCHEME_BARS}
                xDataKey="name"
                orientation="horizontal"
                aspectRatio="2.45 / 1"
                barGap={0.3}
                margin={{ top: 8, right: 20, bottom: 16, left: 118 }}
              >
                <Grid horizontal={false} vertical />
                <BarYAxis maxLabels={6} />
                <Bar
                  dataKey="count"
                  label="Applications"
                  fill="#2563eb"
                  lineCap={7}
                  showValue
                  valueLabelFormatter={(v) => v.toLocaleString("en-IN")}
                />
                <ChartTooltip
                  showDots={false}
                  valueFormatter={(v) => v.toLocaleString("en-IN")}
                />
              </BarChart>
            </div>
          </section>

          {/* Vertical Grouped BarChart: Submitted vs Approved */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[16.5px] font-bold">
                  Applications ({period})
                </h2>
                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                  Submitted vs. Approved clearance pace
                </p>
              </div>
              <div className="flex items-center gap-3 text-[12px] font-semibold text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />{" "}
                  Submitted
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />{" "}
                  Approved
                </span>
              </div>
            </div>

            <div className="mt-4 w-full">
              <BarChart
                key={period}
                data={monthlyData}
                xDataKey="month"
                aspectRatio="2.35 / 1"
                barGap={0.26}
                margin={{ top: 14, right: 16, bottom: 30, left: 38 }}
              >
                <Grid horizontal vertical={false} />
                <BarXAxis showAllLabels />
                <Bar
                  dataKey="submitted"
                  label="Submitted"
                  fill="#2563eb"
                  lineCap={6}
                />
                <Bar
                  dataKey="approved"
                  label="Approved"
                  fill="#10b981"
                  lineCap={6}
                />
                <ChartTooltip
                  showCrosshair
                  valueFormatter={(v) => v.toLocaleString("en-IN")}
                />
              </BarChart>
            </div>
          </section>
        </div>

        {/* India State Performance Map (States Only) on left + Top States Legend on right */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[16.5px] font-bold">Applications by State</h2>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                Highlighted Indian states scored across SLA, Turnaround &amp;
                e-KYC KPIs
              </p>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
              Updated Live
            </span>
          </div>

          <div className="my-4 grid grid-cols-1 items-center gap-6 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)]">
            <IndiaStateMap
              data={stateMapData}
              metrics={STATE_METRICS}
              activeMetricKey={activeMetricKey}
              onMetricChange={setActiveMetricKey}
              hoveredIndex={hoveredStateIdx}
              onHoverChange={setHoveredStateIdx}
              showStatesOnly
            />

            <div>
              <Legend
                items={stateLegendItems}
                title="Top States"
                titleClassName="text-[13.5px] font-bold text-slate-900 dark:text-white mb-2"
                hoveredIndex={hoveredStateIdx}
                onHoverChange={setHoveredStateIdx}
              >
                <LegendItemComponent className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2.5 gap-y-1.5 rounded-lg px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-white/5">
                  <LegendMarker />
                  <LegendLabel />
                  <LegendValue formatValue={(v) => `${v}%`} />
                  <div className="col-span-3 pl-5">
                    <LegendProgress height="h-1" />
                  </div>
                </LegendItemComponent>
              </Legend>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3 text-[11.5px] text-slate-500 dark:border-white/10 dark:text-slate-400">
            <span>
              Select a KPI pill or hover any highlighted state to inspect full
              5-axis scores
            </span>
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
              5 Active States
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
