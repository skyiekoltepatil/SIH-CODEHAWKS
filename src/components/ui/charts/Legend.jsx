import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

const LegendContext = createContext(null);
const LegendItemContext = createContext(null);

export function useLegend() {
  const ctx = useContext(LegendContext);
  if (!ctx) throw new Error("useLegend must be used inside Legend");
  return ctx;
}

export function useLegendItem() {
  const ctx = useContext(LegendItemContext);
  if (!ctx)
    throw new Error("useLegendItem must be used inside LegendItemComponent");
  return ctx;
}

export function Legend({
  items = [],
  hoveredIndex: controlledHover,
  onHoverChange,
  title,
  titleClassName = "text-[13.5px] font-bold text-slate-900 dark:text-white mb-2.5",
  className = "",
  children,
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

  const totalSum = useMemo(
    () => items.reduce((acc, it) => acc + (Number(it.value) || 0), 0),
    [items],
  );

  return (
    <LegendContext.Provider
      value={{ items, totalSum, hoveredIndex, setHoveredIndex }}
    >
      <div className={`space-y-2 ${className}`}>
        {title && <p className={titleClassName}>{title}</p>}
        <div className="space-y-2">
          {items.map((item, index) => {
            const denom = item.maxValue || totalSum || 100;
            const percentage = Math.max(
              0,
              Math.min(100, ((Number(item.value) || 0) / denom) * 100),
            );
            const isHovered = hoveredIndex === index;
            const isFaded = hoveredIndex !== null && hoveredIndex !== index;

            return (
              <LegendItemContext.Provider
                key={item.label}
                value={{ item, index, isHovered, isFaded, percentage }}
              >
                {children}
              </LegendItemContext.Provider>
            );
          })}
        </div>
      </div>
    </LegendContext.Provider>
  );
}

export function LegendItemComponent({ className = "", children }) {
  const { setHoveredIndex } = useLegend();
  const { index, isFaded } = useLegendItem();

  return (
    <div
      onMouseEnter={() => setHoveredIndex(index)}
      onMouseLeave={() => setHoveredIndex(null)}
      className={`rounded-xl px-2 py-1.5 transition-all cursor-pointer ${
        isFaded
          ? "opacity-45"
          : "opacity-100 hover:bg-slate-50 dark:hover:bg-white/[0.04]"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function LegendMarker({ className = "h-2.5 w-2.5" }) {
  const { item } = useLegendItem();
  return (
    <span
      className={`inline-block shrink-0 rounded-full ${className}`}
      style={{ backgroundColor: item.color || "var(--chart-1, #2563eb)" }}
      aria-hidden="true"
    />
  );
}

export function LegendLabel({
  className = "text-[13px] font-medium text-slate-700 dark:text-slate-200",
}) {
  const { item } = useLegendItem();
  return <span className={`truncate ${className}`}>{item.label}</span>;
}

export function LegendValue({
  className = "text-[13px] font-mono font-bold tabular-nums text-slate-900 dark:text-white",
  showPercentage = false,
  percentageClassName = "text-[11.5px] font-mono font-semibold text-slate-500 dark:text-slate-400",
  formatValue = (v) => Number(v).toLocaleString("en-IN"),
  formatPercentage = (p) => `${p.toFixed(0)}%`,
}) {
  const { item, percentage } = useLegendItem();
  return (
    <span className="inline-flex items-baseline gap-1.5 shrink-0">
      <span className={className}>{formatValue(item.value)}</span>
      {showPercentage && (
        <span className={percentageClassName}>
          ({formatPercentage(percentage)})
        </span>
      )}
    </span>
  );
}

export function LegendProgress({
  height = "h-1.5",
  trackClassName = "",
  indicatorClassName = "",
}) {
  const { item, percentage } = useLegendItem();
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(percentage)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${item.label} progress`}
      className={`w-full overflow-hidden rounded-full bg-[var(--legend-track,#e2e8f0)] ${height} ${trackClassName}`}
    >
      <div
        className={`h-full rounded-full transition-all duration-500 ease-out ${indicatorClassName}`}
        style={{
          width: `${percentage}%`,
          backgroundColor: item.color || "var(--chart-1, #2563eb)",
        }}
      />
    </div>
  );
}
