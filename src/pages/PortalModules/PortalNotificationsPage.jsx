import { useContext, useRef, useState } from "react";
import { Bell, Plus, X, Megaphone } from "lucide-react";
import CustomSelect from "../../components/CustomSelect";
import { AuthContext } from "../../context/AuthContext";
import { usePortalOps } from "../../context/PortalOpsContext";

const ADMIN_TABS = ["All", "System", "Scheme Update", "Maintenance"];
const OFFICER_TABS = ["All", "Citizens", "Officers", "Admins"];

export default function PortalNotificationsPage({
  roleLabel = "Admin",
  canCreate = true,
}) {
  const { user } = useContext(AuthContext);
  const { ops, addNotificationBroadcast, notify } = usePortalOps();

  const isOfficer = roleLabel === "Officer";
  const tabs = isOfficer ? OFFICER_TABS : ADMIN_TABS;

  const [tab, setTab] = useState("All");
  const [readIds, setReadIds] = useState(() => new Set());
  const [form, setForm] = useState({
    title: "",
    message: "",
    category: "System",
    audience: "Citizens",
  });

  const modalRef = useRef(null);
  const pointerDownOutsideRef = useRef(false);

  const openModal = () => modalRef.current?.showModal();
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

  const visible = ops.notifications.filter((n) => {
    if (tab === "All") return true;
    if (isOfficer) {
      return n.audience === tab || n.audience === "All";
    }
    return n.category === tab;
  });

  const handlePublish = (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) return;
    addNotificationBroadcast(form, user?.name || roleLabel);
    setForm({
      title: "",
      message: "",
      category: "System",
      audience: "Citizens",
    });
    closeModal();
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] text-slate-400">
            {roleLabel} &rsaquo;{" "}
            <span className="text-slate-600 dark:text-slate-300">
              Notifications
            </span>
          </p>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight">
            {isOfficer ? "Notifications & Announcements" : "Notifications"}
          </h1>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400">
            {isOfficer
              ? "Send updates, alerts and service announcements to citizens and officers."
              : "Send announcements and system alerts."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setReadIds(new Set(ops.notifications.map((n) => n.id)));
              notify("All notifications marked as read", "emerald");
            }}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-200 cursor-pointer"
          >
            Mark all as read
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={openModal}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0b2247] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#133266] dark:bg-blue-600 cursor-pointer"
            >
              <Plus className="h-4 w-4" /> New Notification
            </button>
          )}
        </div>
      </div>

      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label="Filter notifications"
      >
        {tabs.map((t) => {
          const count =
            t === "All"
              ? ops.notifications.length
              : ops.notifications.filter((n) =>
                  isOfficer
                    ? n.audience === t || n.audience === "All"
                    : n.category === t,
                ).length;
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-xl px-4 py-1.5 text-[12.5px] font-semibold cursor-pointer ${
                tab === t
                  ? "bg-[#0b2247] text-white dark:bg-blue-600"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-300"
              }`}
            >
              {t} ({count})
            </button>
          );
        })}
      </div>

      <div className="space-y-3">
        {visible.map((n) => {
          const isUnread = !readIds.has(n.id);
          return (
            <article
              key={n.id}
              onClick={() => setReadIds((prev) => new Set([...prev, n.id]))}
              className={`flex items-start justify-between gap-4 rounded-2xl border p-5 shadow-2xs transition-colors cursor-pointer ${
                isUnread
                  ? "border-blue-200/80 bg-blue-50/25 dark:border-blue-500/25 dark:bg-blue-500/[0.04]"
                  : "border-slate-200/90 bg-white dark:border-white/10 dark:bg-[#0b101d]"
              }`}
            >
              <div className="flex items-start gap-3.5">
                <span
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    n.category === "Scheme Update"
                      ? "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"
                      : n.category === "Maintenance"
                        ? "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300"
                        : "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
                  }`}
                >
                  {n.category === "Scheme Update" ? (
                    <Megaphone className="h-5 w-5" />
                  ) : (
                    <Bell className="h-5 w-5" />
                  )}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15.5px] font-bold">{n.title}</h2>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                      {n.audience}
                    </span>
                  </div>
                  <p className="mt-1 text-[13.5px] text-slate-600 dark:text-slate-300">
                    {n.message}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="font-mono text-[11.5px] text-slate-400">
                  {n.timestamp}
                </span>
                {isUnread && (
                  <span
                    className="h-2 w-2 rounded-full bg-blue-600"
                    aria-label="Unread"
                  />
                )}
              </div>
            </article>
          );
        })}
      </div>

      <dialog
        ref={modalRef}
        closedby="any"
        aria-labelledby="new-notif-title"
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
        className="m-auto w-[min(500px,calc(100vw-2rem))] rounded-2xl border border-slate-200/90 bg-white p-6 text-slate-900 shadow-2xl dark:border-white/15 dark:bg-[#0d1424] dark:text-white"
      >
        <div className="flex items-start justify-between border-b border-slate-200/80 pb-3 dark:border-white/10">
          <h1 id="new-notif-title" className="text-[19px] font-bold">
            New Broadcast Announcement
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

        <form onSubmit={handlePublish} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="ntf-title"
              className="mb-1 block text-[12.5px] font-semibold"
            >
              Announcement Title
            </label>
            <input
              id="ntf-title"
              required
              value={form.title}
              onChange={(e) =>
                setForm((f) => ({ ...f, title: e.target.value }))
              }
              placeholder="e.g. Q1 Pension DBT Disbursement Schedule"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13.5px] outline-none dark:border-white/15 dark:bg-white/5"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ntf-cat"
                className="mb-1 block text-[12.5px] font-semibold"
              >
                Category
              </label>
              <CustomSelect
                id="ntf-cat"
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
              >
                <option value="System">System</option>
                <option value="Scheme Update">Scheme Update</option>
                <option value="Maintenance">Maintenance</option>
              </CustomSelect>
            </div>
            <div>
              <label
                htmlFor="ntf-aud"
                className="mb-1 block text-[12.5px] font-semibold"
              >
                Audience
              </label>
              <CustomSelect
                id="ntf-aud"
                value={form.audience}
                onChange={(e) =>
                  setForm((f) => ({ ...f, audience: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] outline-none dark:border-white/15 dark:bg-white/5"
              >
                <option value="Citizens">Citizens</option>
                <option value="Officers">Officers</option>
                <option value="All">All Users</option>
              </CustomSelect>
            </div>
          </div>
          <div>
            <label
              htmlFor="ntf-msg"
              className="mb-1 block text-[12.5px] font-semibold"
            >
              Message
            </label>
            <textarea
              id="ntf-msg"
              required
              rows={3}
              value={form.message}
              onChange={(e) =>
                setForm((f) => ({ ...f, message: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-[13.5px] outline-none dark:border-white/15 dark:bg-white/5"
            />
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
              Publish Alert
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
