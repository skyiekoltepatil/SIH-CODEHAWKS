import { useContext, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import {
  ShieldCheck,
  Lock,
  KeyRound,
  Mail,
  RefreshCw,
  LogOut,
} from "lucide-react";
import { AuthContext } from "../context/AuthContext";
import { usePortalOps } from "../context/PortalOpsContext";

const LAST_ACTIVE_KEY = "praaman_last_active_at";

function parseTimeoutMs(label = "30 minutes") {
  const num = parseInt(String(label), 10);
  if (Number.isNaN(num) || num <= 0) return 30 * 60 * 1000;
  return num * 60 * 1000;
}

function generateSecureOtp() {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

function PrivilegedSecurityGate({ user, role, onVerified, onLogout }) {
  const [step, setStep] = useState("prompt"); // 'prompt' | 'verify'
  const [otpInput, setOtpInput] = useState("");
  const [expectedOtp, setExpectedOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const sendTwoFactorOtp = async () => {
    setError("");
    setStatusMsg("");
    const targetEmail = user?.email;
    const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
    const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
    const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

    if (!targetEmail || !serviceId || !templateId || !publicKey) {
      setError("2FA Email OTP service or official email is unavailable.");
      return;
    }

    setBusy(true);
    try {
      const { default: emailjs } = await import("@emailjs/browser");
      const code = generateSecureOtp();
      const roleLabel =
        role === "admin"
          ? "Root Admin Control Plane"
          : "Department Officer Workbench";
      await emailjs.send(
        serviceId,
        templateId,
        {
          to_name: user?.name || role.toUpperCase(),
          to_email: targetEmail,
          user_email: targetEmail,
          email: targetEmail,
          reply_to: targetEmail,
          otp: code,
          type: `${roleLabel} 2FA Verification`,
          verification_type: `${roleLabel} 2FA`,
          doc_type: "Department 2FA Security Code",
          message: `Your PRAAMAN ${roleLabel} 2FA security code is ${code}. Valid for this session.`,
        },
        publicKey,
      );
      setExpectedOtp(code);
      setStep("verify");
      setStatusMsg(
        `Real-time 2FA verification code dispatched to ${targetEmail}.`,
      );
    } catch (ex) {
      setError(
        `Failed to send 2FA code: ${ex?.text || ex?.message || "Network error"}`,
      );
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = (e) => {
    e.preventDefault();
    setError("");
    const cleaned = otpInput.replace(/\D/g, "");
    if (cleaned.length !== 6 || cleaned !== expectedOtp) {
      setError(
        "Invalid 6-digit 2FA security code. Please check your official email.",
      );
      return;
    }
    onVerified();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f1f5f9] p-4 dark:bg-[#090d16]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-white/15 dark:bg-[#0f1624]">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-white/10">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0b2247] text-white dark:bg-blue-600">
            <ShieldCheck className="h-5.5 w-5.5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Zero-Trust Department Gate
            </p>
            <h1 className="text-[18px] font-bold text-slate-900 dark:text-white">
              {role === "admin"
                ? "Admin 2FA Verification"
                : "Officer 2FA Verification"}
            </h1>
          </div>
        </div>

        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-[12.5px] text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
            <p className="flex items-center gap-2 font-semibold text-slate-800 dark:text-white">
              <Lock className="h-4 w-4 text-emerald-600" />
              Signed in as: <span className="font-mono">{user?.email}</span>
            </p>
            <p className="mt-1">
              Department security policy requires two-factor OTP verification
              before accessing citizen records or control actions.
            </p>
          </div>

          {statusMsg && (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12.5px] font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200">
              {statusMsg}
            </p>
          )}

          {error && (
            <p
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
              role="alert"
            >
              {error}
            </p>
          )}

          {step === "prompt" ? (
            <button
              type="button"
              disabled={busy}
              onClick={sendTwoFactorOtp}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0b2247] px-4 py-3 text-[13.5px] font-semibold text-white hover:bg-[#152e5c] disabled:opacity-60 dark:bg-blue-600 cursor-pointer"
            >
              <Mail className="h-4 w-4" />
              {busy
                ? "Dispatching 2FA OTP…"
                : "Send 2FA Security Code to Official Email"}
            </button>
          ) : (
            <form onSubmit={verifyCode} className="space-y-3.5">
              <div>
                <label
                  htmlFor="dept-2fa-otp"
                  className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300"
                >
                  Enter 6-Digit Security Code
                </label>
                <div className="flex gap-2">
                  <input
                    id="dept-2fa-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpInput}
                    onChange={(e) => {
                      setOtpInput(
                        e.target.value.replace(/\D/g, "").slice(0, 6),
                      );
                      setError("");
                    }}
                    placeholder="••••••"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center font-mono text-[18px] font-bold tracking-[0.45em] text-slate-900 outline-none focus:border-blue-600 dark:border-white/15 dark:bg-white/5 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={sendTwoFactorOtp}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-300 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Resend
                  </button>
                </div>
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-[13.5px] font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                <KeyRound className="h-4 w-4" /> Unlock{" "}
                {role === "admin" ? "Admin Console" : "Officer Desk"}
              </button>
            </form>
          )}

          <div className="flex justify-end border-t border-slate-100 pt-3 dark:border-white/10">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProtectedRoute({
  children,
  allowedRoles = null,
  requiredRole = null,
}) {
  const {
    isLoggedIn,
    user,
    role,
    loading,
    isPrivilegedMfaVerified,
    markPrivilegedMfaVerified,
    clearPrivilegedMfa,
    logout,
  } = useContext(AuthContext);
  const { ops, notify } = usePortalOps();
  const location = useLocation();
  const [sessionExpired, setSessionExpired] = useState(false);

  const isPrivilegedRoute =
    location.pathname.startsWith("/admin") ||
    location.pathname.startsWith("/officer");

  // Enforce in-session idle timeout only when user did NOT choose Remember Me
  useEffect(() => {
    if (!isLoggedIn || !isPrivilegedRoute) return;
    let shouldRemember = true;
    try {
      shouldRemember = localStorage.getItem("praaman_remember_me") !== "false";
    } catch {}
    if (shouldRemember) return;

    const timeoutMs = parseTimeoutMs(ops?.settings?.sessionTimeout);

    const touch = () => {
      try {
        localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
      } catch {}
    };
    touch();

    const events = ["mousedown", "keydown", "scroll", "touchstart"];
    events.forEach((ev) =>
      window.addEventListener(ev, touch, { passive: true }),
    );

    const timer = setInterval(() => {
      try {
        const last = Number(
          localStorage.getItem(LAST_ACTIVE_KEY) || Date.now(),
        );
        if (Date.now() - last > timeoutMs) {
          clearPrivilegedMfa();
          setSessionExpired(true);
          notify?.(
            "Department session timed out due to inactivity. Re-verify to continue.",
            "amber",
          );
        }
      } catch {}
    }, 30000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, touch));
      clearInterval(timer);
    };
  }, [
    isLoggedIn,
    isPrivilegedRoute,
    ops?.settings?.sessionTimeout,
    clearPrivilegedMfa,
    notify,
  ]);

  if (loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
        <p className="text-[14px] font-medium">Verifying security context...</p>
      </div>
    );
  }

  if (!isLoggedIn) {
    const inferredRole =
      requiredRole ||
      allowedRoles?.[0] ||
      (location.pathname.startsWith("/admin")
        ? "admin"
        : location.pathname.startsWith("/officer")
          ? "officer"
          : "citizen");
    return (
      <Navigate
        to="/login"
        state={{ from: location, suggestedRole: inferredRole }}
        replace
      />
    );
  }

  // Anonymous sessions may never enter privileged portals
  if (isPrivilegedRoute && user?.isAnonymous) {
    return <Navigate to="/dashboard" replace />;
  }

  const permitted = allowedRoles || (requiredRole ? [requiredRole] : null);
  if (
    Array.isArray(permitted) &&
    permitted.length > 0 &&
    !permitted.includes(role)
  ) {
    const homeByRole =
      role === "admin"
        ? "/admin"
        : role === "officer"
          ? "/officer"
          : "/dashboard";
    return <Navigate to={homeByRole} replace />;
  }

  // Enforce 2FA gate on Officer & Admin workspaces when enabled in security policies
  const require2FA = Boolean(ops?.policies?.hardwareMfaAdmins);
  if (
    isPrivilegedRoute &&
    require2FA &&
    (!isPrivilegedMfaVerified || sessionExpired)
  ) {
    return (
      <PrivilegedSecurityGate
        user={user}
        role={role}
        onVerified={() => {
          setSessionExpired(false);
          markPrivilegedMfaVerified(user.uid);
        }}
        onLogout={logout}
      />
    );
  }

  return children;
}
