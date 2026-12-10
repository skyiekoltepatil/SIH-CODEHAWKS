import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { Sparkles, X } from "lucide-react";

const CitizenProfile = lazy(
  () => import("../pages/Dashboard/CitizenProfile.jsx"),
);

/**
 * Reusable modal displaying the 10-Step Citizen Profile inline inside AI assistants.
 */
export default function CitizenProfileModal({ open, onClose, onOpenFullPage }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/55 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Live 10-Step Citizen Profile"
    >
      <div className="relative flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-[#0b101d]">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#1d4ed8]" />
            <span className="text-[14px] font-bold text-slate-900 dark:text-white">
              Live 10-Step Citizen Profile
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/dashboard/citizen-profile"
              onClick={() => {
                onClose?.();
                onOpenFullPage?.();
              }}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11.5px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
            >
              Open Full Page
            </Link>
            <button
              type="button"
              onClick={() => onClose?.()}
              aria-label="Close 10-Step Profile"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-3 sm:p-5">
          <Suspense
            fallback={
              <div className="py-12 text-center text-sm text-slate-500">
                Loading 10-Step Citizen Profile...
              </div>
            }
          >
            <CitizenProfile
              isInline={true}
              onClose={onClose}
              onSaveComplete={onClose}
            />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
