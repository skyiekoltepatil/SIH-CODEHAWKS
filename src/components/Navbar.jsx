import { useContext, useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { db, auth } from "../firebase";
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  writeBatch,
  doc,
} from "firebase/firestore";
import praamanIcon from "../assets/Praamanprotallogo.svg";
import logoTextLight from "../assets/logo-text-light.png";
import logoTextDark from "../assets/logo-text-dark.png";
import defaultUserAvatar from "../assets/user.jpg";

export default function Navbar() {
  const { isLoggedIn, user, role, logout } = useContext(AuthContext);
  const location = useLocation();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [mobileMenuPath, setMobileMenuPath] = useState(null);
  const isMobileMenuOpen = mobileMenuPath === location.pathname;
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const dropdownRef = useRef(null);
  const mobileDrawerRef = useRef(null);

  const getInitials = (name) => {
    if (!name) return "BK";
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.length > 1
      ? (name[0] + name[name.length - 1]).toUpperCase()
      : name.toUpperCase();
  };

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsAuthModalOpen(false);
        setIsNotificationOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const dialog = mobileDrawerRef.current;
    if (!dialog) return;
    if (isMobileMenuOpen && !dialog.open) {
      try {
        dialog.showModal();
      } catch {
        // Fallback if already open
      }
    } else if (!isMobileMenuOpen && dialog.open) {
      dialog.close();
    }
  }, [isMobileMenuOpen]);

  useEffect(() => {
    if (!user || !auth.currentUser) {
      queueMicrotask(() => {
        setNotifications([]);
        setUnreadCount(0);
      });
      return;
    }

    const q = query(
      collection(db, "users", user.uid, "notifications"),
      orderBy("timestamp", "desc"),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const notifs = [];
        let unread = 0;
        const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
        const batch = writeBatch(db);
        let batchHasOps = false;

        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          const timestampMs = data.timestamp?.seconds
            ? data.timestamp.seconds * 1000
            : Date.now();

          if (timestampMs < thirtyDaysAgo) {
            batch.delete(docSnap.ref);
            batchHasOps = true;
          } else {
            notifs.push({ id: docSnap.id, ...data });
            if (!data.read) unread++;
          }
        });

        if (batchHasOps) {
          batch.commit().catch(console.error);
        }

        setNotifications(notifs);
        setUnreadCount(unread);
      },
      () => {
        setNotifications([]);
        setUnreadCount(0);
      },
    );

    return () => unsubscribe();
  }, [user]);

  const handleMarkAllRead = async () => {
    if (!user || unreadCount === 0 || !auth.currentUser) return;

    try {
      const batch = writeBatch(db);
      notifications.forEach((notif) => {
        if (!notif.read) {
          const ref = doc(db, "users", user.uid, "notifications", notif.id);
          batch.update(ref, { read: true });
        }
      });
      await batch.commit();
    } catch (error) {
      console.error("Error marking read:", error);
    }
  };

  const dashboardHomePath =
    role === "admin"
      ? "/admin"
      : role === "officer"
        ? "/officer"
        : "/dashboard";

  const isActive = (path) => {
    if (path === dashboardHomePath) {
      return location.pathname.startsWith(dashboardHomePath)
        ? "nav-link active"
        : "nav-link";
    }
    return location.pathname === path ? "nav-link active" : "nav-link";
  };

  return (
    <>
      <header className="navbar">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            className="navbar-mobile-toggle"
            aria-label={
              isMobileMenuOpen
                ? "Close navigation menu"
                : "Open navigation menu"
            }
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-site-nav-dialog"
            onClick={() =>
              setMobileMenuPath((prev) =>
                prev === location.pathname ? null : location.pathname,
              )
            }
          >
            <i
              className={`fa-solid ${isMobileMenuOpen ? "fa-xmark" : "fa-bars"} text-[18px]`}
              aria-hidden="true"
            ></i>
          </button>

          <Link
            to="/"
            className="navbar-brand"
            style={{ textDecoration: "none" }}
          >
            <img
              src={praamanIcon}
              alt="Praaman Portal Icon"
              className="brand-logo-img"
            />
            <div className="logo-text-img-container">
              <img
                src={logoTextLight}
                alt="PRAAMAN PORTAL"
                className="logo-text-img logo-text-light"
              />
              <img
                src={logoTextDark}
                alt="PRAAMAN PORTAL"
                className="logo-text-img logo-text-dark"
              />
            </div>
          </Link>
        </div>

        <nav className="navbar-links" aria-label="Primary navigation">
          <Link
            to="/"
            className={isActive("/")}
            aria-current={location.pathname === "/" ? "page" : undefined}
          >
            Home
          </Link>
          <Link
            to="/about"
            className={isActive("/about")}
            aria-current={location.pathname === "/about" ? "page" : undefined}
          >
            About Us
          </Link>
          <Link
            to={dashboardHomePath}
            className={isActive(dashboardHomePath)}
            aria-current={
              location.pathname.startsWith(dashboardHomePath)
                ? "page"
                : undefined
            }
          >
            {role === "admin"
              ? "Admin Console"
              : role === "officer"
                ? "Officer Desk"
                : "Dashboard"}
          </Link>
          <Link
            to="/schemes"
            className={isActive("/schemes")}
            aria-current={location.pathname === "/schemes" ? "page" : undefined}
          >
            Schemes
          </Link>
          <Link
            to="/services"
            className={isActive("/services")}
            aria-current={
              location.pathname === "/services" ? "page" : undefined
            }
          >
            Services
          </Link>
        </nav>

        <div className="navbar-actions" ref={dropdownRef}>
          {!isLoggedIn ? (
            <Link className="btn-primary login-btn" to="/login">
              Login/Register
            </Link>
          ) : (
            <div className="user-profile relative flex items-center gap-2 sm:gap-4">
              <div
                className="notification-icon text-ink-600 dark:text-ink-400 transition-colors hover:text-ink-900 dark:hover:text-white"
                style={{
                  position: "relative",
                  cursor: "pointer",
                  fontSize: "1.2rem",
                }}
                onClick={() => {
                  setIsNotificationOpen(!isNotificationOpen);
                  setIsAuthModalOpen(false);
                }}
              >
                <i className="fa-regular fa-bell"></i>
                {unreadCount > 0 && (
                  <span
                    style={{
                      position: "absolute",
                      top: "-4px",
                      right: "-4px",
                      background: "#ef4444",
                      color: "white",
                      fontSize: "0.6rem",
                      padding: "2px 5px",
                      borderRadius: "10px",
                      fontWeight: "bold",
                    }}
                  >
                    {unreadCount}
                  </span>
                )}
              </div>

              {isNotificationOpen && (
                <div
                  className="notification-dropdown"
                  style={{
                    position: "absolute",
                    top: "48px",
                    right: "0",
                    width: "min(320px, calc(100vw - 1.5rem))",
                    background: "var(--card-bg)",
                    borderRadius: "8px",
                    boxShadow: "0 10px 25px rgba(0,0,0,0.1)",
                    border: "1px solid var(--border-color)",
                    zIndex: 100,
                    overflow: "hidden",
                    textAlign: "left",
                  }}
                >
                  <div
                    style={{
                      padding: "15px",
                      borderBottom: "1px solid var(--border-color)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <h4
                      style={{
                        margin: 0,
                        fontSize: "1rem",
                        color: "var(--text-main)",
                      }}
                    >
                      Notifications
                    </h4>
                    <span
                      onClick={handleMarkAllRead}
                      style={{
                        fontSize: "0.75rem",
                        color: "#3b82f6",
                        cursor: "pointer",
                      }}
                    >
                      Mark all as read
                    </span>
                  </div>
                  <div style={{ maxHeight: "300px", overflowY: "auto" }}>
                    {notifications.filter((n) => !n.read).length === 0 ? (
                      <div
                        style={{
                          padding: "20px",
                          textAlign: "center",
                          color: "#94a3b8",
                          fontSize: "0.9rem",
                        }}
                      >
                        No new notifications.
                      </div>
                    ) : (
                      notifications
                        .filter((n) => !n.read)
                        .map((notif) => (
                          <div
                            key={notif.id}
                            onClick={async () => {
                              try {
                                const ref = doc(
                                  db,
                                  "users",
                                  user.uid,
                                  "notifications",
                                  notif.id,
                                );
                                await writeBatch(db)
                                  .update(ref, { read: true })
                                  .commit();
                              } catch {}
                            }}
                            style={{
                              padding: "15px",
                              borderBottom: "1px solid var(--border-color)",
                              background: notif.read
                                ? "transparent"
                                : "var(--icon-bg)",
                              cursor: "pointer",
                              transition: "background 0.2s",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                gap: "10px",
                                alignItems: "flex-start",
                              }}
                            >
                              <i
                                className={
                                  notif.type === "success"
                                    ? "fa-solid fa-circle-check"
                                    : notif.type === "error"
                                      ? "fa-solid fa-circle-xmark"
                                      : "fa-solid fa-circle-info"
                                }
                                style={{
                                  color:
                                    notif.type === "success"
                                      ? "#10b981"
                                      : notif.type === "error"
                                        ? "#ef4444"
                                        : "#3b82f6",
                                  marginTop: "3px",
                                }}
                              ></i>
                              <div>
                                <p
                                  style={{
                                    margin: "0 0 5px 0",
                                    fontSize: "0.85rem",
                                    color: "var(--text-main)",
                                    fontWeight: notif.read ? "400" : "600",
                                  }}
                                >
                                  {notif.message}
                                </p>
                                <span
                                  style={{
                                    fontSize: "0.7rem",
                                    color: "var(--text-muted)",
                                  }}
                                >
                                  {notif.timestamp
                                    ? new Date(
                                        notif.timestamp.seconds * 1000,
                                      ).toLocaleString()
                                    : "Just now"}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              )}

              <div
                className="flex items-center gap-2 rounded-[14px] border border-[#d2dceb] dark:border-white/20 bg-white dark:bg-[#000000] p-1 sm:py-1.5 sm:pl-1.5 sm:pr-3 hover:bg-slate-50 dark:hover:bg-white/10 shadow-sm transition-colors"
                style={{ cursor: "pointer" }}
                onClick={() => {
                  setIsAuthModalOpen(!isAuthModalOpen);
                  setIsNotificationOpen(false);
                }}
              >
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: "50%",
                    overflow: "hidden",
                    flexShrink: 0,
                  }}
                >
                  <img
                    src={user?.photoURL || defaultUserAvatar}
                    alt="Profile"
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                </div>
                <span className="hidden sm:inline text-[14px] font-semibold text-[#1f3d73] dark:text-ink-200 pr-1 max-w-[140px] truncate">
                  {!user?.name || user?.name.includes("@")
                    ? user?.email?.split("@")[0] || "User"
                    : user.name}
                </span>
              </div>

              {isAuthModalOpen && (
                <div className="profile-dropdown">
                  <div className="dropdown-header">
                    <div className="dropdown-avatar-img">
                      <div
                        style={{
                          width: "48px",
                          height: "48px",
                          borderRadius: "50%",
                          background: user?.photoURL
                            ? "transparent"
                            : "#3b82f6",
                          overflow: "hidden",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "white",
                          fontSize: "1.2rem",
                          fontWeight: "bold",
                        }}
                      >
                        {user?.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt="Profile"
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />
                        ) : (
                          getInitials(user?.name)
                        )}
                      </div>
                    </div>
                    <div className="dropdown-user-info">
                      <h4>{user?.name || "User Name"}</h4>
                      <p>{user?.email || "user@example.com"}</p>
                    </div>
                  </div>
                  <div className="dropdown-divider"></div>
                  <ul className="dropdown-menu-list">
                    {role === "officer" && (
                      <li>
                        <Link
                          to="/officer"
                          onClick={() => setIsAuthModalOpen(false)}
                        >
                          <i
                            className="fa-solid fa-briefcase"
                            style={{ color: "#0f766e" }}
                          ></i>{" "}
                          Officer Desk
                        </Link>
                      </li>
                    )}
                    {role === "admin" && (
                      <li>
                        <Link
                          to="/admin"
                          onClick={() => setIsAuthModalOpen(false)}
                        >
                          <i
                            className="fa-solid fa-shield-halved"
                            style={{ color: "#2563eb" }}
                          ></i>{" "}
                          Admin Control Plane
                        </Link>
                      </li>
                    )}
                    {role === "citizen" && (
                      <>
                        <li>
                          <Link
                            to="/dashboard"
                            onClick={() => setIsAuthModalOpen(false)}
                          >
                            <i
                              className="fa-solid fa-gauge"
                              style={{ color: "#0f2447" }}
                            ></i>{" "}
                            Citizen Dashboard
                          </Link>
                        </li>
                        <li>
                          <Link
                            to="/dashboard/citizen-profile"
                            onClick={() => setIsAuthModalOpen(false)}
                          >
                            <i
                              className="fa-solid fa-user"
                              style={{ color: "#3b82f6" }}
                            ></i>{" "}
                            User Profile
                          </Link>
                        </li>
                        <li>
                          <Link
                            to="/dashboard/profile"
                            state={{ highlightSection: "security" }}
                            onClick={() => setIsAuthModalOpen(false)}
                          >
                            <i
                              className="fa-solid fa-lock"
                              style={{ color: "#64748b" }}
                            ></i>{" "}
                            Change Password
                          </Link>
                        </li>
                        <li>
                          <Link
                            to="/dashboard/id-card"
                            onClick={() => setIsAuthModalOpen(false)}
                          >
                            <i
                              className="fa-solid fa-id-badge"
                              style={{ color: "#3b82f6" }}
                            ></i>{" "}
                            Virtual ID Card
                          </Link>
                        </li>
                        <li>
                          <Link
                            to="/dashboard/audit-log"
                            onClick={() => setIsAuthModalOpen(false)}
                          >
                            <i
                              className="fa-solid fa-clock-rotate-left"
                              style={{ color: "#10b981" }}
                            ></i>{" "}
                            Data Access History
                          </Link>
                        </li>
                      </>
                    )}
                    <li>
                      <button
                        onClick={() => {
                          logout();
                          setIsAuthModalOpen(false);
                        }}
                      >
                        <i
                          className="fa-solid fa-power-off"
                          style={{ color: "#ef4444" }}
                        ></i>{" "}
                        Log Out
                      </button>
                    </li>
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Mobile & Tablet Slide Navigation Drawer */}
      <dialog
        ref={mobileDrawerRef}
        id="mobile-site-nav-dialog"
        aria-label="Mobile navigation menu"
        onClose={() => setMobileMenuPath(null)}
        onClick={(e) => {
          if (e.target === mobileDrawerRef.current) setMobileMenuPath(null);
        }}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-dvh w-[min(300px,82dvw)] max-w-full border-r border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-xs dark:border-white/15 dark:bg-[#0b101d] dark:text-white"
      >
        <div className="flex h-full flex-col justify-between">
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3.5 dark:border-white/10">
              <Link
                to="/"
                onClick={() => setMobileMenuPath(null)}
                className="flex items-center gap-2.5"
              >
                <img
                  src={praamanIcon}
                  alt="Praaman Portal Icon"
                  className="h-8 w-8 object-contain"
                />
                <span className="text-[14px] font-extrabold tracking-wide">
                  PRAAMAN PORTAL
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuPath(null)}
                aria-label="Close navigation menu"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10 cursor-pointer"
              >
                <i
                  className="fa-solid fa-xmark text-[18px]"
                  aria-hidden="true"
                ></i>
              </button>
            </div>

            <nav
              className="flex flex-col gap-1.5 p-3"
              aria-label="Mobile navigation links"
            >
              {[
                {
                  to: "/",
                  label: "Home",
                  icon: "fa-house",
                  match: location.pathname === "/",
                },
                {
                  to: "/about",
                  label: "About Us",
                  icon: "fa-circle-info",
                  match: location.pathname === "/about",
                },
                {
                  to: dashboardHomePath,
                  label:
                    role === "admin"
                      ? "Admin Console"
                      : role === "officer"
                        ? "Officer Desk"
                        : "Dashboard",
                  icon: "fa-gauge-high",
                  match: location.pathname === dashboardHomePath,
                },
                {
                  to: "/schemes",
                  label: "Schemes",
                  icon: "fa-layer-group",
                  match: location.pathname === "/schemes",
                },
                {
                  to: "/services",
                  label: "Services",
                  icon: "fa-cubes",
                  match: location.pathname === "/services",
                },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={item.match ? "page" : undefined}
                  onClick={() => setMobileMenuPath(null)}
                  className={`mobile-nav-link flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14.5px] font-semibold transition-colors ${
                    item.match
                      ? "bg-[#0e2142] text-white dark:bg-blue-600"
                      : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
                  }`}
                >
                  <i
                    className={`fa-solid ${item.icon} w-5 text-center text-[15px]`}
                    aria-hidden="true"
                  ></i>
                  <span>{item.label}</span>
                </Link>
              ))}

              {isLoggedIn && role === "citizen" && (
                <>
                  <p className="mt-3 px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Citizen Workspace
                  </p>
                  {[
                    {
                      to: "/dashboard/profile",
                      label: "My Profile",
                      icon: "fa-user",
                    },
                    {
                      to: "/dashboard/applications",
                      label: "My Applications",
                      icon: "fa-file-lines",
                    },
                    {
                      to: "/dashboard/data-transfer",
                      label: "Data Transfer",
                      icon: "fa-right-left",
                    },
                    {
                      to: "/dashboard/schemes",
                      label: "Schemes & Services",
                      icon: "fa-border-all",
                    },
                    {
                      to: "/dashboard/benefits",
                      label: "My Benefits",
                      icon: "fa-briefcase",
                    },
                    {
                      to: "/dashboard/notifications",
                      label: "Notifications",
                      icon: "fa-bell",
                    },
                    {
                      to: "/dashboard/audit-log",
                      label: "Audit Logs",
                      icon: "fa-shield-halved",
                    },
                    {
                      to: "/dashboard/faqs",
                      label: "Help & Support",
                      icon: "fa-circle-question",
                    },
                    {
                      to: "/dashboard/ai-assistant",
                      label: "AI Assistant",
                      icon: "fa-wand-magic-sparkles",
                    },
                  ].map((item) => {
                    const active = location.pathname === item.to;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setMobileMenuPath(null)}
                        className={`mobile-nav-link flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2 text-[14px] font-semibold transition-colors ${
                          active
                            ? "bg-[#edf4ff] text-[#2563eb] dark:bg-blue-950/50 dark:text-blue-300"
                            : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
                        }`}
                      >
                        <i
                          className={`fa-solid ${item.icon} w-5 text-center text-[14px]`}
                          aria-hidden="true"
                        ></i>
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </>
              )}
            </nav>
          </div>

          <div className="border-t border-slate-200/80 p-4 dark:border-white/10">
            {!isLoggedIn ? (
              <Link
                to="/login"
                onClick={() => setMobileMenuPath(null)}
                className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#0e2142] px-4 py-2.5 text-[14px] font-bold text-white dark:bg-blue-600"
              >
                Login / Register
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  logout();
                  setMobileMenuPath(null);
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[14px] font-bold text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-300 cursor-pointer"
              >
                <i className="fa-solid fa-power-off" aria-hidden="true"></i>
                <span>Log Out</span>
              </button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
