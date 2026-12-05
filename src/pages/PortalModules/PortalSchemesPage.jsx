import { useContext, useMemo, useRef, useState } from "react";
import {
  Plus,
  Search,
  Power,
  HeartPulse,
  ShieldCheck,
  Layers,
  Pencil,
  X,
} from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { usePortalOps } from "../../context/PortalOpsContext";

const SCHEME_TABS = ["All", "Active", "Draft", "Archived"];

export default function PortalSchemesPage({
  roleLabel = "Admin",
  canCreate = true,
  canManage = true,
  readOnly = false,
}) {
  const { user } = useContext(AuthContext);
  const { ops, addScheme, updateScheme, toggleSchemeActive } = usePortalOps();
  const allowCreate = !readOnly && canCreate;
  const allowManage = !readOnly && canManage;

  const [tab, setTab] = useState("All");
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    name: "",
    description: "",
    department: "Ministry of Electronics & IT",
    category: "Pension",
    budgetCr: 2500,
    dpdpTier: "Tier-1 Strict",
  });

  const modalRef = useRef(null);
  const pointerDownOutsideRef = useRef(false);
  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      name: "",
      description: "",
      department: "Ministry of Electronics & IT",
      category: "Pension",
      budgetCr: 2500,
      dpdpTier: "Tier-1 Strict",
    });
    modalRef.current?.showModal();
  };
  const openEditModal = (scheme) => {
    setEditingId(scheme.id);
    setForm({
      name: scheme.name,
      description: scheme.description || "",
      department: scheme.department || "Ministry of Electronics & IT",
      category: scheme.category || "Pension",
      budgetCr: scheme.budgetCr || 2500,
      dpdpTier: scheme.dpdpTier || "Tier-1 Strict",
    });
    modalRef.current?.showModal();
  };
  const closeModal = () => {
    if (modalRef.current) {
      modalRef.current.returnValue = "";
      modalRef.current.close();
    }
  };
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
  };

  const tabCounts = useMemo(() => {
    const map = { All: ops.schemes.length, Active: 0, Draft: 0, Archived: 0 };
    ops.schemes.forEach((s) => {
      const st = s.status || (s.active ? "Active" : "Archived");
      map[st] = (map[st] || 0) + 1;
    });
    return map;
  }, [ops.schemes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ops.schemes.filter((s) => {
      const st = s.status || (s.active ? "Active" : "Archived");
      if (tab !== "All" && st !== tab) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.description && s.description.toLowerCase().includes(q)) ||
        s.department.toLowerCase().includes(q)
      );
    });
  }, [ops.schemes, tab, query]);

  const handleCreate = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (editingId) {
      updateScheme(
        editingId,
        { ...form, budgetCr: Number(form.budgetCr) || 1500 },
        user?.name || roleLabel,
      );
    } else {
      addScheme(
        { ...form, budgetCr: Number(form.budgetCr) || 1500 },
        user?.name || roleLabel,
      );
    }
    setEditingId(null);
    setForm({
      name: "",
      description: "",
      department: "Ministry of Electronics & IT",
      category: "Pension",
      budgetCr: 2500,
      dpdpTier: "Tier-1 Strict",
    });
    closeModal();
  };

  const pageHeading =
    roleLabel === "Officer" ? "Scheme Management" : "Schemes & Services";

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] text-slate-400">
            {roleLabel} &rsaquo;{" "}
            <span className="text-slate-600 dark:text-slate-300">
              {pageHeading}
            </span>
          </p>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight">
            {pageHeading}
          </h1>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
            Create, update, and manage government welfare schemes.
          </p>
        </div>

        {allowCreate && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0b2247] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#133266] dark:bg-blue-600 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Create Scheme
          </button>
        )}
      </div>

      {/* Search + Status Filter Tabs matching screenshot */}
      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
        <search className="relative w-full">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search schemes..."
            aria-label="Search welfare schemes"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-[13.5px] outline-none focus:border-[#0b4d8c] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white"
          />
        </search>

        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Filter schemes by status"
        >
          {SCHEME_TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-bold cursor-pointer ${
                tab === t
                  ? "bg-[#0b2247] text-white dark:bg-blue-600"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300"
              }`}
            >
              {t} ({tabCounts[t] || 0})
            </button>
          ))}
        </div>
      </div>

      {/* Clean Scheme List Cards matching screenshot */}
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
        <div className="hidden grid-cols-12 border-b border-slate-200/80 bg-slate-50/80 px-5 py-3 text-[12px] font-bold text-slate-500 sm:grid dark:border-white/10 dark:bg-white/[0.04]">
          <span className="col-span-6">Name</span>
          <span className="col-span-2">Status</span>
          <span className="col-span-2">Beneficiaries</span>
          <span className="col-span-2 text-right">Action</span>
        </div>

        <div className="divide-y divide-slate-200/70 dark:divide-white/10">
          {filtered.map((s, idx) => {
            const st = s.status || (s.active ? "Active" : "Archived");
            const IconComp =
              idx % 3 === 0 ? Layers : idx % 3 === 1 ? HeartPulse : ShieldCheck;
            return (
              <div
                key={s.id}
                className="grid grid-cols-1 items-center gap-3 px-4 py-4 sm:grid-cols-12 sm:px-5 hover:bg-slate-50/60 dark:hover:bg-white/[0.03]"
              >
                <div className="flex items-start gap-3.5 sm:col-span-6">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0b4d8c] dark:bg-blue-500/15 dark:text-blue-400">
                    <IconComp className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {s.name}
                    </p>
                    <p className="truncate text-[12.5px] text-slate-500 dark:text-slate-400">
                      {s.description || s.department}
                    </p>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                      st === "Active"
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : st === "Draft"
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                          : "bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300"
                    }`}
                  >
                    {st}
                  </span>
                </div>

                <div className="font-mono text-[13.5px] font-bold sm:col-span-2">
                  {s.beneficiaries}
                </div>

                <div className="flex justify-end gap-1.5 sm:col-span-2">
                  {allowManage ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(s)}
                        aria-label={`Edit ${s.name}`}
                        className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          toggleSchemeActive(s.id, user?.name || roleLabel)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Power className="h-3.5 w-3.5" />{" "}
                        {s.active ? "Archive" : "Activate"}
                      </button>
                    </>
                  ) : (
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:bg-white/5 dark:text-slate-400">
                      Read Only
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Create Scheme Modal */}
      <dialog
        ref={modalRef}
        closedby="any"
        aria-labelledby="create-scheme-title"
        onCancel={(e) => {
          e.preventDefault();
          closeModal();
        }}
        onPointerDown={(e) => {
          if (modalRef.current)
            pointerDownOutsideRef.current = isOutside(e, modalRef.current);
        }}
        onPointerUp={(e) => {
          if (
            pointerDownOutsideRef.current &&
            modalRef.current &&
            isOutside(e, modalRef.current)
          ) {
            closeModal();
          }
          pointerDownOutsideRef.current = false;
        }}
        className="m-auto w-[min(520px,calc(100vw-2rem))] rounded-2xl border border-slate-200/90 bg-white p-6 text-slate-900 shadow-2xl dark:border-white/15 dark:bg-[#0d1424] dark:text-white"
      >
        <div className="flex items-start justify-between border-b border-slate-200/80 pb-3 dark:border-white/10">
          <h1 id="create-scheme-title" className="text-[19px] font-bold">
            {editingId ? "Update Welfare Scheme" : "Create Welfare Scheme"}
          </h1>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="sc-name"
              className="mb-1 block text-[12.5px] font-semibold"
            >
              Scheme Name
            </label>
            <input
              id="sc-name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Digital Senior Card"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] outline-none dark:border-white/15 dark:bg-white/5"
            />
          </div>
          <div>
            <label
              htmlFor="sc-desc"
              className="mb-1 block text-[12.5px] font-semibold"
            >
              Description
            </label>
            <input
              id="sc-desc"
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              placeholder="Unified ID and welfare eligibility coverage..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] outline-none dark:border-white/15 dark:bg-white/5"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="sc-dept"
                className="mb-1 block text-[12.5px] font-semibold"
              >
                Department
              </label>
              <input
                id="sc-dept"
                value={form.department}
                onChange={(e) =>
                  setForm((f) => ({ ...f, department: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
              />
            </div>
            <div>
              <label
                htmlFor="sc-bud"
                className="mb-1 block text-[12.5px] font-semibold"
              >
                Budget (₹ Cr)
              </label>
              <input
                id="sc-bud"
                type="number"
                value={form.budgetCr}
                onChange={(e) =>
                  setForm((f) => ({ ...f, budgetCr: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-xl border border-slate-200 px-4 py-2 text-[13px] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#0b2247] px-5 py-2 text-[13px] font-semibold text-white cursor-pointer"
            >
              {editingId ? "Save Changes" : "Create Scheme"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
