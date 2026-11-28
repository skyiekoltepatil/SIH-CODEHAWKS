import { useContext, useMemo, useRef, useState } from 'react';
import { Search, UserPlus, CheckCircle2, Clock, X, SlidersHorizontal } from 'lucide-react';
import CustomSelect from '../../components/CustomSelect';
import { AuthContext } from '../../context/AuthContext';
import { usePortalOps } from '../../context/PortalOpsContext';

export default function PortalCitizensPage({ roleLabel = 'Admin', canAdd = true }) {
  const { user } = useContext(AuthContext);
  const { ops, addCitizenRecord, toggleCitizenStatus } = usePortalOps();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [form, setForm] = useState({ name: '', aadhaarMask: 'XXXX 5512', mobile: '+91 98xxxx1122', age: 68, district: 'Pune, MH' });

  const modalRef = useRef(null);
  const pointerDownOutsideRef = useRef(false);

  const openModal = () => modalRef.current?.showModal();
  const closeModal = () => {
    if (modalRef.current) {
      modalRef.current.returnValue = '';
      modalRef.current.close();
    }
  };
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  const isAdmin = roleLabel === 'Admin';
  const pageTitle = isAdmin ? 'Citizens' : 'Citizen Management';
  const pageSubtitle = isAdmin
    ? 'View and manage registered senior citizens.'
    : 'View, search, and verify registered senior citizens and beneficiaries.';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = ops.citizens.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.aadhaarMask.toLowerCase().includes(q) ||
        c.mobile.toLowerCase().includes(q) ||
        c.district.toLowerCase().includes(q)
      );
    });
    if (isAdmin) {
      const priorityIds = ['CIT-4005', 'CIT-4006', 'CIT-4007', 'CIT-4008'];
      return [...list].sort((a, b) => {
        const ia = priorityIds.indexOf(a.id);
        const ib = priorityIds.indexOf(b.id);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return 0;
      });
    }
    return list;
  }, [ops.citizens, query, statusFilter, isAdmin]);

  const handleAdd = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    addCitizenRecord({ ...form, age: Number(form.age) || 65 }, user?.name || roleLabel);
    setForm({ name: '', aadhaarMask: 'XXXX 5512', mobile: '+91 98xxxx1122', age: 68, district: 'Pune, MH' });
    closeModal();
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] text-slate-400">
            {roleLabel} &rsaquo; <span className="text-slate-600 dark:text-slate-300">{pageTitle}</span>
          </p>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight">{pageTitle}</h1>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400">{pageSubtitle}</p>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={openModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0b2247] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#133266] dark:bg-blue-600 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" /> + Add Citizen
          </button>
        )}
      </div>

      {/* Search Bar & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center dark:border-white/10 dark:bg-[#0b101d]">
        <search className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Aadhaar, Name, Mobile or Application ID..."
            aria-label="Search registered citizens"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-[13.5px] outline-none focus:border-[#0b4d8c] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white"
          />
        </search>

        <div className="inline-flex items-center gap-2 shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-white/15 dark:bg-white/5">
          <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
          <CustomSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter citizens by verification status"
            className="bg-transparent text-[13px] font-semibold text-slate-700 outline-none dark:text-slate-200 cursor-pointer"
          >
            <option value="All">Filters: All</option>
            <option value="Verified">Verified</option>
            <option value="Pending">Pending</option>
          </CustomSelect>
        </div>
      </div>

      {/* Citizens Table */}
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="citizens-table-caption"
        className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/10 dark:bg-[#0b101d]"
      >
        <table className="w-full min-w-[760px] border-collapse text-left text-[13.5px]">
          <caption id="citizens-table-caption" className="sr-only">
            Registered citizens registry
          </caption>
          <thead className="border-b border-slate-200/80 bg-slate-50/80 text-[12px] font-bold text-slate-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400">
            <tr>
              <th scope="col" className="px-5 py-3.5">Citizen</th>
              <th scope="col" className="px-4 py-3.5">Aadhaar (Masked)</th>
              <th scope="col" className="px-4 py-3.5">Age / District</th>
              <th scope="col" className="px-4 py-3.5">Mobile</th>
              <th scope="col" className="px-4 py-3.5">Status</th>
              <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
            {filtered.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]">
                <th scope="row" className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[12px] font-bold text-[#0b4d8c] dark:bg-blue-500/20 dark:text-blue-300">
                      {c.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
                    </span>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                      <p className="font-mono text-[11px] text-slate-400">{c.lifeCert}</p>
                    </div>
                  </div>
                </th>
                <td className="px-4 py-4 font-mono text-[13px] font-medium text-slate-700 dark:text-slate-300">
                  {c.aadhaarMask}
                </td>
                <td className="px-4 py-4 text-slate-600 dark:text-slate-300">
                  {c.age} yrs · {c.district}
                </td>
                <td className="px-4 py-4 font-mono text-[12.5px] text-slate-600 dark:text-slate-300">{c.mobile}</td>
                <td className="px-4 py-4">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                      c.status === 'Verified'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                    }`}
                  >
                    {c.status === 'Verified' ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                    {c.status}
                  </span>
                </td>
                <td className="px-5 py-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleCitizenStatus(c.id, user?.name || roleLabel)}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer"
                  >
                    {c.status === 'Verified' ? 'Set Pending' : 'Verify e-KYC'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Citizen Dialog */}
      <dialog
        ref={modalRef}
        closedby="any"
        aria-labelledby="add-cit-title"
        onCancel={(e) => {
          e.preventDefault();
          closeModal();
        }}
        onPointerDown={(e) => {
          if (modalRef.current) pointerDownOutsideRef.current = isOutside(e, modalRef.current);
        }}
        onPointerUp={(e) => {
          if (pointerDownOutsideRef.current && modalRef.current && isOutside(e, modalRef.current)) {
            closeModal();
          }
          pointerDownOutsideRef.current = false;
        }}
        className="m-auto w-[min(500px,calc(100vw-2rem))] rounded-2xl border border-slate-200/90 bg-white p-6 text-slate-900 shadow-2xl dark:border-white/15 dark:bg-[#0d1424] dark:text-white"
      >
        <div className="flex items-start justify-between border-b border-slate-200/80 pb-3 dark:border-white/10">
          <h1 id="add-cit-title" className="text-[19px] font-bold">
            Register Citizen Identity
          </h1>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="cit-name" className="mb-1 block text-[12.5px] font-semibold">Full Name</label>
            <input
              id="cit-name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Sunita Deshpande"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] outline-none dark:border-white/15 dark:bg-white/5"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cit-aadhaar" className="mb-1 block text-[12.5px] font-semibold">Masked Aadhaar</label>
              <input
                id="cit-aadhaar"
                required
                value={form.aadhaarMask}
                onChange={(e) => setForm((f) => ({ ...f, aadhaarMask: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
              />
            </div>
            <div>
              <label htmlFor="cit-age" className="mb-1 block text-[12.5px] font-semibold">Age</label>
              <input
                id="cit-age"
                type="number"
                min={18}
                max={110}
                value={form.age}
                onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cit-mob" className="mb-1 block text-[12.5px] font-semibold">Mobile</label>
              <input
                id="cit-mob"
                value={form.mobile}
                onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
              />
            </div>
            <div>
              <label htmlFor="cit-dist" className="mb-1 block text-[12.5px] font-semibold">District</label>
              <input
                id="cit-dist"
                value={form.district}
                onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={closeModal} className="rounded-xl border border-slate-200 px-4 py-2 text-[13px] font-semibold cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#0b2247] px-5 py-2 text-[13px] font-semibold text-white cursor-pointer">
              Register Citizen
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
