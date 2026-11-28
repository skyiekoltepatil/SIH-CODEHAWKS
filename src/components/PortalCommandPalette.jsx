import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Command, X } from 'lucide-react';

export default function PortalCommandPalette({ open, onClose, items = [], placeholder = 'Jump to page, applicant, scheme, or action...' }) {
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const pointerDownOutsideRef = useRef(false);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      queueMicrotask(() => setQuery(''));
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.hint && item.hint.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q))
    );
  }, [items, query]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    onClose?.();
  };

  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  const handleSelect = (item) => {
    handleClose();
    if (typeof item.onSelect === 'function') {
      item.onSelect();
    } else if (item.to) {
      navigate(item.to);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="cmd-palette-title"
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      onClose={handleClose}
      onPointerDown={(e) => {
        if (dialogRef.current) pointerDownOutsideRef.current = isOutside(e, dialogRef.current);
      }}
      onPointerUp={(e) => {
        if (pointerDownOutsideRef.current && dialogRef.current && isOutside(e, dialogRef.current)) {
          handleClose();
        }
        pointerDownOutsideRef.current = false;
      }}
      className="m-auto w-[min(620px,calc(100vw-2rem))] rounded-2xl border border-slate-200/90 bg-white p-0 text-slate-900 shadow-2xl dark:border-white/15 dark:bg-[#0d1322] dark:text-white"
    >
      <div className="flex items-center gap-3 border-b border-slate-200/80 px-4 py-3.5 dark:border-white/10">
        <Search className="h-4.5 w-4.5 shrink-0 text-slate-400" />
        <h1 id="cmd-palette-title" className="sr-only">
          Command Palette
        </h1>
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          aria-label="Search commands and pages"
          autoCapitalize="none"
          spellCheck={false}
          className="w-full bg-transparent text-[14.5px] text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
        />
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close command palette"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="max-h-[360px] overflow-y-auto p-2">
        {filtered.length === 0 ? (
          <div className="py-10 text-center text-[13.5px] text-slate-500 dark:text-slate-400">
            No matching commands or records found for &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <div className="space-y-1">
            {filtered.map((item) => {
              const ItemIcon = item.icon || Command;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item)}
                  className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
                    <ItemIcon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold text-slate-900 dark:text-white">
                      {item.label}
                    </p>
                    {item.hint && (
                      <p className="truncate text-[12px] text-slate-500 dark:text-slate-400">{item.hint}</p>
                    )}
                  </div>
                  {item.category && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
                      {item.category}
                    </span>
                  )}
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50/70 px-4 py-2 text-[11.5px] text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
        <span>Navigate cleanly across PRAAMAN modules</span>
        <span className="font-mono">ESC to close</span>
      </div>
    </dialog>
  );
}
