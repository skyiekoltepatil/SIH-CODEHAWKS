import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

function extractText(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (React.isValidElement(node)) return extractText(node.props?.children);
  return "";
}

function collectOptions(children, out = []) {
  React.Children.forEach(children, (child) => {
    if (!child) return;
    if (Array.isArray(child)) {
      collectOptions(child, out);
      return;
    }
    if (React.isValidElement(child)) {
      if (child.type === React.Fragment) {
        collectOptions(child.props.children, out);
        return;
      }
      if (child.type === "option") {
        const label = extractText(child.props.children).trim();
        const val =
          child.props.value !== undefined ? String(child.props.value) : label;
        out.push({
          value: val,
          label,
          disabled: Boolean(child.props.disabled),
        });
        return;
      }
      if (child.type === "optgroup") {
        collectOptions(child.props.children, out);
      }
    }
  });
  return out;
}

export default function CustomSelect({
  value,
  defaultValue,
  onChange,
  disabled = false,
  className = "",
  style,
  id,
  name,
  children,
  options: optionsProp,
  hideChevron = false,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
}) {
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({
    top: 0,
    left: 12,
    minWidth: 160,
    openUp: false,
    bottom: 0,
  });

  const options = useMemo(() => {
    if (Array.isArray(optionsProp)) {
      return optionsProp.map((o) =>
        typeof o === "object" && o !== null
          ? {
              value: String(o.value),
              label: String(o.label ?? o.value),
              disabled: Boolean(o.disabled),
            }
          : { value: String(o), label: String(o), disabled: false },
      );
    }
    return collectOptions(children);
  }, [optionsProp, children]);

  const [internalValue, setInternalValue] = useState(() =>
    defaultValue !== undefined
      ? String(defaultValue)
      : (options[0]?.value ?? ""),
  );

  const isControlled = value !== undefined;
  const currentValue = isControlled ? String(value) : internalValue;
  const selectedOption =
    options.find((o) => o.value === currentValue) || options[0];

  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const btn = triggerRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const desiredWidth = Math.min(Math.max(rect.width, 168), vw - 24);
      const clampedLeft = Math.max(
        12,
        Math.min(rect.left, vw - desiredWidth - 12),
      );
      const spaceBelow = vh - rect.bottom;
      const openUp = spaceBelow < 220 && rect.top > 220;

      setMenuPos({
        top: rect.bottom + 6,
        bottom: vh - rect.top + 6,
        left: clampedLeft,
        minWidth: desiredWidth,
        openUp,
      });
    };

    updatePosition();

    const onPointerDown = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };

    const onScrollOrResize = (e) => {
      if (e?.type === "scroll" && menuRef.current?.contains(e.target)) return;
      setOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown, { passive: true });
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open]);

  const handleSelect = (opt) => {
    if (opt.disabled) return;
    if (!isControlled) setInternalValue(opt.value);
    setOpen(false);
    onChange?.({ target: { value: opt.value, name } });
  };

  const hasFullWidth = /\bw-full\b/.test(className);
  const cleanedClassName = className.replace(/\bappearance-none\b/g, "").trim();

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        style={style}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`${hasFullWidth ? "flex w-full" : "inline-flex"} items-center justify-between gap-2 text-left transition-colors ${
          disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
        } ${cleanedClassName}`}
      >
        <span className="min-w-0 truncate">
          {selectedOption ? selectedOption.label : ""}
        </span>
        {!hideChevron && (
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 opacity-65 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        )}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <ul
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel || "Options"}
            style={{
              position: "fixed",
              left: `${menuPos.left}px`,
              minWidth: `${menuPos.minWidth}px`,
              maxWidth: "calc(100vw - 24px)",
              ...(menuPos.openUp
                ? { bottom: `${menuPos.bottom}px` }
                : { top: `${menuPos.top}px` }),
              zIndex: 140,
            }}
            className="max-h-[260px] overflow-y-auto rounded-xl border border-slate-200/95 bg-white p-1.5 text-slate-800 shadow-[0_14px_34px_rgba(15,23,42,0.18)] dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-100 dark:shadow-[0_16px_36px_rgba(0,0,0,0.65)]"
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === currentValue;
              return (
                <li
                  key={`${opt.value}-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                >
                  <button
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => handleSelect(opt)}
                    className={`flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] font-medium transition-colors ${
                      opt.disabled
                        ? "cursor-not-allowed opacity-45"
                        : isSelected
                          ? "bg-[#0c5999] text-white font-semibold"
                          : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer"
                    }`}
                  >
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                      {isSelected && (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </>
  );
}
