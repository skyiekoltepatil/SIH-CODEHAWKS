import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageHead from "../../components/PageHead.jsx";
import Icon from "../../components/icons.jsx";
import {
  Btn,
  Card,
  IconTile,
  LinkMore,
  ProgressRing,
  SectionHead,
  StatusPill,
} from "../../components/ui.jsx";
import { useAuth } from "../../context/BCAuthContext.jsx";
import { fmtDateTime } from "../../services/bharatBackend.js";
import bannerImg from "../../assets/india_gov_banner.jpg";
/* Mirror of Profile's completion calculation so dashboard & profile agree */
const PROFILE_SECTIONS = [
  {
    key: "basic",
    label: "Contact Information",
    fields: ["fullName", "dob", "gender", "mobile", "email"],
  },
  {
    key: "identity",
    label: "Aadhaar / Identity",
    fields: ["docType", "docNumber", "verified"],
  },
  {
    key: "address",
    label: "Address",
    fields: ["line1", "village", "district", "state", "pincode"],
  },
  {
    key: "bank",
    label: "Bank Details",
    fields: ["accountHolder", "bankName", "accountNumber", "ifsc", "verified"],
  },
  {
    key: "family",
    label: "Family Members",
    fields: ["fatherName", "motherName"],
  },
  {
    key: "education",
    label: "Education & Employment",
    fields: ["level", "institution", "passingYear"],
  },
];

function computeCompletion(cp) {
  let done = 0;
  let total = 0;
  const perSection = {};
  PROFILE_SECTIONS.forEach((s) => {
    let sd = 0;
    s.fields.forEach((f) => {
      total++;
      const v = cp?.[s.key]?.[f];
      const ok =
        f === "verified" ? v === true : v != null && String(v).trim() !== "";
      if (ok) {
        done++;
        sd++;
      }
    });
    perSection[s.key] = { done: sd, total: s.fields.length };
  });
  return { pct: total ? Math.round((done / total) * 100) : 0, perSection };
}

/* Instant-paint summary cache: lets the dashboard render the last known
   completion on the very first frame instead of after the network round-trip.
   Only non-sensitive display data is stored. */
const SUMMARY_CACHE_PREFIX = "praaman.completionCache.v1:";

function readCachedSummary(uid) {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(SUMMARY_CACHE_PREFIX + uid);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && parsed.completion ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedSummary(uid, data) {
  if (!uid) return;
  try {
    localStorage.setItem(SUMMARY_CACHE_PREFIX + uid, JSON.stringify(data));
  } catch {}
}

function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-ink-100 dark:bg-white/10 ${className}`}
    />
  );
}

function SkeletonRow() {
  return (
    <li className="flex items-start gap-3.5 py-3.5 first:pt-0 last:pb-0">
      <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-3.5 w-1/2" />
        <Skeleton className="h-3 w-4/5" />
        <Skeleton className="h-2.5 w-24" />
      </div>
    </li>
  );
}

const EVENT_ICON = {
  "application-submitted": ["doc", "blue"],
  "application-withdrawn": ["x", "red"],
  "consent-granted": ["shield", "green"],
  "consent-revoked": ["alert", "red"],
  "data-transferred": ["swap", "blue"],
  "otp-verified": ["check", "green"],
  "otp-sent": ["bell", "blue"],
  "profile-saved": ["user", "blue"],
  "profile-submitted": ["check", "green"],
  "document-uploaded": ["doc", "violet"],
};

export default function Dashboard() {
  const { user, backend, notify, confirmAction } = useAuth();
  const navigate = useNavigate();

  const [cp, setCp] = useState(null);
  const [apps, setApps] = useState([]);
  const [events, setEvents] = useState([]);
  const [cachedSummary, setCachedSummary] = useState(() =>
    readCachedSummary(user?.uid),
  );
  const [loadedUid, setLoadedUid] = useState(null);
  // Never show another account's cached summary.
  const summaryForUser =
    cachedSummary?.uid === user?.uid ? cachedSummary : null;
  // Skeleton only until this account's data (live or cached) is available.
  const loading = loadedUid !== user?.uid && !summaryForUser;

  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;
    let alive = true;
    (async () => {
      // Both reads are independent — fire them together so the page waits for
      // one round-trip instead of two back-to-back ones.
      const [profile, list] = await Promise.all([
        backend.loadProfile(uid).catch(() => null),
        backend.listApplications(uid).catch(() => []),
      ]);
      if (alive) {
        setCp(profile || {});
        setApps(list);
        const summary = {
          uid,
          completion: computeCompletion(profile),
          name: profile?.basic?.fullName || "",
          photoURL: profile?.basic?.photoURL || "",
          savedAt: profile?.savedAt || null,
        };
        setCachedSummary(summary);
        writeCachedSummary(uid, summary);
        setLoadedUid(uid);
      }
    })();
    const unsub = backend.subscribeEvents(
      uid,
      (rows) => alive && setEvents(rows.slice(0, 6)),
    );
    return () => {
      alive = false;
      if (unsub) unsub();
    };
    // Keyed on the uid only: auth-context updates (avatar refresh, token renewal)
    // must not trigger a second full data fetch.
  }, [user?.uid, backend]);

  /* Real-time refresh when AI assistant or other panels update profile/apps */
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;
    const onProfileUpdated = async (ev) => {
      const next =
        ev?.detail?.profile ||
        (await backend.loadProfile(uid).catch(() => null));
      if (!next) return;
      setCp(next);
      const summary = {
        uid,
        completion: computeCompletion(next),
        name: next?.basic?.fullName || "",
        photoURL: next?.basic?.photoURL || "",
        savedAt: next?.savedAt || new Date().toISOString(),
      };
      setCachedSummary(summary);
      writeCachedSummary(uid, summary);
    };
    const onAppsUpdated = async () => {
      const list = await backend.listApplications(uid).catch(() => null);
      if (Array.isArray(list)) setApps(list);
    };
    window.addEventListener("praaman:profile-updated", onProfileUpdated);
    window.addEventListener("praaman:applications-updated", onAppsUpdated);
    return () => {
      window.removeEventListener("praaman:profile-updated", onProfileUpdated);
      window.removeEventListener("praaman:applications-updated", onAppsUpdated);
    };
  }, [user?.uid, backend]);

  const completion = useMemo(
    () =>
      cp
        ? computeCompletion(cp)
        : summaryForUser?.completion || computeCompletion(null),
    [cp, summaryForUser],
  );
  const lastSavedAt = cp?.savedAt || summaryForUser?.savedAt;
  const lastSaved = lastSavedAt ? fmtDateTime(lastSavedAt) : null;
  const displayName =
    cp?.basic?.fullName || summaryForUser?.name || user?.name || "Citizen";
  const avatarSrc =
    cp?.basic?.photoURL || summaryForUser?.photoURL || user?.photoURL || null;

  const handleCompleteProfile = () => {
    // Find first incomplete section and highlight it on the Profile page
    const firstIncomplete = PROFILE_SECTIONS.find((s) => {
      const st = completion.perSection[s.key];
      return st.done < st.total;
    });
    navigate("/dashboard/profile", {
      state: {
        highlightSection: firstIncomplete?.key || null,
        from: "complete-profile",
      },
    });
  };

  const withdraw = async (app) => {
    const ok = await confirmAction(
      `Withdraw your application ${app.appId} for "${app.schemeName}"? This cannot be undone.`,
    );
    if (!ok) return;
    await backend.withdrawApplication(user.uid, app.id);
    setApps(await backend.listApplications(user.uid));
    notify("Application withdrawn.", "red");
  };

  const toneMap = {
    blue: "blue",
    green: "green",
    red: "red",
    amber: "amber",
    violet: "violet",
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-6 font-sans sm:px-6 lg:px-8 lg:py-8">
      <PageHead
        crumb="Dashboard"
        title="Dashboard"
        sub="Your personal government services overview."
      />

      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-ink-100 dark:border-white/10 bg-[#eef2f9] dark:bg-[#000000] p-4 sm:p-7 lg:p-9">
        <div className="absolute inset-0 z-0">
          <img
            src={bannerImg}
            alt="Government Banner"
            className="w-full h-full object-cover opacity-80 mix-blend-multiply dark:opacity-80 dark:mix-blend-lighten"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#eef2f9] via-[#eef2f9]/95 via-[72%] to-[#eef2f9]/55 sm:to-transparent lg:via-[50%] dark:from-[#000000] dark:via-[#000000]/85 dark:via-[68%] lg:dark:via-[40%] dark:to-transparent" />
        </div>
        <div className="relative min-w-0">
          <p className="text-[13px] font-semibold text-ink-500 dark:text-ink-400 ">
            Welcome back,
          </p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-48 max-w-full" />
          ) : (
            <h1 className="mt-1 text-[24px] sm:text-[30px] font-bold tracking-tight capitalize text-ink-900 dark:text-white ">
              {" "}
              {displayName}
            </h1>
          )}
          <p className="mt-2 max-w-lg text-[13.5px] leading-relaxed text-ink-600 dark:text-ink-300 ">
            Access and manage your government data, schemes and services in one
            place.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] sm:text-[12px] font-semibold text-ink-700 dark:text-ink-300 ">
            {["Digital India", "Empowered Citizens", "Stronger Bharat"].map(
              (t) => (
                <span
                  key={t}
                  className="rounded-full bg-white dark:bg-[#000000] px-2.5 sm:px-3 py-1 shadow-sm ring-1 ring-ink-100 dark:ring-white/10 "
                >
                  {t}
                </span>
              ),
            )}
          </div>
        </div>
      </div>

      {/* Profile completion — LIVE from backend */}
      <Card className="mt-6 min-w-0 overflow-hidden p-4 sm:p-7">
        {loading ? (
          <div
            className="grid grid-cols-1 items-center justify-items-center text-center gap-6 sm:justify-items-start sm:text-left sm:gap-7 lg:grid-cols-[auto_1fr_auto]"
            role="status"
            aria-label="Loading profile completion"
          >
            <Skeleton className="h-[120px] w-[120px] shrink-0 rounded-full" />
            <div className="w-full min-w-0 space-y-2.5">
              <Skeleton className="h-5 w-48 max-w-full" />
              <Skeleton className="h-3.5 w-full max-w-sm" />
              <Skeleton className="h-3.5 w-40 max-w-full" />
              <Skeleton className="mt-4 h-9 w-40 max-w-full rounded-xl" />
            </div>
            <div className="grid w-full min-w-0 grid-cols-1 gap-3 text-left sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {PROFILE_SECTIONS.map((s) => (
                <div key={s.key} className="flex items-center gap-2.5">
                  <Skeleton className="h-4 w-4 shrink-0 rounded" />
                  <Skeleton className="h-3 w-28 max-w-full" />
                  <Skeleton className="ml-auto h-3 w-6 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-center justify-items-center text-center gap-6 sm:justify-items-start sm:text-left sm:gap-7 lg:grid-cols-[auto_1fr_auto]">
            <ProgressRing
              value={completion.pct}
              avatarSrc={avatarSrc}
              avatarAlt={displayName}
            />
            <div className="min-w-0 w-full">
              <h2 className="text-[18px] font-bold text-ink-900 dark:text-white ">
                Profile Completion
              </h2>
              <p className="mt-1 mx-auto sm:mx-0 max-w-sm text-[13px] text-ink-500 dark:text-ink-400 ">
                {completion.pct === 100
                  ? "Your master profile is complete. All services unlocked."
                  : "Complete your profile to access all services and faster approvals."}
              </p>
              {lastSaved && (
                <p className="nums mt-1 text-[12px] text-ink-400 dark:text-ink-500 ">
                  Last saved {lastSaved}
                </p>
              )}
              <Btn
                variant="soft"
                className="mt-4 w-full sm:w-auto !py-2 !text-[13px]"
                iconRight="arrow"
                onClick={handleCompleteProfile}
              >
                {completion.pct === 100 ? "Review Profile" : "Complete Profile"}
              </Btn>
            </div>
            <div className="grid min-w-0 w-full grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 text-left">
              {PROFILE_SECTIONS.map((s) => {
                const st = completion.perSection[s.key];
                const full = st.done === st.total;
                const some = st.done > 0;
                const icon = full ? "check" : some ? "clock" : "plus";
                const cls = full
                  ? "text-verd-600 "
                  : some
                    ? "text-amber-ink "
                    : "text-ink-300 ";
                return (
                  <div
                    key={s.key}
                    className="flex min-w-0 items-center gap-2.5 text-[13px]"
                  >
                    <Icon
                      name={icon}
                      className={`h-4 w-4 shrink-0 ${cls}`}
                      strokeWidth={2}
                    />
                    <span className="min-w-0 truncate font-medium text-ink-700 dark:text-ink-300 ">
                      {s.label}
                    </span>
                    <span
                      className={`nums ml-auto shrink-0 text-[12px] font-semibold ${cls}`}
                    >
                      {st.done}/{st.total}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* Quick access */}
      <section className="mt-8">
        <SectionHead
          title="Quick Access"
          sub="Most used actions, one tap away"
        />
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              key: "apply",
              label: "Apply for a Scheme",
              sub: "Browse eligibility",
              icon: "doc",
              to: "/schemes",
            },
            {
              key: "track",
              label: "Track Application",
              sub: "Check status",
              icon: "search",
              to: "/dashboard/applications",
            },
            {
              key: "share",
              label: "Data Transfer",
              sub: "Share verified data",
              icon: "swap",
              to: "/dashboard/audit-log",
            },
            {
              key: "profile",
              label: "Update Profile",
              sub: "Keep information current",
              icon: "user",
              to: "/dashboard/profile",
            },
          ].map((q) => (
            <Link key={q.key} to={q.to} className="block min-w-0">
              <Card hover className="group h-full p-4 sm:p-4.5">
                <div className="flex min-w-0 items-center gap-3.5">
                  <IconTile icon={q.icon} tone="blue" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold text-ink-900 dark:text-white ">
                      {q.label}
                    </p>
                    <p className="truncate text-[12px] text-ink-400 dark:text-ink-500 ">
                      {q.sub}
                    </p>
                  </div>
                  <Icon
                    name="chevron"
                    className="ml-auto h-4 w-4 shrink-0 text-ink-200 transition-all group-hover:translate-x-0.5 group-hover:text-ink-500 dark:text-ink-400 "
                  />
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* Activities + Applications */}
      <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card className="min-w-0 overflow-hidden p-4 sm:p-6">
          <SectionHead
            title="Recent Activities"
            action={<LinkMore to="/dashboard/audit-log" />}
          />
          <ul className="mt-4 divide-y divide-ink-100 dark:divide-white/10 ">
            {loading && [0, 1, 2].map((i) => <SkeletonRow key={i} />)}
            {!loading && events.length === 0 && (
              <li className="py-8 text-center text-[13px] text-ink-400 dark:text-ink-500 ">
                No activity yet — apply for a scheme or update your profile.
              </li>
            )}
            {!loading &&
              events.map((ev) => {
                const [icon, tone] = EVENT_ICON[ev.type] || ["info", "blue"];
                return (
                  <li
                    key={ev.id}
                    className="flex flex-wrap items-start gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-nowrap sm:gap-3.5"
                  >
                    <IconTile icon={icon} tone={toneMap[tone] || "blue"} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-ink-900 dark:text-white ">
                        {ev.title || ev.department || "System Activity"}
                      </p>
                      <p className="mt-0.5 truncate text-[12.5px] text-ink-500 dark:text-ink-400 ">
                        {ev.body ||
                          ev.purpose ||
                          ev.requested ||
                          "No details provided"}
                      </p>
                      <p className="nums mt-1 text-[11.5px] text-ink-400 dark:text-ink-500 sm:hidden">
                        {fmtDateTime(ev.createdAt)}
                      </p>
                    </div>
                    <p className="nums hidden shrink-0 text-right text-[11.5px] text-ink-400 dark:text-ink-500 sm:block">
                      {fmtDateTime(ev.createdAt)}
                    </p>
                  </li>
                );
              })}
          </ul>
        </Card>

        <Card className="min-w-0 overflow-hidden p-4 sm:p-6">
          <SectionHead
            title="My Applications"
            action={<LinkMore to="/dashboard/applications" />}
          />
          <ul className="mt-4 divide-y divide-ink-100 dark:divide-white/10 ">
            {loading && [0, 1, 2].map((i) => <SkeletonRow key={i} />)}
            {!loading && apps.length === 0 && (
              <li className="py-8 text-center text-[13px] text-ink-400 dark:text-ink-500 ">
                No applications yet.{" "}
                <Link
                  to="/schemes"
                  className="font-semibold text-ink-700 dark:text-ink-300 underline underline-offset-2"
                >
                  Browse schemes
                </Link>
              </li>
            )}
            {!loading &&
              apps.slice(0, 4).map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-nowrap sm:gap-3.5"
                >
                  <IconTile
                    icon="doc"
                    tone={
                      a.status === "Approved"
                        ? "green"
                        : a.status === "Rejected"
                          ? "red"
                          : "amber"
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-ink-900 dark:text-white ">
                      {a.schemeName}
                    </p>
                    <p className="nums mt-0.5 truncate text-[11.5px] text-ink-400 dark:text-ink-500 ">
                      {a.appId}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusPill
                      status={
                        a.status === "Approved"
                          ? "approved"
                          : a.status === "Rejected"
                            ? "rejected"
                            : "pending"
                      }
                    />
                    {a.status === "Pending" && (
                      <button
                        onClick={() => withdraw(a)}
                        className="text-[11px] font-semibold text-rose-ink hover:underline"
                      >
                        Withdraw
                      </button>
                    )}
                  </div>
                </li>
              ))}
          </ul>
        </Card>
      </div>

      {/* Data safety */}
      <Card className="mt-8 flex min-w-0 flex-col items-start gap-4 border-ink-100 dark:border-white/10 bg-gradient-to-r from-ink-50 to-white dark:from-[#000000] dark:to-[#000000] p-4 sm:flex-row sm:items-center sm:p-6">
        <IconTile icon="shield" tone="blue" size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-[14.5px] font-bold text-ink-900 dark:text-white ">
            Your data is protected by consent
          </p>
          <p className="mt-0.5 text-[13px] text-ink-500 dark:text-ink-400 ">
            Every data transfer requires your approval. Review and revoke access
            anytime from Data Transfer.
          </p>
        </div>
        <Link to="/dashboard/audit-log">
          <Btn variant="outline" iconRight="arrow">
            Manage Data
          </Btn>
        </Link>
      </Card>
    </div>
  );
}
