import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { ParentSize } from "@visx/responsive";

const RadarContext = createContext(null);

export const defaultRadarColors = [
  "var(--chart-1, #2563eb)",
  "var(--chart-2, #10b981)",
  "var(--chart-3, #f59e0b)",
  "var(--chart-4, #8b5cf6)",
  "var(--chart-5, #ef4444)",
];

export function useRadar() {
  const ctx = useContext(RadarContext);
  if (!ctx) throw new Error("useRadar must be used inside RadarChart");
  return ctx;
}

function RadarCanvas({
  data,
  metrics,
  dimension,
  levels,
  margin,
  animate,
  hoveredIndex,
  setHoveredIndex,
  hoveredMetricKey,
  setHoveredMetricKey,
  children,
  className,
}) {
  const cx = dimension / 2;
  const cy = dimension / 2;
  const radius = Math.max(40, dimension / 2 - margin);
  const angleSlice = (Math.PI * 2) / Math.max(1, metrics.length);

  const getPointPosition = useCallback(
    (metricIndex, value) => {
      const normalized = Math.max(0, Math.min(100, Number(value) || 0)) / 100;
      const angle = angleSlice * metricIndex - Math.PI / 2;
      return {
        x: cx + Math.cos(angle) * radius * normalized,
        y: cy + Math.sin(angle) * radius * normalized,
        angle,
      };
    },
    [angleSlice, cx, cy, radius],
  );

  const value = useMemo(
    () => ({
      data,
      metrics,
      size: dimension,
      cx,
      cy,
      radius,
      levels,
      angleSlice,
      animate,
      hoveredIndex,
      setHoveredIndex,
      hoveredMetricKey,
      setHoveredMetricKey,
      getPointPosition,
    }),
    [
      data,
      metrics,
      dimension,
      cx,
      cy,
      radius,
      levels,
      angleSlice,
      animate,
      hoveredIndex,
      setHoveredIndex,
      hoveredMetricKey,
      setHoveredMetricKey,
      getPointPosition,
    ],
  );

  const activeMetric = hoveredMetricKey
    ? metrics.find((m) => m.key === hoveredMetricKey)
    : null;

  return (
    <RadarContext.Provider value={value}>
      <div
        className={`relative flex items-center justify-center select-none ${className}`}
        style={{ width: dimension, height: dimension, margin: "0 auto" }}
      >
        <svg
          width={dimension}
          height={dimension}
          viewBox={`0 0 ${dimension} ${dimension}`}
          style={{ overflow: "visible" }}
          role="img"
          aria-label="Multi-series performance radar chart"
        >
          {children}
        </svg>

        {activeMetric && (
          <div className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 rounded-xl border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[11.5px] shadow-md backdrop-blur-sm dark:border-white/15 dark:bg-[#0f172a]/95">
            <p className="font-bold text-slate-900 dark:text-white">
              {activeMetric.label}
            </p>
            <div className="mt-0.5 flex flex-wrap gap-2.5">
              {data.map((s, idx) => (
                <span
                  key={s.label}
                  className="inline-flex items-center gap-1 font-mono font-semibold"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor:
                        s.color ||
                        defaultRadarColors[idx % defaultRadarColors.length],
                    }}
                  />
                  {s.label}: {s.values?.[activeMetric.key] ?? 0}%
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </RadarContext.Provider>
  );
}

export function RadarChart({
  data = [],
  metrics = [],
  size,
  levels = 5,
  margin = 58,
  animate = true,
  hoveredIndex: controlledHover,
  onHoverChange,
  children,
  className = "",
}) {
  const [internalHover, setInternalHover] = useState(null);
  const [hoveredMetricKey, setHoveredMetricKey] = useState(null);

  const hoveredIndex =
    controlledHover !== undefined ? controlledHover : internalHover;
  const setHoveredIndex = useCallback(
    (idx) => {
      if (controlledHover === undefined) setInternalHover(idx);
      if (onHoverChange) onHoverChange(idx);
    },
    [controlledHover, onHoverChange],
  );

  if (size) {
    return (
      <RadarCanvas
        data={data}
        metrics={metrics}
        dimension={size}
        levels={levels}
        margin={margin}
        animate={animate}
        hoveredIndex={hoveredIndex}
        setHoveredIndex={setHoveredIndex}
        hoveredMetricKey={hoveredMetricKey}
        setHoveredMetricKey={setHoveredMetricKey}
        className={className}
      >
        {children}
      </RadarCanvas>
    );
  }

  return (
    <div className="h-full w-full min-h-[260px]">
      <ParentSize>
        {({ width, height }) => {
          const dim = Math.max(
            220,
            Math.min(width || 300, height > 120 ? height : 300),
          );
          return (
            <RadarCanvas
              data={data}
              metrics={metrics}
              dimension={dim}
              levels={levels}
              margin={margin}
              animate={animate}
              hoveredIndex={hoveredIndex}
              setHoveredIndex={setHoveredIndex}
              hoveredMetricKey={hoveredMetricKey}
              setHoveredMetricKey={setHoveredMetricKey}
              className={className}
            >
              {children}
            </RadarCanvas>
          );
        }}
      </ParentSize>
    </div>
  );
}

export function RadarGrid({ showLabels = true, className = "" }) {
  const { cx, cy, radius, levels, metrics, angleSlice } = useRadar();

  const levelSteps = Array.from({ length: levels }, (_, i) => i + 1);

  return (
    <g className={className}>
      {levelSteps.map((lvl) => {
        const r = (radius / levels) * lvl;
        const pts = metrics
          .map((_, idx) => {
            const a = angleSlice * idx - Math.PI / 2;
            return `${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`;
          })
          .join(" ");
        const val = Math.round((lvl / levels) * 100);
        return (
          <g key={lvl}>
            <polygon
              points={pts}
              fill="none"
              stroke="currentColor"
              className="text-slate-200 dark:text-white/12"
              strokeWidth="1"
            />
            {showLabels && (
              <text
                x={cx + 8}
                y={cy - r}
                dominantBaseline="central"
                fontSize="10"
                fontWeight="500"
                fill="currentColor"
                className="text-slate-400 dark:text-slate-500"
              >
                {val}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

export function RadarAxis({ className = "" }) {
  const { cx, cy, radius, metrics, angleSlice } = useRadar();

  return (
    <g className={className}>
      {metrics.map((m, idx) => {
        const a = angleSlice * idx - Math.PI / 2;
        const spokeR = radius + 10;
        return (
          <line
            key={m.key}
            x1={cx}
            y1={cy}
            x2={cx + Math.cos(a) * spokeR}
            y2={cy + Math.sin(a) * spokeR}
            stroke="currentColor"
            className="text-slate-200/80 dark:text-white/10"
            strokeWidth="1"
          />
        );
      })}
    </g>
  );
}

export function RadarLabels({
  offset = 24,
  fontSize = 11.5,
  interactive = true,
  className = "",
}) {
  const {
    cx,
    cy,
    radius,
    metrics,
    angleSlice,
    hoveredMetricKey,
    setHoveredMetricKey,
  } = useRadar();

  return (
    <g className={className}>
      {metrics.map((m, idx) => {
        const a = angleSlice * idx - Math.PI / 2;
        const x = cx + Math.cos(a) * (radius + offset);
        const y = cy + Math.sin(a) * (radius + offset);
        const cos = Math.cos(a);
        const anchor =
          Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";
        const isHovered = hoveredMetricKey === m.key;

        return (
          <text
            key={m.key}
            x={x}
            y={y}
            textAnchor={anchor}
            dominantBaseline="central"
            fontSize={fontSize}
            fontWeight={isHovered ? 700 : 600}
            fill={
              isHovered ? "var(--chart-line-primary, #2563eb)" : "currentColor"
            }
            className={`${isHovered ? "" : "text-slate-600 dark:text-slate-400"} ${
              interactive ? "cursor-pointer transition-colors" : ""
            }`}
            onMouseEnter={() => interactive && setHoveredMetricKey(m.key)}
            onMouseLeave={() => interactive && setHoveredMetricKey(null)}
          >
            {m.label}
          </text>
        );
      })}
    </g>
  );
}

export function RadarArea({
  index,
  color,
  showPoints = true,
  showGlow = true,
  className = "",
}) {
  const {
    data,
    metrics,
    cx,
    cy,
    animate,
    hoveredIndex,
    setHoveredIndex,
    setHoveredMetricKey,
    getPointPosition,
  } = useRadar();

  const item = data[index];
  if (!item) return null;

  const seriesColor =
    color ||
    item.color ||
    defaultRadarColors[index % defaultRadarColors.length];
  const pts = metrics.map((m, idx) => ({
    metric: m,
    value: item.values?.[m.key] ?? 0,
    ...getPointPosition(idx, item.values?.[m.key] ?? 0),
  }));

  const polyPoints = pts.map((p) => `${p.x},${p.y}`).join(" ");
  const isHovered = hoveredIndex === index;
  const isDimmed = hoveredIndex !== null && hoveredIndex !== index;

  return (
    <g
      className={`chart-anim-radar ${className}`}
      onMouseEnter={() => setHoveredIndex(index)}
      onMouseLeave={() => setHoveredIndex(null)}
      style={{
        cursor: "pointer",
        opacity: isDimmed ? 0.25 : 1,
        transformOrigin: `${cx}px ${cy}px`,
        animation: animate
          ? `radarReveal 0.55s cubic-bezier(0.22, 1, 0.36, 1) ${index * 90}ms both`
          : undefined,
        transition: "opacity 0.2s ease",
      }}
    >
      <polygon
        points={polyPoints}
        fill={seriesColor}
        fillOpacity={isHovered ? 0.34 : 0.2}
        stroke={seriesColor}
        strokeWidth={isHovered ? 2.6 : 2.1}
        strokeLinejoin="round"
        style={{
          filter:
            isHovered && showGlow
              ? `drop-shadow(0 0 8px ${seriesColor})`
              : undefined,
          transition: "fill-opacity 0.2s ease, stroke-width 0.2s ease",
        }}
      />

      {showPoints &&
        pts.map((p) => (
          <circle
            key={p.metric.key}
            cx={p.x}
            cy={p.y}
            r={isHovered ? 5.2 : 4.2}
            fill={seriesColor}
            stroke="currentColor"
            strokeWidth={1.75}
            className="text-slate-900 dark:text-[#0b101d]"
            onMouseEnter={() => setHoveredMetricKey(p.metric.key)}
            onMouseLeave={() => setHoveredMetricKey(null)}
          />
        ))}
    </g>
  );
}
