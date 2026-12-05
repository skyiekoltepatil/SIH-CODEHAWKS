import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import Icon from "./icons.jsx";
import { useAuth } from "../context/BCAuthContext.jsx";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: "home" },
  { to: "/dashboard/profile", label: "My Profile", icon: "user" },
  { to: "/dashboard/applications", label: "My Applications", icon: "doc" },
  { to: "/dashboard/data-transfer", label: "Data Transfer", icon: "swap" },
  { to: "/dashboard/schemes", label: "Schemes & Services", icon: "grid" },
  { to: "/dashboard/benefits", label: "My Benefits", icon: "brief" },
  {
    to: "/dashboard/notifications",
    label: "Notifications",
    icon: "bell",
    badge: true,
  },
  { to: "/dashboard/audit-log", label: "Audit Logs", icon: "shield" },
  { to: "/dashboard/faqs", label: "Help & Support", icon: "help" },
  { to: "/dashboard/ai-assistant", label: "AI Assistant", icon: "sparkles" },
];

function NavItems({ onNavigate }) {
  const { user, backend } = useAuth();
  const [unread, setUnread] = useState(0);
  const location = useLocation();

  useEffect(() => {
    if (!user) return;
    const unsub = backend.subscribeEvents(user.uid, (rows) =>
      setUnread(rows.filter((r) => !r.read).length),
    );
    return unsub;
  }, [user, backend]);

  return (
    <nav
      className="flex flex-1 flex-col gap-1 px-3 py-4 min-h-0"
      aria-label="Primary"
    >
      {nav.map((item) => {
        const isAiAssistant = item.to === "/dashboard/ai-assistant";
        const isDashboardRoot = item.to === "/dashboard";
        const isAiActive =
          isAiAssistant && location.pathname === "/dashboard/ai-assistant";
        const isDashboardActive =
          isDashboardRoot &&
          (location.pathname === "/dashboard" ||
            location.pathname === "/dashboard/ai-assistant");

        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/dashboard"}
            onClick={onNavigate}
            className={({ isActive }) => {
              if (isAiActive) {
                return "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold bg-[#edf4ff] text-[#2563eb] shadow-xs before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[3.5px] before:rounded-r before:bg-[#2563eb]";
              }
              if (isDashboardActive || (isActive && !isAiAssistant)) {
                return "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold bg-[#0e2142] text-white shadow-xs";
              }
              return "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold text-ink-600 dark:text-ink-400 hover:bg-ink-50 dark:hover:bg-white/10 hover:text-ink-900 dark:text-white transition-colors";
            }}
          >
            {({ isActive }) => {
              const active =
                isAiActive || isDashboardActive || (isActive && !isAiAssistant);
              const iconColor = isAiActive
                ? "text-[#2563eb]"
                : active
                  ? "text-white"
                  : "text-ink-400 dark:text-ink-500 group-hover:text-ink-600 dark:text-ink-400";

              return (
                <>
                  <Icon
                    name={item.icon}
                    className={`h-[18px] w-[18px] shrink-0 ${iconColor}`}
                  />
                  <span className="truncate">{item.label}</span>
                  {item.badge && unread > 0 && (
                    <span className="nums ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-[#10b981] px-1.5 text-[11px] font-bold text-white">
                      {unread}
                    </span>
                  )}
                </>
              );
            }}
          </NavLink>
        );
      })}
    </nav>
  );
}

function HelpCard() {
  const navigate = useNavigate();
  return (
    <div className="mx-3 mb-4 overflow-hidden rounded-2xl bg-[#0c1b33] p-4 text-white shadow-sm">
      <p className="text-[13.5px] font-bold text-white">Need Help?</p>
      <p className="mt-1 text-[12px] leading-relaxed text-blue-200/80">
        Talk to our support team for guidance.
      </p>
      <a
        href="tel:1800110000"
        className="nums mt-2.5 flex items-center gap-2 text-[13px] font-bold text-white hover:text-blue-200"
      >
        <Icon name="phone" className="h-3.5 w-3.5 text-blue-300" /> 1800-11-0000
      </a>
      <p className="mt-0.5 text-[11px] text-blue-200/70">
        Mon–Sat, 8:00 AM - 6:00 PM
      </p>
      <button
        onClick={() => navigate("/dashboard/faqs")}
        className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0e8a55] hover:bg-[#0c784a] text-white py-2 text-[12.5px] font-semibold transition-colors cursor-pointer"
      >
        <Icon name="send" className="h-3.5 w-3.5" />
        <span>Talk to Support</span>
      </button>
    </div>
  );
}

function SidebarInner({ onNavigate }) {
  return (
    <div className="flex h-full flex-col justify-between">
      <NavItems onNavigate={onNavigate} />
      <HelpCard />
    </div>
  );
}

export default function Shell() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="flex flex-col lg:flex-row w-full min-h-screen bg-ink-50 dark:bg-[#000000]">
      {/* Desktop sidebar */}
      <aside className="sticky top-[80px] h-[calc(100dvh-80px)] z-40 hidden w-[248px] shrink-0 flex-col border-r border-ink-100 dark:border-white/10 bg-white dark:bg-[#000000] lg:flex">
        <SidebarInner />
      </aside>

      {/* Main */}
      <main className="flex-1 min-w-0">
        <Outlet />
      </main>
    </div>
  );
}
