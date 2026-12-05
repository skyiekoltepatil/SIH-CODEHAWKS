import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  area as d3Area,
  line as d3Line,
  curveLinear,
  curveMonotoneX,
  curveNatural,
  curveStepAfter,
} from "d3-shape";

function getCurveFactory(curve) {
  if (curve === "linear") return curveLinear;
  if (curve === "natural") return curveNatural;
  if (curve === "step") return curveStepAfter;
  return curveMonotoneX;
}

export function useSparklineHover() {
  const [hoverState, setHoverState] = useState({ index: null, datum: null });

  const onHoverChange = useCallback((index, datum) => {
    setHoverState({ index, datum });
  }, []);

  return {
    index: hoverState.index,
    datum: hoverState.datum,
    isHovering: hoverState.index !== null,
    sparklineProps: {
      hoverIndex: hoverState.index,
      onHoverChange,
    },
  };
}

function useContainerWidth(fixedWidth) {
  const ref = useRef(null);
  const [measuredWidth, setMeasuredWidth] = useState(fixedWidth || 160);

  useEffect(() => {
    if (fixedWidth || !ref.current || typeof ResizeObserver === "undefined")
      return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (w && w > 0) setMeasuredWidth(w);
    });
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [fixedWidth]);

  return { ref, width: fixedWidth || measuredWidth };
}

function resolveNumericSeries(data, dataKey, yDomain) {
  const values = data.map((d, i) =>
    typeof dataKey === "function"
      ? Number(dataKey(d, i)) || 0
      : Number(d?.[dataKey]) || 0,
  );
  const rawMin = values.length ? Math.min(...values) : 0;
  const rawMax = values.length ? Math.max(...values) : 1;
  const minVal = yDomain?.[0] !== undefined ? yDomain[0] : rawMin;
  const maxVal =
    yDomain?.[1] !== undefined
      ? yDomain[1]
      : rawMax === minVal
        ? minVal + 1
        : rawMax;
  return { values, minVal, maxVal };
}

function resolvePadding(padding) {
  if (typeof padding === "number") {
    return { top: padding, right: padding, bottom: padding, left: padding };
  }
  return {
    top: padding?.top ?? 4,
    right: padding?.right ?? 4,
    bottom: padding?.bottom ?? 4,
    left: padding?.left ?? 4,
  };
}

function parseSparkFadeEdges(fadeEdges) {
  if (fadeEdges === true) return { left: 14, right: 14 };
  if (typeof fadeEdges === "object" && fadeEdges !== null) {
    return {
      left: Math.max(0, Number(fadeEdges.left) || 0),
      right: Math.max(0, Number(fadeEdges.right) || 0),
    };
  }
  return { left: 0, right: 0 };
}

function SparklineXYBase({
  data = [],
  dataKey = "value",
  width: fixedWidth,
  height = 32,
  color = "var(--chart-line-primary, #2563eb)",
  strokeWidth = 1.6,
  curve = "monotone",
  endDot = false,
  showHighlight = true,
  inactiveOpacity = 0.55,
  padding = 4,
  yDomain,
  crosshair = "dashed",
  dot = true,
  interactive = true,
  hoverIndex: controlledHoverIndex,
  onHoverChange,
  isArea = false,
  fill = "gradient",
  fillOpacity = 0.28,
  fadeEdges = false,
  ariaLabel,
}) {
  const uid = useId().replace(/:/g, "");
  const { ref, width } = useContainerWidth(fixedWidth);
  const [internalHover, setInternalHover] = useState(null);
  const [hoverRatio, setHoverRatio] = useState(null);
  const hoverIdx =
    controlledHoverIndex !== undefined ? controlledHoverIndex : internalHover;

  const pad = resolvePadding(padding);
  const innerW = Math.max(20, width - pad.left - pad.right);
  const innerH = Math.max(10, height - pad.top - pad.bottom);

  const { values, minVal, maxVal } = useMemo(
    () => resolveNumericSeries(data, dataKey, yDomain),
    [data, dataKey, yDomain],
  );

  const points = useMemo(() => {
    if (values.length === 0) return [];
    const span = Math.max(1e-6, maxVal - minVal);
    return values.map((v, i) => ({
      x:
        pad.left +
        (values.length === 1 ? innerW / 2 : (i / (values.length - 1)) * innerW),
      y: pad.top + (1 - (v - minVal) / span) * innerH,
      value: v,
    }));
  }, [values, minVal, maxVal, pad.left, pad.top, innerW, innerH]);

  const { linePath, areaPath } = useMemo(() => {
    if (points.length === 0) return { linePath: "", areaPath: "" };
    const curveFn = getCurveFactory(curve);
    const lGen = d3Line()
      .x((p) => p.x)
      .y((p) => p.y)
      .curve(curveFn);
    const aGen = d3Area()
      .x((p) => p.x)
      .y0(pad.top + innerH)
      .y1((p) => p.y)
      .curve(curveFn);

    return {
      linePath: lGen(points) || "",
      areaPath: isArea ? aGen(points) || "" : "",
    };
  }, [points, curve, pad.top, innerH, isArea]);

  const setHovered = (idx, ratio = null) => {
    if (!interactive) return;
    if (controlledHoverIndex === undefined) setInternalHover(idx);
    setHoverRatio(idx !== null ? ratio : null);
    if (onHoverChange)
      onHoverChange(idx, idx !== null ? (data[idx] ?? null) : null);
  };

  const handleMouseMove = (e) => {
    if (!interactive || points.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const clampedRatio = Math.max(0, Math.min(1, (relX - pad.left) / innerW));
    let nearest = 0;
    let best = Infinity;
    points.forEach((p, idx) => {
      const dist = Math.abs(p.x - relX);
      if (dist < best) {
        best = dist;
        nearest = idx;
      }
    });
    setHovered(nearest, clampedRatio);
  };

  const activePoint = hoverIdx !== null ? points[hoverIdx] : null;
  const lastPoint = points[points.length - 1];
  const gradId = `spk-grad-${uid}`;
  const edgeGradId = `spk-edge-g-${uid}`;
  const edgeMaskId = `spk-edge-m-${uid}`;
  const hiGradId = `spk-hi-${uid}`;

  const edgePct = parseSparkFadeEdges(fadeEdges);
  const hasEdgeFade = edgePct.left > 0 || edgePct.right > 0;

  const hoverX =
    hoverIdx !== null
      ? pad.left +
        (hoverRatio !== null
          ? hoverRatio * innerW
          : points.length <= 1
            ? innerW / 2
            : (hoverIdx / (points.length - 1)) * innerW)
      : null;

  const interpY = useMemo(() => {
    if (hoverX === null || points.length === 0) return null;
    if (points.length === 1) return points[0].y;
    const ratio = Math.max(0, Math.min(1, (hoverX - pad.left) / innerW));
    const exactIdx = ratio * (points.length - 1);
    const lo = Math.floor(exactIdx);
    const hi = Math.min(points.length - 1, lo + 1);
    const t = exactIdx - lo;
    // Smoothstep blend so the hovering dot glides without sharp kinks
    const st = t * t * (3 - 2 * t);
    return points[lo].y + (points[hi].y - points[lo].y) * st;
  }, [hoverX, points, pad.left, innerW]);

  return (
    <div
      ref={ref}
      style={{ width: fixedWidth || "100%", height }}
      className="relative select-none"
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHovered(null, null)}
        role="img"
        aria-label={ariaLabel || "Sparkline trend chart"}
        className={interactive ? "cursor-crosshair" : ""}
      >
        <defs>
          {isArea && fill === "gradient" && (
            <linearGradient
              id={gradId}
              gradientUnits="userSpaceOnUse"
              x1={0}
              y1={pad.top}
              x2={0}
              y2={pad.top + innerH}
            >
              <stop offset="0%" stopColor={color} stopOpacity={fillOpacity} />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          )}

          {hasEdgeFade && (
            <>
              <linearGradient
                id={edgeGradId}
                gradientUnits="userSpaceOnUse"
                x1={pad.left}
                y1={0}
                x2={pad.left + innerW}
                y2={0}
              >
                <stop
                  offset="0%"
                  stopColor="#ffffff"
                  stopOpacity={edgePct.left > 0 ? 0.04 : 1}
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
                  stopOpacity={edgePct.right > 0 ? 0.04 : 1}
                />
              </linearGradient>
              <mask
                id={edgeMaskId}
                maskUnits="userSpaceOnUse"
                x={0}
                y={0}
                width={width}
                height={height}
              >
                <rect
                  x={0}
                  y={0}
                  width={width}
                  height={height}
                  fill={`url(#${edgeGradId})`}
                />
              </mask>
            </>
          )}

          {hoverX !== null && showHighlight && (
            <linearGradient
              id={hiGradId}
              gradientUnits="userSpaceOnUse"
              x1={hoverX - 42}
              y1={0}
              x2={hoverX + 42}
              y2={0}
            >
              <stop offset="0%" stopColor={color} stopOpacity="0" />
              <stop offset="35%" stopColor={color} stopOpacity="0.85" />
              <stop offset="50%" stopColor={color} stopOpacity="1" />
              <stop offset="65%" stopColor={color} stopOpacity="0.85" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          )}
        </defs>

        <g mask={hasEdgeFade ? `url(#${edgeMaskId})` : undefined}>
          {isArea && areaPath && (
            <path
              d={areaPath}
              fill={fill === "gradient" ? `url(#${gradId})` : color}
              fillOpacity={fill === "solid" ? fillOpacity : 1}
              opacity={
                hoverIdx !== null && showHighlight
                  ? Math.max(0.55, inactiveOpacity)
                  : 1
              }
            />
          )}

          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke={color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              opacity={hoverIdx !== null && showHighlight ? inactiveOpacity : 1}
              style={{ transition: "opacity 0.15s ease" }}
            />
          )}
        </g>

        {linePath && hoverX !== null && showHighlight && (
          <path
            d={linePath}
            fill="none"
            stroke={`url(#${hiGradId})`}
            strokeWidth={strokeWidth + 0.8}
            strokeLinecap="round"
          />
        )}

        {hoverX !== null && crosshair && (
          <line
            x1={hoverX}
            x2={hoverX}
            y1={pad.top}
            y2={height - pad.bottom}
            stroke={color}
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeDasharray={crosshair === "dashed" ? "2 2" : undefined}
          />
        )}

        {hoverX !== null && interpY !== null && dot && (
          <circle
            cx={hoverX}
            cy={interpY}
            r="3"
            fill="#ffffff"
            stroke={color}
            strokeWidth="2"
          />
        )}

        {!activePoint && endDot && lastPoint && (
          <circle cx={lastPoint.x} cy={lastPoint.y} r="2.5" fill={color} />
        )}
      </svg>
    </div>
  );
}

export function LineSparkline(props) {
  return <SparklineXYBase {...props} isArea={false} />;
}

export function AreaSparkline({
  fadeEdges = true,
  curve = "natural",
  ...props
}) {
  return (
    <SparklineXYBase
      fadeEdges={fadeEdges}
      curve={curve}
      {...props}
      isArea={true}
    />
  );
}

export function BarSparkline({
  data = [],
  dataKey = "value",
  width: fixedWidth,
  height = 32,
  color = "var(--chart-line-primary, #2563eb)",
  barGap = 2,
  barRadius = 1.5,
  inactiveOpacity = 0.4,
  padding = 2,
  yDomain,
  interactive = true,
  hoverIndex: controlledHoverIndex,
  onHoverChange,
  "aria-label": ariaLabel,
}) {
  const { ref, width } = useContainerWidth(fixedWidth);
  const [internalHover, setInternalHover] = useState(null);
  const hoverIdx =
    controlledHoverIndex !== undefined ? controlledHoverIndex : internalHover;

  const pad = resolvePadding(padding);
  const innerW = Math.max(20, width - pad.left - pad.right);
  const innerH = Math.max(10, height - pad.top - pad.bottom);

  const { values, minVal, maxVal } = useMemo(
    () =>
      resolveNumericSeries(data, dataKey, [yDomain?.[0] ?? 0, yDomain?.[1]]),
    [data, dataKey, yDomain],
  );

  const count = Math.max(1, values.length);
  const barW = Math.max(2, (innerW - barGap * (count - 1)) / count);
  const span = Math.max(1e-6, maxVal - Math.min(0, minVal));

  const setHovered = (idx) => {
    if (!interactive) return;
    if (controlledHoverIndex === undefined) setInternalHover(idx);
    if (onHoverChange)
      onHoverChange(idx, idx !== null ? (data[idx] ?? null) : null);
  };

  return (
    <div
      ref={ref}
      style={{ width: fixedWidth || "100%", height }}
      className="relative select-none"
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        onMouseLeave={() => setHovered(null)}
        role="img"
        aria-label={ariaLabel || "Bar sparkline chart"}
      >
        {values.map((v, i) => {
          const h = Math.max(2, (Math.abs(v) / span) * innerH);
          const x = pad.left + i * (barW + barGap);
          const y = pad.top + innerH - h;
          const faded = hoverIdx !== null && hoverIdx !== i;
          return (
            <rect
              key={i}
              x={x}
              y={y}
              width={barW}
              height={h}
              rx={barRadius}
              fill={color}
              opacity={faded ? inactiveOpacity : 1}
              className={interactive ? "cursor-pointer transition-opacity" : ""}
              onMouseEnter={() => setHovered(i)}
            />
          );
        })}
      </svg>
    </div>
  );
}
