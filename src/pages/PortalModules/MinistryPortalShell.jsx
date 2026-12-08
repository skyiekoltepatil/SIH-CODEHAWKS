import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useNavigate, Link } from "react-router-dom";
import {
  Bell,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Search,
  ArrowRight,
  Command,
} from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { usePortalOps } from "../../context/PortalOpsContext";
import TopBar from "../../components/TopBar";
import praamanIcon from "../../assets/Praamanprotallogo.svg";
import logoTextLight from "../../assets/logo-text-light.png";
import logoTextDark from "../../assets/logo-text-dark.png";
import { UserAvatar } from "../../utils/userAvatar.jsx";

function PortalSidebar({ navItems, bottomCard, onNav }) {
  return (
    <div className="flex h-full flex-col justify-between px-3 py-4">
      <nav
        className="space-y-1 overflow-y-auto"
        aria-label="Portal sidebar navigation"
      >
        {navItems.map((item) => {
          const NavIcon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNav}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-semibold transition-all ${
                  isActive
                    ? "bg-[#0b2247] text-white shadow-xs dark:bg-blue-600"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <NavIcon
                    className={`h-4.5 w-4.5 shrink-0 ${
                      isActive
                        ? "text-white"
                        : "text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white"
                    }`}
                    strokeWidth={1.85}
                  />
                  <span className="truncate">{item.label}</span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span
                      className={`ml-auto whitespace-nowrap shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Operational Status Card (optional per portal design) */}
      {bottomCard && (
        <div className="mt-4 rounded-2xl border border-emerald-200/80 bg-[#0b2247] p-4 text-white shadow-sm dark:border-white/15 dark:bg-[#0f172a]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
              <ShieldCheck className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold text-white">
                {bottomCard.title}
              </p>
              <p className="truncate text-[11.5px] text-emerald-300">
                {bottomCard.subtitle}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function NavbarSlideSearch({
  items = [],
  placeholder = "Search modules, applications...",
}) {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const openSearch = () => {
    setOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const closeSearch = () => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) {
          closeSearch();
        } else {
          openSearch();
        }
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        closeSearch();
      }
    };
    const onOutside = (e) => {
      if (
        open &&
        containerRef.current &&
        !containerRef.current.contains(e.target)
      ) {
        closeSearch();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onOutside);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.hint && item.hint.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q)),
    );
  }, [items, query]);

  const handleSelect = (item) => {
    closeSearch();
    if (typeof item.onSelect === "function") {
      item.onSelect();
    } else if (item.to) {
      navigate(item.to);
    }
  };

  const handleInputKeyDown = (e) => {
    if (filtered.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((idx) => (idx + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((idx) => (idx - 1 + filtered.length) % filtered.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filtered[Math.min(activeIndex, filtered.length - 1)];
      if (target) handleSelect(target);
    }
  };

  return (
    <div ref={containerRef} className="relative flex items-center justify-end">
      <div
        className={`flex h-9 items-center overflow-hidden rounded-xl border transition-all duration-300 ease-out ${
          open
            ? "w-[min(210px,46vw)] border-blue-400 bg-white pr-1 shadow-xs ring-2 ring-blue-500/15 dark:border-blue-500/50 dark:bg-[#0f172a] sm:w-[270px] md:w-[310px]"
            : "w-9 border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-white/15 dark:bg-white/5 dark:hover:bg-white/10"
        }`}
      >
        <button
          type="button"
          onClick={() => (open ? inputRef.current?.focus() : openSearch())}
          aria-label="Search portal navigation"
          title="Quick Search (⌘K)"
          className="flex h-9 w-9 shrink-0 items-center justify-center text-slate-600 transition-colors hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400 cursor-pointer"
        >
          <Search className="h-4 w-4" />
        </button>

        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={handleInputKeyDown}
          placeholder={placeholder}
          aria-label="Navbar quick search"
          tabIndex={open ? 0 : -1}
          autoCapitalize="none"
          spellCheck={false}
          className={`min-w-0 bg-transparent text-[13px] text-slate-900 outline-none transition-all duration-300 placeholder:text-slate-400 dark:text-white ${
            open
              ? "w-full pr-1 opacity-100"
              : "pointer-events-none w-0 opacity-0"
          }`}
        />

        {open && (
          <button
            type="button"
            onClick={closeSearch}
            aria-label="Close search bar"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && query.trim().length > 0 && (
        <div className="absolute top-[calc(100%+8px)] right-0 z-50 w-72 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl dark:border-white/15 dark:bg-[#0d1322] sm:w-88">
          <div className="max-h-72 overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <div className="px-3 py-5 text-center text-[12.5px] text-slate-500 dark:text-slate-400">
                No matching modules or actions for &ldquo;{query}&rdquo;.
              </div>
            ) : (
              <div className="space-y-0.5">
                {filtered.map((item, idx) => {
                  const ItemIcon = item.icon || Command;
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(item)}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? "bg-blue-50/90 dark:bg-blue-500/15"
                          : "hover:bg-slate-50 dark:hover:bg-white/5"
                      }`}
                    >
                      <span className="flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
                        <ItemIcon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">
                          {item.label}
                        </p>
                        {item.hint && (
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {item.hint}
                          </p>
                        )}
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function MinistryPortalShell({
  roleLabel,
  userDisplayName,
  userSubTitle,
  homePath,
  navItems,
  paletteItems,
  bottomCard = { title: "System Health", subtitle: "All services operational" },
}) {
  const { user, logout } = useContext(AuthContext);
  const { ops } = usePortalOps();
  const navigate = useNavigate();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const handleSignOut = async () => {
    await logout();
    navigate("/login");
  };

  const displayName = userDisplayName || user?.name || roleLabel;

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-900 dark:bg-[#060911] dark:text-slate-100">
      {/* Row 1: Citizen Website Ministry & Accessibility TopBar */}
      <TopBar />

      {/* Row 2: Crisp White PRAAMAN Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white dark:border-white/10 dark:bg-[#0b101d]">
        <div className="flex h-16 w-full items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10 lg:hidden cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link to={homePath} className="flex items-center gap-2 shrink-0">
              <img
                src={praamanIcon}
                alt="Praaman Portal"
                className="h-8 w-8 sm:h-9 sm:w-9 object-contain"
              />
              <div className="hidden min-[380px]:flex items-center">
                <img
                  src={logoTextLight}
                  alt="PRAAMAN PORTAL"
                  className="h-[20px] sm:h-[26px] w-auto object-contain dark:hidden"
                />
                <img
                  src={logoTextDark}
                  alt="PRAAMAN PORTAL"
                  className="hidden h-[20px] sm:h-[26px] w-auto object-contain dark:block"
                />
              </div>
            </Link>
          </div>

          {/* Right User Pill, Inline Slide Search, Bell & Sign Out */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <NavbarSlideSearch
              items={paletteItems}
              placeholder={`Search ${roleLabel} modules, records...`}
            />

            <Link
              to={`${homePath}/notifications`}
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-white/15 dark:bg-white/5 dark:text-slate-300"
            >
              <Bell className="h-4 w-4" />
              {ops.notifications.length > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500" />
              )}
            </Link>

            <Link
              to={`${homePath}/profile`}
              title="Open My Profile"
              className="hidden items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1 transition-colors hover:border-blue-300 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:hover:bg-white/10 sm:flex"
            >
              <UserAvatar
                src={user?.photoURL}
                name={displayName}
                email={user?.email}
                alt={displayName}
                className="h-7.5 w-7.5 text-[11px]"
              />
              <div className="leading-tight">
                <p className="text-[12.5px] font-bold text-slate-900 dark:text-white">
                  {roleLabel} - {displayName}
                </p>
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                  {userSubTitle}
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b2247] px-3 py-2 text-[12px] font-semibold text-white hover:bg-[#133266] dark:bg-blue-600 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Full-Width Left Sidebar + Workspace Pane (Zero Side Empty Space) */}
      <div className="flex w-full">
        <aside className="sticky top-[64px] hidden h-[calc(100dvh-64px)] w-[248px] shrink-0 border-r border-slate-200/80 bg-white dark:border-white/10 dark:bg-[#0b101d] lg:block">
          <PortalSidebar
            navItems={navItems}
            bottomCard={bottomCard}
            onNav={() => {}}
          />
        </aside>

        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="fixed inset-y-0 left-0 flex h-full w-[min(280px,82dvw)] overscroll-contain flex-col bg-white shadow-2xl dark:bg-[#0b101d]">
              <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-white/10">
                <span className="text-[13.5px] font-extrabold text-slate-900 dark:text-white">
                  {roleLabel.toUpperCase()} MENU
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation"
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                <PortalSidebar
                  navItems={navItems}
                  bottomCard={bottomCard}
                  onNav={() => setMobileNavOpen(false)}
                />
              </div>
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
