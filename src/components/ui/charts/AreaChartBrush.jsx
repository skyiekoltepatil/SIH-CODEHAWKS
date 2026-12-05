import React, { useId, useMemo, useRef, useState } from "react";
import { ParentSize } from "@visx/responsive";
import {
  area as d3Area,
  line as d3Line,
  curveLinear,
  curveMonotoneX,
  curveNatural,
  curveStepAfter,
} from "d3-shape";
import { CartesianChartContext, useCartesianChart } from "./CartesianContext";
import { ChartTooltip } from "./BarChart";

function flattenAreaChildren(children) {
  const result = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      result.push(...flattenAreaChildren(child.props?.children));
    } else {
      result.push(child);
    }
  });
  return result;
}

function collectAreaSeries(children) {
  const series = [];
  flattenAreaChildren(children).forEach((child) => {
    if (child.props?.dataKey) {
      series.push({
        dataKey: child.props.dataKey,
        fill: child.props.fill || "var(--chart-line-primary, #2563eb)",
        stroke:
          child.props.stroke ||
          child.props.fill ||
          "var(--chart-line-primary, #2563eb)",
        label: child.props.label || child.props.dataKey,
        curve: child.props.curve || "monotone",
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

function AreaCanvas({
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
  const series = useMemo(() => collectAreaSeries(children), [children]);

  const innerW = Math.max(40, width - margin.left - margin.right);
  const innerH = Math.max(30, height - margin.top - margin.bottom);

  const domain = useMemo(() => {
    let min = 0;
    let max = 0;
    data.forEach((row) => {
      series.forEach((s) => {
        const v = Number(row?.[s.dataKey]) || 0;
        if (v < min) min = v;
        if (v > max) max = v;
      });
    });
    if (max === min) max = min + 10;
    return { min: min < 0 ? min * 1.1 : 0, max: max * 1.12 };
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
  flattenAreaChildren(children).forEach((child) => {
    if (
      child.type === ChartTooltip ||
      child.type === ChartBrush ||
      child.props?.isOverlay
    ) {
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
          aria-label="Interactive trend area chart"
        >
          {svgChildren}
        </svg>
        {overlayChildren}
      </div>
    </CartesianChartContext.Provider>
  );
}

export function AreaChart({
  data = [],
  xDataKey = "label",
  xDomain,
  margin: partialMargin,
  aspectRatio = "2.35 / 1",
  style,
  className = "",
  interactive = true,
  children,
}) {
  const margin = {
    top: 18,
    right: 20,
    bottom: 28,
    left: 36,
    ...(partialMargin || {}),
  };

  const visibleData = useMemo(() => {
    if (!xDomain || !Array.isArray(xDomain) || data.length <= 2) return data;
    const [startIdx, endIdx] = xDomain;
    return data.slice(Math.max(0, startIdx), Math.min(data.length, endIdx + 1));
  }, [data, xDomain]);

  return (
    <div
      className={`w-full ${className}`}
      style={{ aspectRatio: style?.height ? undefined : aspectRatio, ...style }}
    >
      <ParentSize>
        {({ width, height }) => {
          const w = Math.max(220, width || 460);
          const h = Math.max(40, height > 20 ? height : 200);
          return (
            <AreaCanvas
              data={visibleData}
              xDataKey={xDataKey}
              margin={margin}
              width={w}
              height={h}
              interactive={interactive}
              className=""
            >
              {children}
            </AreaCanvas>
          );
        }}
      </ParentSize>
    </div>
  );
}

function parseFadeEdges(fadeEdges) {
  if (!fadeEdges) return { left: 0, right: 0 };
  if (fadeEdges === true) return { left: 15, right: 15 };
  if (fadeEdges === "left") return { left: 15, right: 0 };
  if (fadeEdges === "right") return { left: 0, right: 15 };
  return {
    left: Math.max(0, Math.min(50, Number(fadeEdges.left) || 0)),
    right: Math.max(0, Math.min(50, Number(fadeEdges.right) || 0)),
  };
}

export function Area({
  dataKey,
  fill = "var(--chart-line-primary, #2563eb)",
  stroke,
  fillOpacity = 0.35,
  gradientToOpacity = 0,
  fadeBottom,
  strokeWidth = 2.2,
  curve = "monotone",
  animate = true,
  animationDuration = 950,
  showLine = true,
  showHighlight = true,
  fadeEdges = false,
  highlighted = false,
  dimmed = false,
  dashFromIndex,
  dashArray = "6,4",
}) {
  const uid = useId().replace(/:/g, "");
  const { data, margin, innerW, innerH, domain, hoveredIdx, hoverRatio } =
    useCartesianChart();
  const lineColor = stroke || fill;
  const spanVal = Math.max(1e-6, domain.max - domain.min);
  const gradId = `area-grad-${uid}`;
  const edgeGradId = `area-edge-grad-${uid}`;
  const maskId = `area-mask-${uid}`;
  const hiGradId = `area-hi-grad-${uid}`;

  const edgePct = parseFadeEdges(fadeEdges);
  const hasEdgeFade = edgePct.left > 0 || edgePct.right > 0;

  const { solidLineD, dashedLineD, areaD } = useMemo(() => {
    if (data.length === 0) {
      return { solidLineD: "", dashedLineD: "", areaD: "" };
    }
    const pts = data.map((row, idx) => ({
      x:
        margin.left +
        (data.length === 1 ? innerW / 2 : (idx / (data.length - 1)) * innerW),
      y:
        margin.top +
        (1 - ((Number(row?.[dataKey]) || 0) - domain.min) / spanVal) * innerH,
    }));
    const cf = getCurveFn(curve);
    const lGen = d3Line()
      .x((p) => p.x)
      .y((p) => p.y)
      .curve(cf);
    const aGen = d3Area()
      .x((p) => p.x)
      .y0(margin.top + innerH)
      .y1((p) => p.y)
      .curve(cf);

    const splitIdx =
      typeof dashFromIndex === "number" &&
      dashFromIndex >= 0 &&
      dashFromIndex < pts.length - 1
        ? dashFromIndex
        : null;

    const sD =
      splitIdx !== null
        ? lGen(pts.slice(0, splitIdx + 1)) || ""
        : lGen(pts) || "";
    const dD = splitIdx !== null ? lGen(pts.slice(splitIdx)) || "" : "";

    return {
      solidLineD: sD,
      dashedLineD: dD,
      areaD: aGen(pts) || "",
    };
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
    dashFromIndex,
  ]);

  const hoverX =
    showHighlight && hoveredIdx !== null
      ? margin.left +
        (hoverRatio !== null && hoverRatio !== undefined
          ? hoverRatio * innerW
          : data.length <= 1
            ? innerW / 2
            : (hoveredIdx / (data.length - 1)) * innerW)
      : null;

  const fadeStopPct =
    typeof fadeBottom === "number"
      ? `${Math.max(5, Math.min(100, fadeBottom))}%`
      : "100%";

  return (
    <g
      className={animate ? "chart-anim-area" : undefined}
      style={{
        opacity: dimmed ? 0.24 : 1,
        animation: animate
          ? `areaReveal ${animationDuration}ms cubic-bezier(0.85, 0, 0.15, 1) both`
          : undefined,
        transition: "opacity 0.2s ease",
      }}
    >
      <defs>
        <linearGradient
          id={gradId}
          gradientUnits="userSpaceOnUse"
          x1={0}
          y1={margin.top}
          x2={0}
          y2={margin.top + innerH}
        >
          <stop
            offset="0%"
            stopColor={fill}
            stopOpacity={
              highlighted ? Math.min(0.55, fillOpacity + 0.12) : fillOpacity
            }
          />
          <stop
            offset={fadeStopPct}
            stopColor={fill}
            stopOpacity={gradientToOpacity}
          />
          {typeof fadeBottom === "number" && fadeBottom < 100 && (
            <stop
              offset="100%"
              stopColor={fill}
              stopOpacity={gradientToOpacity}
            />
          )}
        </linearGradient>

        {hasEdgeFade && (
          <>
            <linearGradient
              id={edgeGradId}
              gradientUnits="userSpaceOnUse"
              x1={margin.left}
              y1={0}
              x2={margin.left + innerW}
              y2={0}
            >
              <stop
                offset="0%"
                stopColor="#ffffff"
                stopOpacity={edgePct.left > 0 ? 0.08 : 1}
              />
              {edgePct.left > 0 && (
                <stop
                  offset={`${edgePct.left}%`}
                  stopColor="#ffffff"
                  stopOpacity="1"
                />
              )}
              {edgePct.right > 0 && (
                <stop
                  offset={`${100 - edgePct.right}%`}
                  stopColor="#ffffff"
                  stopOpacity="1"
                />
              )}
              <stop
                offset="100%"
                stopColor="#ffffff"
                stopOpacity={edgePct.right > 0 ? 0.08 : 1}
              />
            </linearGradient>
            <mask
              id={maskId}
              maskUnits="userSpaceOnUse"
              x={margin.left - 8}
              y={0}
              width={innerW + 16}
              height={margin.top + innerH + 24}
            >
              <rect
                x={margin.left - 8}
                y={0}
                width={innerW + 16}
                height={margin.top + innerH + 24}
                fill={`url(#${edgeGradId})`}
              />
            </mask>
          </>
        )}
        {hoverX !== null && (
          <linearGradient
            id={hiGradId}
            gradientUnits="userSpaceOnUse"
            x1={hoverX - 60}
            y1={0}
            x2={hoverX + 60}
            y2={0}
          >
            <stop offset="0%" stopColor={lineColor} stopOpacity="0" />
            <stop offset="35%" stopColor={lineColor} stopOpacity="0.85" />
            <stop offset="50%" stopColor={lineColor} stopOpacity="1" />
            <stop offset="65%" stopColor={lineColor} stopOpacity="0.85" />
            <stop offset="100%" stopColor={lineColor} stopOpacity="0" />
          </linearGradient>
        )}
      </defs>

      <g mask={hasEdgeFade ? `url(#${maskId})` : undefined}>
        {areaD && fillOpacity > 0 && (
          <path d={areaD} fill={`url(#${gradId})`} />
        )}
        {showLine && solidLineD && (
          <path
            d={solidLineD}
            fill="none"
            stroke={lineColor}
            strokeWidth={highlighted ? strokeWidth + 0.6 : strokeWidth}
            strokeLinecap="round"
          />
        )}
        {showLine && dashedLineD && (
          <path
            d={dashedLineD}
            fill="none"
            stroke={lineColor}
            strokeWidth={highlighted ? strokeWidth + 0.6 : strokeWidth}
            strokeDasharray={dashArray}
            strokeLinecap="round"
          />
        )}
      </g>

      {showLine && solidLineD && hoverX !== null && (
        <path
          d={solidLineD}
          fill="none"
          stroke={`url(#${hiGradId})`}
          strokeWidth={strokeWidth + 1.4}
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

export function XAxis({ maxLabels = 6, numTicks }) {
  const { data, xDataKey, margin, innerW, innerH, hoveredIdx } =
    useCartesianChart();
  const count = Math.max(1, data.length);
  const targetLabels = numTicks || maxLabels;

  const indices = useMemo(() => {
    if (count <= targetLabels) return data.map((_, i) => i);
    const out = [];
    for (let i = 0; i < targetLabels; i++) {
      out.push(Math.round((i * (count - 1)) / (targetLabels - 1)));
    }
    return [...new Set(out)];
  }, [count, data, targetLabels]);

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

export function ChartBrush({
  totalCount = 12,
  selection,
  onSelectionChange,
  blurPx = 1.5,
  fadeOuterEdges = true,
}) {
  const trackRef = useRef(null);
  const maxIdx = Math.max(1, totalCount - 1);
  const startIdx = selection
    ? Math.max(0, Math.min(maxIdx - 1, selection.startIdx))
    : 0;
  const endIdx = selection
    ? Math.max(startIdx + 1, Math.min(maxIdx, selection.endIdx))
    : maxIdx;

  const leftPct = (startIdx / maxIdx) * 100;
  const rightPct = ((maxIdx - endIdx) / maxIdx) * 100;

  const beginDrag = (mode, e) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || !onSelectionChange) return;

    const initX = e.clientX;
    const initStart = startIdx;
    const initEnd = endIdx;

    const onMove = (moveEvent) => {
      const dx = moveEvent.clientX - initX;
      const deltaIdx = Math.round((dx / Math.max(1, rect.width)) * maxIdx);

      if (mode === "left") {
        const nextStart = Math.max(
          0,
          Math.min(initEnd - 1, initStart + deltaIdx),
        );
        onSelectionChange({ startIdx: nextStart, endIdx: initEnd });
      } else if (mode === "right") {
        const nextEnd = Math.max(
          initStart + 1,
          Math.min(maxIdx, initEnd + deltaIdx),
        );
        onSelectionChange({ startIdx: initStart, endIdx: nextEnd });
      } else {
        const span = initEnd - initStart;
        const shiftedStart = Math.max(
          0,
          Math.min(maxIdx - span, initStart + deltaIdx),
        );
        onSelectionChange({
          startIdx: shiftedStart,
          endIdx: shiftedStart + span,
        });
      }
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <div
      ref={trackRef}
      className="pointer-events-auto absolute inset-0 select-none"
    >
      {/* Left dimmed overlay */}
      <div
        className="absolute inset-y-0 left-0 bg-slate-200/55 dark:bg-slate-950/60"
        style={{
          width: `${leftPct}%`,
          backdropFilter: blurPx ? `blur(${blurPx}px)` : undefined,
          maskImage: fadeOuterEdges
            ? "linear-gradient(90deg, transparent, black 18px)"
            : undefined,
        }}
      />
      {/* Right dimmed overlay */}
      <div
        className="absolute inset-y-0 right-0 bg-slate-200/55 dark:bg-slate-950/60"
        style={{
          width: `${rightPct}%`,
          backdropFilter: blurPx ? `blur(${blurPx}px)` : undefined,
          maskImage: fadeOuterEdges
            ? "linear-gradient(270deg, transparent, black 18px)"
            : undefined,
        }}
      />

      {/* Selected active window */}
      <div
        onPointerDown={(e) => beginDrag("pan", e)}
        className="absolute inset-y-0 border-x-2 border-y border-[var(--chart-line-primary,#2563eb)] bg-blue-500/[0.06] cursor-grab active:cursor-grabbing"
        style={{
          left: `${leftPct}%`,
          right: `${rightPct}%`,
        }}
      >
        <button
          type="button"
          onPointerDown={(e) => beginDrag("left", e)}
          aria-label="Drag left brush handle"
          className="absolute top-1/2 -left-1.5 h-6 w-3 -translate-y-1/2 rounded-sm border border-[var(--chart-brush-border,#cbd5e1)] bg-white shadow-xs hover:bg-blue-50 dark:bg-slate-800 cursor-ew-resize"
        />
        <button
          type="button"
          onPointerDown={(e) => beginDrag("right", e)}
          aria-label="Drag right brush handle"
          className="absolute top-1/2 -right-1.5 h-6 w-3 -translate-y-1/2 rounded-sm border border-[var(--chart-brush-border,#cbd5e1)] bg-white shadow-xs hover:bg-blue-50 dark:bg-slate-800 cursor-ew-resize"
        />
      </div>
    </div>
  );
}
ChartBrush.isOverlay = true;

export function ChartBrushLayout({
  data = [],
  enabled = true,
  height = 54,
  initialWindowCount,
  brushStrip,
  children,
  className = "",
}) {
  const maxIdx = Math.max(1, data.length - 1);
  const [selection, setSelection] = useState(() => ({
    startIdx: initialWindowCount
      ? Math.max(0, maxIdx - (initialWindowCount - 1))
      : 0,
    endIdx: maxIdx,
  }));

  const clampedSelection = useMemo(
    () => ({
      startIdx: Math.max(0, Math.min(maxIdx - 1, selection.startIdx)),
      endIdx: Math.max(1, Math.min(maxIdx, selection.endIdx)),
    }),
    [selection, maxIdx],
  );

  const layout = {
    xDomain: enabled
      ? [clampedSelection.startIdx, clampedSelection.endIdx]
      : undefined,
    brushSelection: clampedSelection,
    onBrushSelectionChange: setSelection,
    totalCount: data.length,
    resetBrush: () => setSelection({ startIdx: 0, endIdx: maxIdx }),
  };

  return (
    <div className={`space-y-2 ${className}`}>
      {children(layout)}
      {enabled && brushStrip && (
        <div
          style={{ height }}
          className="relative overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/70 px-1 dark:border-white/10 dark:bg-white/[0.02]"
        >
          {brushStrip(layout)}
        </div>
      )}
    </div>
  );
}
