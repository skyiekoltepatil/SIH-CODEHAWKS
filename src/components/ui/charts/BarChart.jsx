import React, { useId, useMemo, useState } from "react";
import { ParentSize } from "@visx/responsive";
import {
  line as d3Line,
  curveLinear,
  curveMonotoneX,
  curveNatural,
  curveStepAfter,
} from "d3-shape";
import { CartesianChartContext, useCartesianChart } from "./CartesianContext";

function resolveTooltipCurve(curve) {
  if (curve === "linear") return curveLinear;
  if (curve === "natural") return curveNatural;
  if (curve === "step") return curveStepAfter;
  return curveMonotoneX;
}

function buildCurveSamples(
  data,
  dataKey,
  curveName,
  margin,
  innerW,
  innerH,
  domain,
) {
  if (!data || data.length === 0) return [];
  const spanVal = Math.max(1e-6, domain.max - domain.min);
  const pts = data.map((row, idx) => ({
    x:
      margin.left +
      (data.length === 1 ? innerW / 2 : (idx / (data.length - 1)) * innerW),
    y:
      margin.top +
      (1 - ((Number(row?.[dataKey]) || 0) - domain.min) / spanVal) * innerH,
  }));

  if (pts.length === 1) return pts;

  const d = d3Line()
    .x((p) => p.x)
    .y((p) => p.y)
    .curve(resolveTooltipCurve(curveName))(pts);
  if (d && typeof document !== "undefined") {
    try {
      const pathEl = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
      );
      pathEl.setAttribute("d", d);
      if (typeof pathEl.getTotalLength === "function") {
        const totalLen = pathEl.getTotalLength();
        if (totalLen > 0) {
          const steps = 160;
          const samples = [];
          for (let i = 0; i <= steps; i++) {
            const pt = pathEl.getPointAtLength((i / steps) * totalLen);
            samples.push({ x: pt.x, y: pt.y });
          }
          return samples;
        }
      }
    } catch {
      // Fall back to piecewise points if SVG path sampling is unavailable
    }
  }
  return pts;
}

function lookupYAtX(samples, targetX, fallbackY) {
  if (!samples || samples.length === 0) return fallbackY;
  if (targetX <= samples[0].x) return samples[0].y;
  const last = samples[samples.length - 1];
  if (targetX >= last.x) return last.y;

  let lo = 0;
  let hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].x <= targetX) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const dx = b.x - a.x;
  if (dx <= 1e-6) return a.y;
  const t = Math.max(0, Math.min(1, (targetX - a.x) / dx));
  return a.y + t * (b.y - a.y);
}

function flattenChildren(children) {
  const result = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      result.push(...flattenChildren(child.props?.children));
    } else {
      result.push(child);
    }
  });
  return result;
}

function collectBarSeries(children) {
  const series = [];
  flattenChildren(children).forEach((child) => {
    if (child.props?.dataKey) {
      series.push({
        dataKey: child.props.dataKey,
        fill: child.props.fill || "var(--chart-line-primary, #2563eb)",
        stroke:
          child.props.stroke ||
          child.props.fill ||
          "var(--chart-line-primary, #2563eb)",
        label: child.props.label || child.props.dataKey,
      });
    }
  });
  return series;
}

function BarCanvas({
  data,
  xDataKey,
  margin,
  barGap,
  barWidth: fixedBarWidth,
  orientation,
  stacked,
  stackGap,
  width,
  height,
  children,
  className,
}) {
  const [hoveredColIdx, setHoveredColIdx] = useState(null);
  const series = useMemo(() => collectBarSeries(children), [children]);

  const innerW = Math.max(40, width - margin.left - margin.right);
  const innerH = Math.max(40, height - margin.top - margin.bottom);

  const domain = useMemo(() => {
    let min = 0;
    let max = 0;
    data.forEach((row) => {
      if (stacked) {
        let sum = 0;
        series.forEach((s) => {
          sum += Math.max(0, Number(row?.[s.dataKey]) || 0);
        });
        if (sum > max) max = sum;
      } else {
        series.forEach((s) => {
          const v = Number(row?.[s.dataKey]) || 0;
          if (v < min) min = v;
          if (v > max) max = v;
        });
      }
    });
    if (max === min) max = min + 10;
    // Slight 10% headroom for clean visuals
    const paddedMax = max > 0 ? max * 1.1 : max;
    const paddedMin = min < 0 ? min * 1.1 : 0;
    return { min: paddedMin, max: paddedMax };
  }, [data, series, stacked]);

  const ctxValue = useMemo(
    () => ({
      kind: "bar",
      data,
      xDataKey,
      width,
      height,
      margin,
      innerW,
      innerH,
      series,
      domain,
      orientation,
      stacked,
      stackGap,
      barGap,
      fixedBarWidth,
      hoveredIdx: hoveredColIdx,
      setHoveredIdx: setHoveredColIdx,
    }),
    [
      data,
      xDataKey,
      width,
      height,
      margin,
      innerW,
      innerH,
      series,
      domain,
      orientation,
      stacked,
      stackGap,
      barGap,
      fixedBarWidth,
      hoveredColIdx,
    ],
  );

  const svgChildren = [];
  const overlayChildren = [];
  flattenChildren(children).forEach((child) => {
    if (child.type === ChartTooltip || child.props?.isOverlay) {
      overlayChildren.push(child);
    } else {
      svgChildren.push(child);
    }
  });

  return (
    <CartesianChartContext.Provider value={ctxValue}>
      <div
        className={`relative w-full select-none ${className}`}
        style={{ height }}
        onMouseLeave={() => setHoveredColIdx(null)}
      >
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ overflow: "visible" }}
          role="img"
          aria-label="Bar comparison chart"
        >
          {svgChildren}
        </svg>
        {overlayChildren}
      </div>
    </CartesianChartContext.Provider>
  );
}

export function BarChart({
  data = [],
  xDataKey = "name",
  margin: partialMargin,
  aspectRatio = "2 / 1",
  barGap = 0.24,
  barWidth,
  orientation = "vertical",
  stacked = false,
  stackGap = 2,
  className = "",
  children,
}) {
  const defaultMargin =
    orientation === "horizontal"
      ? { top: 18, right: 32, bottom: 24, left: 136 }
      : { top: 24, right: 24, bottom: 34, left: 36 };
  const margin = { ...defaultMargin, ...(partialMargin || {}) };

  return (
    <div className={`w-full ${className}`} style={{ aspectRatio }}>
      <ParentSize>
        {({ width, height }) => {
          const w = Math.max(240, width || 460);
          const h = Math.max(160, height > 40 ? height : 230);
          return (
            <BarCanvas
              data={data}
              xDataKey={xDataKey}
              margin={margin}
              barGap={barGap}
              barWidth={barWidth}
              orientation={orientation}
              stacked={stacked}
              stackGap={stackGap}
              width={w}
              height={h}
              className=""
            >
              {children}
            </BarCanvas>
          );
        }}
      </ParentSize>
    </div>
  );
}

export function Bar({
  dataKey,
  fill = "var(--chart-line-primary, #2563eb)",
  lineCap = 6,
  animate = true,
  animationType = "grow",
  fadedOpacity = 0.35,
  staggerDelay,
  showValue = false,
  valueLabelFormatter = (v) => Number(v).toLocaleString("en-IN"),
  valueLabelColor = "#ffffff",
  valueLabelPosition = "center",
}) {
  const {
    data,
    margin,
    innerW,
    innerH,
    series,
    domain,
    orientation,
    stacked,
    stackGap,
    barGap,
    fixedBarWidth,
    hoveredIdx,
    setHoveredIdx,
  } = useCartesianChart();

  const seriesIdx = Math.max(
    0,
    series.findIndex((s) => s.dataKey === dataKey),
  );
  const seriesCount = Math.max(1, series.length);
  const count = Math.max(1, data.length);
  const spanVal = Math.max(1e-6, domain.max - domain.min);
  const delayStep =
    staggerDelay !== undefined ? staggerDelay : Math.min(0.06, 0.5 / count);

  const rx =
    lineCap === "round" ? 6 : lineCap === "butt" ? 0 : Number(lineCap) || 0;

  if (orientation === "horizontal") {
    const slotH = innerH / count;
    const bandH = slotH * (1 - barGap);
    const singleBarH = stacked
      ? Math.max(8, bandH)
      : Math.max(6, (bandH - (seriesCount - 1) * 4) / seriesCount);

    const zeroX = margin.left + ((0 - domain.min) / spanVal) * innerW;

    return (
      <g>
        {data.map((row, rowIdx) => {
          const val = Number(row?.[dataKey]) || 0;
          let baseOffset = 0;
          if (stacked) {
            for (let s = 0; s < seriesIdx; s++) {
              baseOffset += Math.max(0, Number(row?.[series[s].dataKey]) || 0);
            }
          }
          const slotTop = margin.top + rowIdx * slotH + (slotH - bandH) / 2;
          const barY = stacked
            ? slotTop
            : slotTop + seriesIdx * (singleBarH + 4);
          const barLen = (Math.abs(val) / spanVal) * innerW;
          const startX = stacked
            ? zeroX +
              (baseOffset / spanVal) * innerW +
              (seriesIdx > 0 ? stackGap : 0)
            : val >= 0
              ? zeroX
              : zeroX - barLen;

          const isDimmed = hoveredIdx !== null && hoveredIdx !== rowIdx;
          const labelX =
            valueLabelPosition === "top"
              ? startX + Math.max(barLen - 8, 8)
              : startX + barLen / 2;

          return (
            <g
              key={rowIdx}
              onMouseEnter={() => setHoveredIdx(rowIdx)}
              style={{
                cursor: "pointer",
                opacity: isDimmed ? fadedOpacity : 1,
                transition: "opacity 0.2s ease",
              }}
            >
              <rect
                x={startX}
                y={barY}
                width={Math.max(2, barLen)}
                height={singleBarH}
                rx={rx}
                fill={fill}
                className="chart-anim-bar"
                style={{
                  transformOrigin: `${startX}px ${barY}px`,
                  animation:
                    animate && animationType === "grow"
                      ? `barGrowX 0.7s cubic-bezier(0.22, 1, 0.36, 1) ${rowIdx * delayStep}s both`
                      : undefined,
                }}
              />
              {showValue && barLen > 42 && (
                <text
                  x={labelX}
                  y={barY + singleBarH / 2}
                  textAnchor={valueLabelPosition === "top" ? "end" : "middle"}
                  dominantBaseline="central"
                  fontSize="11"
                  fontWeight="700"
                  fill={valueLabelColor}
                  className="pointer-events-none font-mono"
                >
                  {valueLabelFormatter(val)}
                </text>
              )}
            </g>
          );
        })}
      </g>
    );
  }

  // Vertical bars
  const slotW = innerW / count;
  const groupW = slotW * (1 - barGap);
  const singleBarW = fixedBarWidth
    ? fixedBarWidth
    : stacked
      ? Math.max(10, groupW)
      : Math.max(8, (groupW - (seriesCount - 1) * 4) / seriesCount);

  const zeroY = margin.top + (1 - (0 - domain.min) / spanVal) * innerH;

  return (
    <g>
      {data.map((row, rowIdx) => {
        const val = Number(row?.[dataKey]) || 0;
        let baseOffset = 0;
        if (stacked) {
          for (let s = 0; s < seriesIdx; s++) {
            baseOffset += Math.max(0, Number(row?.[series[s].dataKey]) || 0);
          }
        }
        const totalGroupWidth = stacked
          ? singleBarW
          : seriesCount * singleBarW + (seriesCount - 1) * 4;
        const slotLeft =
          margin.left + rowIdx * slotW + (slotW - totalGroupWidth) / 2;
        const barX = stacked
          ? slotLeft
          : slotLeft + seriesIdx * (singleBarW + 4);
        const barH = (Math.abs(val) / spanVal) * innerH;
        const baseY = stacked
          ? zeroY -
            (baseOffset / spanVal) * innerH -
            (seriesIdx > 0 ? stackGap : 0)
          : zeroY;
        const barY = val >= 0 ? baseY - barH : baseY;

        const isDimmed = hoveredIdx !== null && hoveredIdx !== rowIdx;
        const labelY =
          valueLabelPosition === "top"
            ? barY + 12
            : valueLabelPosition === "bottom"
              ? barY + barH - 8
              : barY + barH / 2;

        return (
          <g
            key={rowIdx}
            onMouseEnter={() => setHoveredIdx(rowIdx)}
            style={{
              cursor: "pointer",
              opacity: isDimmed ? fadedOpacity : 1,
              transition: "opacity 0.2s ease",
            }}
          >
            <rect
              x={barX}
              y={barY}
              width={singleBarW}
              height={Math.max(2, barH)}
              rx={rx}
              fill={fill}
              className="chart-anim-bar"
              style={{
                transformOrigin: `${barX}px ${baseY}px`,
                animation:
                  animate && animationType === "grow"
                    ? `barGrowY 0.7s cubic-bezier(0.22, 1, 0.36, 1) ${rowIdx * delayStep}s both`
                    : undefined,
              }}
            />
            {showValue && barH > 22 && singleBarW > 24 && (
              <text
                x={barX + singleBarW / 2}
                y={labelY}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="10"
                fontWeight="700"
                fill={valueLabelColor}
                className="pointer-events-none font-mono"
              >
                {valueLabelFormatter(val)}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

export function BarXAxis({ maxLabels = 12, showAllLabels = false }) {
  const { data, xDataKey, margin, innerW, innerH, hoveredIdx } =
    useCartesianChart();
  const count = Math.max(1, data.length);
  const slotW = innerW / count;
  const step =
    showAllLabels || count <= maxLabels ? 1 : Math.ceil(count / maxLabels);

  return (
    <g>
      {data.map((row, idx) => {
        if (idx % step !== 0 && idx !== count - 1) return null;
        const x = margin.left + idx * slotW + slotW / 2;
        const active = hoveredIdx === idx;
        return (
          <text
            key={idx}
            x={x}
            y={margin.top + innerH + 18}
            textAnchor="middle"
            fontSize="11.5"
            fontWeight={active ? 700 : 500}
            fill={
              active
                ? "var(--chart-line-primary, #2563eb)"
                : "var(--chart-foreground-muted, #64748b)"
            }
          >
            {String(row?.[xDataKey] ?? "")}
          </text>
        );
      })}
    </g>
  );
}

export function BarYAxis({ maxLabels = 20 }) {
  const { data, xDataKey, margin, innerH, hoveredIdx } = useCartesianChart();
  const count = Math.max(1, data.length);
  const slotH = innerH / count;
  const step = count <= maxLabels ? 1 : Math.ceil(count / maxLabels);

  return (
    <g>
      {data.map((row, idx) => {
        if (idx % step !== 0) return null;
        const y = margin.top + idx * slotH + slotH / 2;
        const active = hoveredIdx === idx;
        return (
          <text
            key={idx}
            x={margin.left - 10}
            y={y}
            textAnchor="end"
            dominantBaseline="central"
            fontSize="12"
            fontWeight={active ? 700 : 600}
            fill={
              active
                ? "var(--chart-line-primary, #2563eb)"
                : "var(--chart-foreground, #334155)"
            }
          >
            {String(row?.[xDataKey] ?? "")}
          </text>
        );
      })}
    </g>
  );
}

export function Grid({
  horizontal = true,
  vertical = false,
  fadeHorizontal = true,
  fadeVertical = false,
  strokeDasharray = "3 4",
  highlightRowValues = [],
}) {
  const uid = useId().replace(/:/g, "");
  const { margin, innerW, innerH, domain, data } = useCartesianChart();

  const ticks = 4;
  const hLines = Array.from({ length: ticks + 1 }, (_, i) => i / ticks);
  const spanVal = Math.max(1e-6, domain.max - domain.min);
  const hGradId = `grid-hf-${uid}`;
  const vGradId = `grid-vf-${uid}`;

  return (
    <g>
      <defs>
        <linearGradient
          id={hGradId}
          gradientUnits="userSpaceOnUse"
          x1={margin.left}
          y1={0}
          x2={margin.left + innerW}
          y2={0}
        >
          <stop
            offset="0%"
            stopColor="var(--chart-grid, #94a3b8)"
            stopOpacity="0"
          />
          <stop
            offset="8%"
            stopColor="var(--chart-grid, #94a3b8)"
            stopOpacity="0.95"
          />
          <stop
            offset="92%"
            stopColor="var(--chart-grid, #94a3b8)"
            stopOpacity="0.95"
          />
          <stop
            offset="100%"
            stopColor="var(--chart-grid, #94a3b8)"
            stopOpacity="0"
          />
        </linearGradient>
        <linearGradient
          id={vGradId}
          gradientUnits="userSpaceOnUse"
          x1={0}
          y1={margin.top}
          x2={0}
          y2={margin.top + innerH}
        >
          <stop
            offset="0%"
            stopColor="var(--chart-grid, #94a3b8)"
            stopOpacity="0"
          />
          <stop
            offset="8%"
            stopColor="var(--chart-grid, #94a3b8)"
            stopOpacity="0.9"
          />
          <stop
            offset="92%"
            stopColor="var(--chart-grid, #94a3b8)"
            stopOpacity="0.9"
          />
          <stop
            offset="100%"
            stopColor="var(--chart-grid, #94a3b8)"
            stopOpacity="0"
          />
        </linearGradient>
      </defs>

      {horizontal &&
        hLines.map((t) => {
          const y = margin.top + t * innerH;
          const tickVal = Math.round(domain.max - t * spanVal);
          return (
            <g key={t}>
              <line
                x1={margin.left}
                x2={margin.left + innerW}
                y1={y}
                y2={y}
                stroke={
                  fadeHorizontal
                    ? `url(#${hGradId})`
                    : "var(--chart-grid, rgba(148,163,184,0.28))"
                }
                strokeWidth="1"
                strokeDasharray={strokeDasharray}
              />
              {margin.left >= 28 && (
                <text
                  x={margin.left - 8}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--chart-foreground-muted, #64748b)"
                  className="font-mono"
                >
                  {tickVal >= 1000
                    ? `${(tickVal / 1000).toFixed(tickVal % 1000 === 0 ? 0 : 1)}k`
                    : tickVal}
                </text>
              )}
            </g>
          );
        })}

      {highlightRowValues.map((rv) => {
        const y = margin.top + (1 - (rv - domain.min) / spanVal) * innerH;
        return (
          <line
            key={rv}
            x1={margin.left}
            x2={margin.left + innerW}
            y1={y}
            y2={y}
            stroke="var(--chart-foreground-muted, #64748b)"
            strokeOpacity="0.4"
            strokeWidth="1.2"
          />
        );
      })}

      {vertical &&
        data.map((_, idx) => {
          const x =
            margin.left +
            (data.length === 1
              ? innerW / 2
              : (idx / (data.length - 1)) * innerW);
          return (
            <line
              key={idx}
              x1={x}
              x2={x}
              y1={margin.top}
              y2={margin.top + innerH}
              stroke={
                fadeVertical
                  ? `url(#${vGradId})`
                  : "var(--chart-grid, rgba(148,163,184,0.22))"
              }
              strokeWidth="1"
              strokeDasharray={strokeDasharray}
            />
          );
        })}
    </g>
  );
}

export function ChartTooltip({
  showCrosshair = false,
  showDots = true,
  showDatePill = true,
  valueFormatter = (v) => Number(v).toLocaleString("en-IN"),
}) {
  const {
    kind,
    data,
    xDataKey,
    margin,
    innerW,
    innerH,
    series,
    domain,
    orientation,
    hoveredIdx,
    hoverRatio,
  } = useCartesianChart();

  const curveSamplesByKey = useMemo(() => {
    if (kind !== "area" || !data || data.length === 0) return {};
    const out = {};
    series.forEach((s) => {
      out[s.dataKey] = buildCurveSamples(
        data,
        s.dataKey,
        s.curve,
        margin,
        innerW,
        innerH,
        domain,
      );
    });
    return out;
  }, [kind, data, series, margin, innerW, innerH, domain]);

  if (hoveredIdx === null || !data[hoveredIdx]) return null;
  const row = data[hoveredIdx];
  const count = Math.max(1, data.length);
  const spanVal = Math.max(1e-6, domain.max - domain.min);
  const hasSmoothRatio =
    kind === "area" && hoverRatio !== null && hoverRatio !== undefined;

  let anchorX = margin.left + innerW / 2;
  let anchorY = margin.top + 10;

  if (kind === "bar") {
    if (orientation === "horizontal") {
      const slotH = innerH / count;
      anchorY = margin.top + hoveredIdx * slotH + slotH / 2;
      anchorX = margin.left + innerW * 0.55;
    } else {
      const slotW = innerW / count;
      anchorX = margin.left + hoveredIdx * slotW + slotW / 2;
    }
  } else if (hasSmoothRatio) {
    anchorX = margin.left + hoverRatio * innerW;
  } else {
    anchorX =
      margin.left +
      (count === 1 ? innerW / 2 : (hoveredIdx / (count - 1)) * innerW);
  }

  const alignRight = anchorX > margin.left + innerW * 0.62;
  const tipX = alignRight
    ? Math.max(8, anchorX - 168)
    : Math.min(margin.left + innerW - 156, anchorX + 14);
  const tipY = Math.max(6, Math.min(anchorY, margin.top + innerH - 76));

  const floatPos =
    hasSmoothRatio && count > 1 ? hoverRatio * (count - 1) : hoveredIdx;
  const idx0 = Math.floor(floatPos);
  const idx1 = Math.min(count - 1, idx0 + 1);
  const frac = floatPos - idx0;

  return (
    <>
      {(showCrosshair || (kind === "area" && showDots)) &&
        orientation !== "horizontal" && (
          <svg
            width="100%"
            height="100%"
            className="pointer-events-none absolute inset-0"
            style={{ overflow: "visible" }}
          >
            {showCrosshair && (
              <line
                x1={anchorX}
                x2={anchorX}
                y1={margin.top}
                y2={margin.top + innerH}
                stroke="var(--chart-crosshair, #3b82f6)"
                strokeOpacity="0.55"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
            )}
            {showDots &&
              kind === "area" &&
              series.map((s) => {
                const v = Number(row?.[s.dataKey]) || 0;
                const fallbackY =
                  margin.top + (1 - (v - domain.min) / spanVal) * innerH;
                const y = hasSmoothRatio
                  ? lookupYAtX(curveSamplesByKey[s.dataKey], anchorX, fallbackY)
                  : fallbackY;
                return (
                  <g key={s.dataKey}>
                    <circle
                      cx={anchorX}
                      cy={y}
                      r="9"
                      fill={s.stroke}
                      fillOpacity="0.16"
                    />
                    <circle
                      cx={anchorX}
                      cy={y}
                      r="4"
                      fill="#ffffff"
                      stroke={s.stroke}
                      strokeWidth="2.2"
                    />
                  </g>
                );
              })}
          </svg>
        )}

      <div
        className="pointer-events-none absolute top-0 left-0 z-30 min-w-[148px] rounded-xl border border-slate-200/90 bg-white/95 p-2.5 text-[12px] shadow-lg backdrop-blur-md dark:border-white/15 dark:bg-[#0f172a]/95"
        style={{
          transform: `translate3d(${tipX}px, ${tipY}px, 0)`,
          transition: "transform 110ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {showDatePill && (
          <p className="mb-1.5 inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800 dark:bg-white/10 dark:text-slate-100">
            {String(row?.[xDataKey] ?? "")}
          </p>
        )}
        <div className="space-y-1">
          {series.map((s) => {
            const displayVal = hasSmoothRatio
              ? Math.round(
                  (Number(data[idx0]?.[s.dataKey]) || 0) +
                    frac *
                      ((Number(data[idx1]?.[s.dataKey]) || 0) -
                        (Number(data[idx0]?.[s.dataKey]) || 0)),
                )
              : (row?.[s.dataKey] ?? 0);

            return (
              <div
                key={s.dataKey}
                className="flex items-center justify-between gap-3"
              >
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: s.stroke }}
                  />
                  {s.label}
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {valueFormatter(displayVal)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
ChartTooltip.isOverlay = true;
