import React, { useId, useMemo, useState } from 'react';
import { ParentSize } from '@visx/responsive';
import {
  line as d3Line,
  curveLinear,
  curveMonotoneX,
  curveNatural,
  curveStepAfter,
} from 'd3-shape';
import { CartesianChartContext, useCartesianChart } from './CartesianContext';

function resolveTooltipCurve(curve) {
  if (curve === 'linear') return curveLinear;
  if (curve === 'natural') return curveNatural;
  if (curve === 'step') return curveStepAfter;
  return curveMonotoneX;
}

function buildCurveSamples(data, dataKey, curveName, margin, innerW, innerH, domain) {
  if (!data || data.length === 0) return [];
  const spanVal = Math.max(1e-6, domain.max - domain.min);
  const pts = data.map((row, idx) => ({
    x: margin.left + (data.length === 1 ? innerW / 2 : (idx / (data.length - 1)) * innerW),
    y: margin.top + (1 - ((Number(row?.[dataKey]) || 0) - domain.min) / spanVal) * innerH,
  }));

  if (pts.length === 1) return pts;

  const d = d3Line().x((p) => p.x).y((p) => p.y).curve(resolveTooltipCurve(curveName))(pts);
  if (d && typeof document !== 'undefined') {
    try {
      const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      pathEl.setAttribute('d', d);
      if (typeof pathEl.getTotalLength === 'function') {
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
        fill: child.props.fill || 'var(--chart-line-primary, #2563eb)',
        stroke: child.props.stroke || child.props.fill || 'var(--chart-line-primary, #2563eb)',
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
      kind: 'bar',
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
    ]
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
          style={{ overflow: 'visible' }}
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
  xDataKey = 'name',
  margin: partialMargin,
  aspectRatio = '2 / 1',
  barGap = 0.24,
  barWidth,
  orientation = 'vertical',
  stacked = false,
  stackGap = 2,
  className = '',
  children,
}) {
  const defaultMargin =
    orientation === 'horizontal'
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
  fill = 'var(--chart-line-primary, #2563eb)',
  lineCap = 6,
  animate = true,
  animationType = 'grow',
  fadedOpacity = 0.35,
  staggerDelay,
  showValue = false,
  valueLabelFormatter = (v) => Number(v).toLocaleString('en-IN'),
  valueLabelColor = '#ffffff',
  valueLabelPosition = 'center',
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

  const seriesIdx = Math.max(0, series.findIndex((s) => s.dataKey === dataKey));
  const seriesCount = Math.max(1, series.length);
  const count = Math.max(1, data.length);
  const spanVal = Math.max(1e-6, domain.max - domain.min);
  const delayStep = staggerDelay !== undefined ? staggerDelay : Math.min(0.06, 0.5 / count);

  const rx = lineCap === 'round' ? 6 : lineCap === 'butt' ? 0 : Number(lineCap) || 0;

  if (orientation === 'horizontal') {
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
          const barY = stacked ? slotTop : slotTop + seriesIdx * (singleBarH + 4);
          const barLen = (Math.abs(val) / spanVal) * innerW;
          const startX = stacked
            ? zeroX + (baseOffset / spanVal) * innerW + (seriesIdx > 0 ? stackGap : 0)
            : val >= 0
            ? zeroX
            : zeroX - barLen;

          const isDimmed = hoveredIdx !== null && hoveredIdx !== rowIdx;
          const labelX =
            valueLabelPosition === 'top'
              ? startX + Math.max(barLen - 8, 8)
              : startX + barLen / 2;

          return (
            <g
              key={rowIdx}
              onMouseEnter={() => setHoveredIdx(rowIdx)}
              style={{
                cursor: 'pointer',
                opacity: isDimmed ? fadedOpacity : 1,
                transition: 'opacity 0.2s ease',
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
                    animate && animationType === 'grow'
                      ? `barGrowX 0.7s cubic-bezier(0.22, 1, 0.36, 1) ${rowIdx * delayStep}s both`
                      : undefined,
                }}
              />
              {showValue && barLen > 42 && (
                <text
                  x={labelX}
                  y={barY + singleBarH / 2}
                  textAnchor={valueLabelPosition === 'top' ? 'end' : 'middle'}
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
        const slotLeft = margin.left + rowIdx * slotW + (slotW - totalGroupWidth) / 2;
        const barX = stacked ? slotLeft : slotLeft + seriesIdx * (singleBarW + 4);
        const barH = (Math.abs(val) / spanVal) * innerH;
        const baseY = stacked ? zeroY - (baseOffset / spanVal) * innerH - (seriesIdx > 0 ? stackGap : 0) : zeroY;
        const barY = val >= 0 ? baseY - barH : baseY;

        const isDimmed = hoveredIdx !== null && hoveredIdx !== rowIdx;
        const labelY =
          valueLabelPosition === 'top'
            ? barY + 12
            : valueLabelPosition === 'bottom'
            ? barY + barH - 8
            : barY + barH / 2;

        return (
          <g
            key={rowIdx}
            onMouseEnter={() => setHoveredIdx(rowIdx)}
            style={{
              cursor: 'pointer',
              opacity: isDimmed ? fadedOpacity : 1,
              transition: 'opacity 0.2s ease',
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
                  animate && animationType === 'grow'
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

