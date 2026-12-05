import { useContext, useState } from "react";
import { MessageSquareWarning, CheckCircle2, Clock, Send } from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { usePortalOps } from "../../context/PortalOpsContext";

export default function OfficerGrievances() {
  const { user } = useContext(AuthContext);
  const { ops, resolveGrievance } = usePortalOps();
  const [notes, setNotes] = useState({});

  const submitUpdate = (e, grv, nextStatus) => {
    e.preventDefault();
    const note = notes[grv.id] !== undefined ? notes[grv.id] : grv.officerNote;
    resolveGrievance(
      grv.id,
      nextStatus,
      note,
      user?.name || "Officer Grievance Cell",
    );
  };

  return (
    <div className="w-full space-y-6">
      <div>
        <p className="text-[11.5px] font-bold uppercase tracking-[0.2em] text-slate-400">
          Citizen Redressal
        </p>
        <h1 className="mt-1 font-display text-[30px] font-bold tracking-tight">
          Escalations &amp; Grievances
        </h1>
        <p className="mt-1 text-[13.5px] text-slate-500 dark:text-slate-400">
          Respond to escalated citizen data mismatches, bank NPCI mapper alerts,
          and close tickets within SLA.
        </p>
      </div>

      <div className="space-y-4">
        {(ops.grievances || []).length === 0 ? (
          <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center shadow-2xs dark:border-white/10 dark:bg-[#0b1120]">
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-500" />
            <h2 className="mt-3 text-[16px] font-bold text-slate-900 dark:text-white">
              No Open Citizen Grievances
            </h2>
            <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
              All escalated citizen grievances and NPCI/Aadhaar redressal
              tickets will appear here when submitted.
            </p>
          </div>
        ) : (
          ops.grievances.map((g) => (
            <form
              key={g.id}
              onSubmit={(e) => submitUpdate(e, g, "Resolved")}
              className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b1120]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[12.5px] font-bold text-[#0f2447] dark:text-blue-300">
                      {g.id}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        g.priority === "Urgent"
                          ? "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300"
                          : g.priority === "Medium"
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                            : "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300"
                      }`}
                    >
                      {g.priority}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                      {g.category}
                    </span>
                  </div>
                  <h2 className="text-[17px] font-bold">{g.subject}</h2>
                  <p className="text-[13px] text-slate-500 dark:text-slate-400">
                    Filed by{" "}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {g.citizenName}
                    </strong>{" "}
                    · {g.openedAt}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-[12px] font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                    <Clock className="h-3.5 w-3.5" /> {g.sla}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[12px] font-bold ${
                      g.status === "Resolved"
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300"
                    }`}
                  >
                    {g.status === "Resolved" ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <MessageSquareWarning className="h-3.5 w-3.5" />
                    )}
                    {g.status}
                  </span>
                </div>
              </div>

              <div className="mt-4">
                <label
                  htmlFor={`note-${g.id}`}
                  className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300"
                >
                  Official Officer Resolution Response
                </label>
                <textarea
                  id={`note-${g.id}`}
                  rows={2}
                  value={
                    notes[g.id] !== undefined ? notes[g.id] : g.officerNote
                  }
                  onChange={(e) =>
                    setNotes((prev) => ({ ...prev, [g.id]: e.target.value }))
                  }
                  placeholder="Write citizen-facing resolution note or inter-department forwarding instructions..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-[13.5px] outline-none focus:border-[#0b1528] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white"
                />
              </div>

              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={(e) => submitUpdate(e, g, "In Progress")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" /> Save Progress Note
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark Resolved
                </button>
              </div>
            </form>
          ))
        )}
      </div>
    </div>
  );
}
