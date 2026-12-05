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
import { ChartTooltip } from "./BarChart";

function flattenLineChildren(children) {
  const result = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      result.push(...flattenLineChildren(child.props?.children));
    } else {
      result.push(child);
    }
  });
  return result;
}

function collectLineSeries(children) {
  const series = [];
  flattenLineChildren(children).forEach((child) => {
    if (child.props?.dataKey) {
      const color =
        child.props.stroke ||
        child.props.fill ||
        "var(--chart-line-primary, #2563eb)";
      series.push({
        dataKey: child.props.dataKey,
        fill: color,
        stroke: color,
        label: child.props.label || child.props.dataKey,
        curve: child.props.curve || "natural",
      });
    }
  });
  return series;
}

function getCurveFn(curve) {
  if (curve === "linear") return curveLinear;
  if (curve === "natural") return curveNatural;
  if (curve === "step") return curveStepAfter;
  return curveMonotoneX;
}

function LineCanvas({
  data,
  xDataKey,
  margin,
  width,
  height,
  children,
  className,
  interactive = true,
}) {
  const [hoverState, setHoverState] = useState({ idx: null, ratio: null });
  const hoveredIdx = hoverState.idx;
  const hoverRatio = hoverState.ratio;
  const series = useMemo(() => collectLineSeries(children), [children]);

  const innerW = Math.max(40, width - margin.left - margin.right);
  const innerH = Math.max(40, height - margin.top - margin.bottom);

  const domain = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    data.forEach((row) => {
      series.forEach((s) => {
        const v = Number(row?.[s.dataKey]);
        if (!Number.isFinite(v)) return;
        if (v < min) min = v;
        if (v > max) max = v;
      });
    });
    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      return { min: 0, max: 100 };
    }
    if (max === min) {
      return { min: Math.max(0, min - 10), max: max + 10 };
    }
    const padLow = min >= 0 ? 0 : min * 1.08;
    const padHigh = max * 1.12;
    return { min: padLow, max: padHigh };
  }, [data, series]);

  const ctxValue = useMemo(
    () => ({
      kind: "area",
      data,
      xDataKey,
      width,
      height,
      margin,
      innerW,
      innerH,
      series,
      domain,
      orientation: "vertical",
      hoveredIdx,
      hoverRatio,
      setHoveredIdx: (idx) => setHoverState({ idx, ratio: null }),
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
      hoveredIdx,
      hoverRatio,
    ],
  );

  const handleMouseMove = (e) => {
    if (!interactive || data.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left - margin.left;
    const ratio = Math.max(0, Math.min(1, relX / Math.max(1, innerW)));
    const idx = Math.round(ratio * Math.max(0, data.length - 1));
    setHoverState({ idx, ratio });
  };

  const svgChildren = [];
  const overlayChildren = [];
  flattenLineChildren(children).forEach((child) => {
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
        onMouseMove={handleMouseMove}
        onMouseLeave={() =>
          interactive && setHoverState({ idx: null, ratio: null })
        }
      >
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ overflow: "visible" }}
          role="img"
          aria-label="Multi-series trend line chart"
        >
          {svgChildren}
        </svg>
        {overlayChildren}
      </div>
    </CartesianChartContext.Provider>
  );
}

export function LineChart({
  data = [],
  xDataKey = "label",
  margin: partialMargin,
  aspectRatio = "2.15 / 1",
  style,
  className = "",
  interactive = true,
  children,
}) {
  const margin = {
    top: 16,
    right: 16,
    bottom: 28,
    left: 38,
    ...(partialMargin || {}),
  };

  return (
    <div
      className={`w-full ${className}`}
      style={{ aspectRatio: style?.height ? undefined : aspectRatio, ...style }}
    >
      <ParentSize>
        {({ width, height }) => {
          const w = Math.max(240, width || 480);
          const h = Math.max(160, height > 40 ? height : 230);
          return (
            <LineCanvas
              data={data}
              xDataKey={xDataKey}
              margin={margin}
              width={w}
              height={h}
              interactive={interactive}
              className=""
            >
              {children}
            </LineCanvas>
          );
        }}
      </ParentSize>
    </div>
  );
}

export function Line({
  dataKey,
  stroke = "var(--chart-line-primary, #2563eb)",
  strokeWidth = 2.4,
  curve = "natural",
  fadeEdges = true,
  dimmed = false,
  highlighted = false,
  showGlow = true,
}) {
  const uid = useId().replace(/:/g, "");
  const { data, margin, innerW, innerH, domain } = useCartesianChart();
  const spanVal = Math.max(1e-6, domain.max - domain.min);
  const gradId = `line-fade-${uid}`;

  const pathD = useMemo(() => {
    if (data.length === 0) return "";
    const pts = data.map((row, idx) => ({
      x:
        margin.left +
        (data.length === 1 ? innerW / 2 : (idx / (data.length - 1)) * innerW),
      y:
        margin.top +
        (1 - ((Number(row?.[dataKey]) || 0) - domain.min) / spanVal) * innerH,
    }));
    return (
      d3Line()
        .x((p) => p.x)
        .y((p) => p.y)
        .curve(getCurveFn(curve))(pts) || ""
    );
  }, [
    data,
    dataKey,
    margin.left,
    margin.top,
    innerW,
    innerH,
    domain.min,
    spanVal,
    curve,
  ]);

  if (!pathD) return null;

  return (
    <g
      style={{
        opacity: dimmed ? 0.22 : 1,
        transition: "opacity 0.2s ease",
      }}
    >
      {fadeEdges && (
        <defs>
          <linearGradient
            id={gradId}
            gradientUnits="userSpaceOnUse"
            x1={margin.left}
            y1={0}
            x2={margin.left + innerW}
            y2={0}
          >
            <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
            <stop offset="8%" stopColor={stroke} stopOpacity="1" />
            <stop offset="92%" stopColor={stroke} stopOpacity="1" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0.25" />
          </linearGradient>
        </defs>
      )}
      <path
        d={pathD}
        fill="none"
        stroke={fadeEdges ? `url(#${gradId})` : stroke}
        strokeWidth={highlighted ? strokeWidth + 0.8 : strokeWidth}
        strokeLinecap="round"
        style={{
          filter:
            showGlow && highlighted
              ? `drop-shadow(0 0 6px ${stroke})`
              : undefined,
        }}
      />
    </g>
  );
}

export function LineXAxis({ maxLabels = 6 }) {
  const { data, xDataKey, margin, innerW, innerH, hoveredIdx } =
    useCartesianChart();
  const count = Math.max(1, data.length);
  const indices = useMemo(() => {
    if (count <= maxLabels) return data.map((_, i) => i);
    const out = [];
    for (let i = 0; i < maxLabels; i++) {
      out.push(Math.round((i * (count - 1)) / (maxLabels - 1)));
    }
    return [...new Set(out)];
  }, [count, data, maxLabels]);

  return (
    <g>
      {indices.map((idx) => {
        const x =
          margin.left +
          (count === 1 ? innerW / 2 : (idx / (count - 1)) * innerW);
        const active = hoveredIdx === idx;
        return (
          <text
            key={idx}
            x={x}
            y={margin.top + innerH + 18}
            textAnchor={
              idx === 0 ? "start" : idx === count - 1 ? "end" : "middle"
            }
            fontSize="11"
            fontWeight={active ? 700 : 500}
            fill={
              active
                ? "var(--chart-line-primary, #2563eb)"
                : "var(--chart-foreground-muted, #64748b)"
            }
          >
            {String(data[idx]?.[xDataKey] ?? "")}
          </text>
        );
      })}
    </g>
  );
}
