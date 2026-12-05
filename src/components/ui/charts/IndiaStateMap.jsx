import { useMemo } from "react";
import indiaMap from "@svg-maps/india";

const NON_STATE_UT_IDS = new Set(["an", "ch", "dd", "dl", "dn", "ld", "py"]);

export function IndiaStateMap({
  data = [],
  metrics = [],
  activeMetricKey = "approval",
  onMetricChange,
  hoveredIndex = null,
  onHoverChange,
  showStatesOnly = true,
  className = "",
}) {
  const dataById = useMemo(() => {
    const map = new Map();
    data.forEach((item, index) => {
      if (item.id) map.set(item.id.toLowerCase(), { item, index });
    });
    return map;
  }, [data]);

  const activeMetric = useMemo(
    () =>
      metrics.find((m) => m.key === activeMetricKey) ||
      metrics[0] || { key: "approval", label: "Score" },
    [metrics, activeMetricKey],
  );

  const focusedEntry =
    hoveredIndex !== null && data[hoveredIndex]
      ? data[hoveredIndex]
      : data[0] || null;

  const locations = useMemo(() => {
    const locs = indiaMap?.locations || [];
    if (!showStatesOnly) return locs;
    // Exclude off-mainland island territories while keeping contiguous boundaries clear
    return locs.filter((loc) => loc.id !== "an" && loc.id !== "ld");
  }, [showStatesOnly]);

  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      {/* Metric selector matching the Radar chart axes */}
      {metrics.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="State comparison metric"
        >
          {metrics.map((m) => {
            const selected = m.key === activeMetric.key;
            return (
              <button
                key={m.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onMetricChange && onMetricChange(m.key)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                  selected
                    ? "bg-[#0b2247] text-white shadow-2xs dark:bg-blue-600"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/10"
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      )}

      {/* India SVG State Choropleth */}
      <div className="relative mx-auto w-full max-w-[300px]">
        <svg
          viewBox={indiaMap?.viewBox || "0 0 612 696"}
          className="h-auto w-full select-none"
          role="img"
          aria-label="India state performance map"
        >
          {locations.map((loc) => {
            const match = dataById.get(loc.id);
            const isHighlightedState =
              Boolean(match) && !NON_STATE_UT_IDS.has(loc.id);

            if (!isHighlightedState) {
              return (
                <path
                  key={loc.id}
                  d={loc.path}
                  className="fill-slate-100 stroke-slate-300/90 dark:fill-slate-800/80 dark:stroke-slate-700"
                  strokeWidth="0.9"
                  strokeLinejoin="round"
                >
                  <title>{loc.name}</title>
                </path>
              );
            }

            const { item, index } = match;
            const metricVal = Number(item.values?.[activeMetric.key]) || 0;
            const isHovered = hoveredIndex === index;
            const isDimmed = hoveredIndex !== null && hoveredIndex !== index;
            const baseOpacity =
              0.55 + (Math.max(0, Math.min(100, metricVal)) / 100) * 0.45;

            return (
              <path
                key={loc.id}
                d={loc.path}
                tabIndex={0}
                role="button"
                aria-label={`${item.label}: ${metricVal}% ${activeMetric.label}`}
                onMouseEnter={() => onHoverChange && onHoverChange(index)}
                onMouseLeave={() => onHoverChange && onHoverChange(null)}
                onFocus={() => onHoverChange && onHoverChange(index)}
                onBlur={() => onHoverChange && onHoverChange(null)}
                fill={item.color}
                fillOpacity={isHovered ? 1 : isDimmed ? 0.25 : baseOpacity}
                stroke={isHovered ? "#0f172a" : "#ffffff"}
                strokeWidth={isHovered ? 2.1 : 1.1}
                strokeLinejoin="round"
                className="cursor-pointer transition-all duration-200 outline-none"
                style={{
                  filter: isHovered
                    ? `drop-shadow(0 0 8px ${item.color})`
                    : undefined,
                }}
              >
                <title>{`${item.label} • ${activeMetric.label}: ${metricVal}%`}</title>
              </path>
            );
          })}
        </svg>
      </div>

      {/* Focused State 5-Axis Breakdown (mirrors the replaced Radar metrics) */}
      {focusedEntry && metrics.length > 0 && (
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="mb-2 flex items-center justify-between gap-2 text-[12px]">
            <span className="inline-flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: focusedEntry.color }}
              />
              {focusedEntry.label}
            </span>
            <span className="font-mono text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
              {Number(focusedEntry.count || 0).toLocaleString("en-IN")}{" "}
              applications
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {metrics.map((m) => {
              const score = focusedEntry.values?.[m.key] ?? 0;
              const isActive = m.key === activeMetric.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => onMetricChange && onMetricChange(m.key)}
                  className={`min-w-[74px] flex-1 rounded-lg px-2 py-1 text-center transition-colors cursor-pointer ${
                    isActive
                      ? "bg-white shadow-2xs ring-1 ring-slate-200 dark:bg-white/10 dark:ring-white/15"
                      : "hover:bg-white/60 dark:hover:bg-white/[0.04]"
                  }`}
                >
                  <p className="text-[10px] font-medium whitespace-nowrap text-slate-500 dark:text-slate-400">
                    {m.label}
                  </p>
                  <p className="font-mono text-[12px] font-bold text-slate-900 dark:text-white">
                    {score}%
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
