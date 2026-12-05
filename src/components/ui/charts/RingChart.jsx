import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { ParentSize } from "@visx/responsive";
import { arc as d3Arc } from "d3-shape";

const RingContext = createContext(null);

export const defaultRingColors = [
  "var(--chart-1, #10b981)",
  "var(--chart-2, #f59e0b)",
  "var(--chart-3, #ef4444)",
  "var(--chart-4, #2563eb)",
  "var(--chart-5, #8b5cf6)",
];

export function useRing() {
  const ctx = useContext(RingContext);
  if (!ctx) throw new Error("Ring subcomponents must be used inside RingChart");
  return ctx;
}

function hasRingGridChild(children) {
  let found = false;
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === RingGrid) found = true;
    else if (
      child.type === React.Fragment &&
      hasRingGridChild(child.props?.children)
    )
      found = true;
  });
  return found;
}

function RingCanvas({
  data,
  dimension,
  strokeWidth,
  ringGap,
  baseInnerRadius,
  startAngle,
  endAngle,
  padding,
  hoveredIndex,
  setHoveredIndex,
  children,
  className,
}) {
  const ringCount = Math.max(1, data.length);
  const cx = dimension / 2;
  const cy = dimension / 2;
  const maxOuterRadius = Math.max(24, dimension / 2 - padding);

  // Proportionally fit concentric rings within the canvas so smaller widget sizes never clip
  const rawOuterRadius =
    baseInnerRadius +
    ringCount * strokeWidth +
    Math.max(0, ringCount - 1) * ringGap;
  const scaleFactor =
    rawOuterRadius > maxOuterRadius ? maxOuterRadius / rawOuterRadius : 1;

  const effectiveBaseInner = baseInnerRadius * scaleFactor;
  const effectiveStroke = Math.max(5, strokeWidth * scaleFactor);
  const effectiveGap = Math.max(2.5, ringGap * scaleFactor);
  const effectiveOuter =
    effectiveBaseInner +
    ringCount * effectiveStroke +
    Math.max(0, ringCount - 1) * effectiveGap;

  const getRingBounds = useCallback(
    (index) => {
      const innerR =
        effectiveBaseInner + index * (effectiveStroke + effectiveGap);
      const outerR = innerR + effectiveStroke;
      return { innerR, outerR, midR: (innerR + outerR) / 2 };
    },
    [effectiveBaseInner, effectiveStroke, effectiveGap],
  );

  const svgChildren = [];
  const centerChildren = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === RingCenter || child.props?.isRingCenter) {
      centerChildren.push(child);
    } else {
      svgChildren.push(child);
    }
  });

  const ctxValue = useMemo(
    () => ({
      data,
      size: dimension,
      cx,
      cy,
      baseInnerRadius: effectiveBaseInner,
      outerRadius: effectiveOuter,
      strokeWidth: effectiveStroke,
      ringGap: effectiveGap,
      startAngle,
      endAngle,
      hoveredIndex,
      setHoveredIndex,
      getRingBounds,
    }),
    [
      data,
      dimension,
      cx,
      cy,
      effectiveBaseInner,
      effectiveOuter,
      effectiveStroke,
      effectiveGap,
      startAngle,
      endAngle,
      hoveredIndex,
      setHoveredIndex,
      getRingBounds,
    ],
  );

  return (
    <RingContext.Provider value={ctxValue}>
      <div
        className={`relative flex items-center justify-center select-none ${className}`}
        style={{ width: dimension, height: dimension }}
      >
        <svg
          width={dimension}
          height={dimension}
          viewBox={`0 0 ${dimension} ${dimension}`}
          style={{ overflow: "visible" }}
          role="img"
          aria-label="Multi-ring progress chart"
        >
          {svgChildren}
        </svg>
        {centerChildren}
      </div>
    </RingContext.Provider>
  );
}

export function RingChart({
  data = [],
  size,
  strokeWidth = 12,
  ringGap = 6,
  baseInnerRadius = 60,
  startAngle = -Math.PI / 2,
  endAngle = (3 * Math.PI) / 2,
  padding,
  hoveredIndex: controlledHover,
  onHoverChange,
  children,
  className = "",
}) {
  const [internalHover, setInternalHover] = useState(null);
  const hoveredIndex =
    controlledHover !== undefined ? controlledHover : internalHover;

  const setHoveredIndex = useCallback(
    (idx) => {
      if (controlledHover === undefined) setInternalHover(idx);
      if (onHoverChange) onHoverChange(idx);
    },
    [controlledHover, onHoverChange],
  );

  const effectivePadding =
    padding !== undefined ? padding : hasRingGridChild(children) ? 32 : 8;

  if (size) {
    return (
      <RingCanvas
        data={data}
        dimension={size}
        strokeWidth={strokeWidth}
        ringGap={ringGap}
        baseInnerRadius={baseInnerRadius}
        startAngle={startAngle}
        endAngle={endAngle}
        padding={effectivePadding}
        hoveredIndex={hoveredIndex}
        setHoveredIndex={setHoveredIndex}
        className={className}
      >
        {children}
      </RingCanvas>
    );
  }

  return (
    <div className={`h-full w-full min-h-[160px] ${className}`}>
      <ParentSize>
        {({ width, height }) => {
          const dim = Math.max(
            140,
            Math.min(width || 240, height > 80 ? height : 240),
          );
          return (
            <RingCanvas
              data={data}
              dimension={dim}
              strokeWidth={strokeWidth}
              ringGap={ringGap}
              baseInnerRadius={baseInnerRadius}
              startAngle={startAngle}
              endAngle={endAngle}
              padding={effectivePadding}
              hoveredIndex={hoveredIndex}
              setHoveredIndex={setHoveredIndex}
              className=""
            >
              {children}
            </RingCanvas>
          );
        }}
      </ParentSize>
    </div>
  );
}

export function Ring({
  index,
  color,
  animate = true,
  showGlow = true,
  lineCap = "round",
}) {
  const {
    data,
    cx,
    cy,
    strokeWidth,
    startAngle,
    endAngle,
    hoveredIndex,
    setHoveredIndex,
    getRingBounds,
  } = useRing();

  const item = data[index];
  if (!item) return null;

  const { innerR, outerR } = getRingBounds(index);
  const sweep = endAngle - startAngle;
  const maxVal = Math.max(1e-6, Number(item.maxValue) || 100);
  const fraction = Math.max(0, Math.min(1, (Number(item.value) || 0) / maxVal));
  const progressEnd = startAngle + sweep * fraction;

  const ringColor =
    color || item.color || defaultRingColors[index % defaultRingColors.length];
  const isHovered = hoveredIndex === index;
  const isDimmed = hoveredIndex !== null && hoveredIndex !== index;
  const cr = lineCap === "round" ? strokeWidth / 2 : 0;

  // Map standard math angle semantics (0 = 12 o'clock for d3Arc vs -PI/2 user convention)
  const d3Start = startAngle + Math.PI / 2;
  const d3FullEnd = endAngle + Math.PI / 2;
  const d3ProgEnd = progressEnd + Math.PI / 2;

  const trackD =
    d3Arc()
      .innerRadius(innerR)
      .outerRadius(outerR)
      .startAngle(d3Start)
      .endAngle(d3FullEnd)
      .cornerRadius(cr)() || "";

  const valueD =
    fraction > 0
      ? d3Arc()
          .innerRadius(innerR)
          .outerRadius(outerR)
          .startAngle(d3Start)
          .endAngle(d3ProgEnd)
          .cornerRadius(cr)() || ""
      : "";

  return (
    <g
      transform={`translate(${cx}, ${cy})`}
      onMouseEnter={() => setHoveredIndex(index)}
      onMouseLeave={() => setHoveredIndex(null)}
      style={{
        cursor: "pointer",
        opacity: isDimmed ? 0.3 : 1,
        transition: "opacity 0.2s ease",
      }}
    >
      <path d={trackD} fill="var(--border, #e2e8f0)" fillOpacity={0.75} />
      {valueD && (
        <path
          d={valueD}
          fill={ringColor}
          className={animate ? "chart-anim-ring" : undefined}
          style={{
            transformOrigin: "0px 0px",
            animation: animate
              ? `ringReveal 0.65s cubic-bezier(0.22, 1, 0.36, 1) ${index * 80}ms both`
              : undefined,
            filter:
              isHovered && showGlow
                ? `drop-shadow(0 0 8px ${ringColor})`
                : undefined,
            transition: "filter 0.25s ease",
          }}
        />
      )}
    </g>
  );
}

export function RingCenter({
  defaultLabel = "Total",
  formatValue = (v) => Number(v).toLocaleString("en-IN"),
  children,
  className = "",
}) {
  const { data, hoveredIndex } = useRing();
  const activeItem = hoveredIndex !== null ? data[hoveredIndex] : null;
  const label = activeItem ? activeItem.label : defaultLabel;
  const value = activeItem
    ? activeItem.value
    : data.reduce((acc, item) => acc + (Number(item.value) || 0), 0);

  return (
    <div
      className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center ${className}`}
    >
      {children ? (
        children({ label, value, activeItem })
      ) : (
        <div className="text-center">
          <p className="font-mono text-[19px] font-extrabold leading-tight text-slate-900 dark:text-white">
            {formatValue(value)}
          </p>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {label}
          </p>
        </div>
      )}
    </div>
  );
}
RingCenter.isRingCenter = true;

export function RingGrid({
  ticks = 4,
  tickFormat = (f) => `${Math.round(f * 100)}%`,
  showSpokes = true,
  showLabels = true,
  stroke = "var(--chart-foreground-muted, #64748b)",
  strokeOpacity = 0.2,
  tickLength = 4,
  labelColor = "var(--chart-foreground-muted, #64748b)",
  fontSize,
  labelOffset = 4,
}) {
  const { size, cx, cy, baseInnerRadius, outerRadius, startAngle, endAngle } =
    useRing();
  const sweep = endAngle - startAngle;
  const isFullCircle = Math.abs(Math.abs(sweep) - Math.PI * 2) < 0.01;

  const fractions = Array.isArray(ticks)
    ? ticks
    : Array.from(
        { length: Math.max(1, ticks) },
        (_, i) => i / Math.max(1, ticks),
      );

  const fs = fontSize || Math.max(9, Math.round(size * 0.042));

  return (
    <g>
      {fractions.map((frac) => {
        if (isFullCircle && Math.abs(frac - 1) < 0.001) return null;
        const a = startAngle + frac * sweep;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const x1 = cx + cos * baseInnerRadius;
        const y1 = cy + sin * baseInnerRadius;
        const x2 = cx + cos * (outerRadius + tickLength);
        const y2 = cy + sin * (outerRadius + tickLength);
        const lx =
          cx + cos * (outerRadius + tickLength + labelOffset + fs * 0.55);
        const ly =
          cy + sin * (outerRadius + tickLength + labelOffset + fs * 0.55);

        return (
          <g key={frac}>
            {showSpokes && (
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={stroke}
                strokeOpacity={strokeOpacity}
                strokeWidth="1"
              />
            )}
            {showLabels && (
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={fs}
                fontWeight="600"
                fill={labelColor}
                className="font-mono"
              >
                {tickFormat(frac)}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

export function RingLabels({
  format = (d) => d.label,
  colorByRing = false,
  color = "var(--chart-foreground-muted, #64748b)",
  fontSize,
  offset,
}) {
  const { data, cx, cy, strokeWidth, startAngle, hoveredIndex, getRingBounds } =
    useRing();
  const fs = fontSize || Math.max(9.5, Math.min(12, strokeWidth * 0.85));
  const gap = offset !== undefined ? offset : fs * 0.6;

  return (
    <g>
      {data.map((item, idx) => {
        const { midR } = getRingBounds(idx);
        const ringColor = colorByRing
          ? item.color || defaultRingColors[idx % defaultRingColors.length]
          : color;
        const lx =
          cx + Math.cos(startAngle) * midR - Math.sin(startAngle) * -gap;
        const ly =
          cy + Math.sin(startAngle) * midR + Math.cos(startAngle) * -gap;
        const isDimmed = hoveredIndex !== null && hoveredIndex !== idx;

        return (
          <text
            key={item.label}
            x={lx}
            y={ly}
            textAnchor="end"
            dominantBaseline="central"
            fontSize={fs}
            fontWeight="600"
            fill={ringColor}
            style={{
              opacity: isDimmed ? 0.35 : 1,
              transition: "opacity 0.2s ease",
            }}
          >
            {format(item, idx)}
          </text>
        );
      })}
    </g>
  );
}
