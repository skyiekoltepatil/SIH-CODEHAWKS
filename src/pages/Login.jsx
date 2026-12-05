import { useContext, useEffect, useRef, useState } from "react";
import { AuthContext } from "../context/AuthContext";
import { useNavigate, useLocation, Link } from "react-router-dom";
import {
  updateProfile,
  sendPasswordResetEmail,
  signInAnonymously,
  createUserWithEmailAndPassword,
} from "firebase/auth";
import { auth } from "../firebase";
import backend, {
  validateAadhaar,
  validateEmail,
  maskAadhaar,
  nowIso,
} from "../services/bharatBackend";
import { generateEsignAttestation } from "../utils/secureVault";
import RecaptchaWidget from "../components/RecaptchaWidget";
import {
  checkSubmissionBotSignals,
  getAuthLockoutStatus,
  recordFailedAuthAttempt,
  clearFailedAuthAttempts,
  verifyHumanChallengeToken,
} from "../utils/botSecurity";
import {
  Users,
  Briefcase,
  Shield,
  User,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Fingerprint,
  Layers,
  ShieldCheck,
  BadgeCheck,
  CheckCircle2,
  Clock,
  RefreshCw,
  X,
} from "lucide-react";
import indiaGovBanner from "../assets/india_gov_banner.jpg";
import praamanIcon from "../assets/Praamanprotallogo.svg";
import indiaEmblem from "../assets/emblem-of-india.svg";

const ROLES = [
  {
    id: "citizen",
    label: "Citizen",
    desc: "Access services & schemes",
    icon: Users,
    portalTitle: "Citizen Sign In",
    portalRegTitle: "Create Citizen Account",
    portalSub: "Choose your role and access your dashboard",
    eyebrow: "PRAAMAN PORTAL",
    identifierLabel: "Registered Email Address / 12-Digit Aadhaar",
    identifierPlaceholder: "Enter your email or 12-digit Aadhaar number",
    submitLabel: "Sign In",
    regSubmitLabel: "Create Citizen Account",
    demoActionLabel: null,
    targetRoute: "/dashboard",
    ssoPrimary: "Sign in with Aadhaar",
    ssoSecondary: "Sign in with DigiLocker",
    heroBadge: "Citizen Identity & DBT Services",
  },
  {
    id: "officer",
    label: "Officer",
    desc: "For department officials",
    icon: Briefcase,
    portalTitle: "Officer Desk Sign In",
    portalRegTitle: "Officer Portal Onboarding",
    portalSub: "Departmental verification, e-KYC review & DBT authorization",
    eyebrow: "PRAAMAN OFFICER WORKBENCH",
    identifierLabel: "Official @gov.in Email Address",
    identifierPlaceholder: "Enter your official @gov.in email",
    submitLabel: "Sign In to Officer Desk",
    regSubmitLabel: "Request Officer Credentials",
    targetRoute: "/officer",
    heroBadge: "Departmental Verification Command",
  },
  {
    id: "admin",
    label: "Admin",
    desc: "System administration",
    icon: Shield,
    portalTitle: "Admin Control Sign In",
    portalRegTitle: "Provision Root Custodian",
    portalSub:
      "Infrastructure control plane, KMS Vault, RBAC & DPDP governance",
    eyebrow: "PRAAMAN ADMIN CORE",
    identifierLabel: "Custodian Email Address",
    identifierPlaceholder: "Enter your Root Custodian email",
    submitLabel: "Sign In to Admin Console",
    regSubmitLabel: "Register Admin Identity",
    targetRoute: "/admin",
    heroBadge: "National Middleware Control Plane",
  },
];

const TRUST_BADGES = [
  { icon: Fingerprint, line1: "Aadhaar", line2: "e-KYC" },
  { icon: Layers, line1: "DPDP", line2: "Compliant" },
  { icon: ShieldCheck, line1: "AES-256", line2: "Encrypted" },
  { icon: Lock, line1: "Verified", line2: "& Secure" },
];

function generateSecureOtp() {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

function formatAadhaarGroups(raw = "") {
  const digits = String(raw).replace(/\D/g, "").slice(0, 12);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

function FederatedAuthModal({
  provider,
  initialIntent = "signin",
  initialAadhaar = "",
  onClose,
  onSuccessLogin,
  loginWithFirebase,
}) {
  const isAadhaar = provider === "aadhaar";
  const [authIntent, setAuthIntent] = useState(
    initialIntent === "register" ? "register" : "signin",
  ); // 'signin' | 'register'
  const [step, setStep] = useState("input"); // 'input' | 'verify'
  const [aadhaar, setAadhaar] = useState(() =>
    formatAadhaarGroups(initialAadhaar),
  );
  const [digiHandle, setDigiHandle] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [accountPassword, setAccountPassword] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [digiPin, setDigiPin] = useState("");
  const [linkPasswordMode, setLinkPasswordMode] = useState(false);
  const [linkPassword, setLinkPassword] = useState("");
  const [eSignConsent, setESignConsent] = useState(true);
  const [consents, setConsents] = useState({
    eaadhaar: true,
    pan: true,
    income: false,
  });

  const [otpRecord, setOtpRecord] = useState(null); // { expected, email, attemptsLeft }
  const [expiresInSec, setExpiresInSec] = useState(0);
  const [resendInSec, setResendInSec] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const backdropDownRef = useRef(false);

  const cleanAadhaar = aadhaar.replace(/\D/g, "");
  const aadhaarComplete = cleanAadhaar.length === 12;
  const aadhaarValid = aadhaarComplete && validateAadhaar(cleanAadhaar);

  const cleanHandle = digiHandle.replace(/\D/g, "");
  const digiHandleIsAadhaar = cleanHandle.length === 12;
  const digiHandleChecksumOk =
    !digiHandleIsAadhaar || validateAadhaar(cleanHandle);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (step !== "verify") return;
    const timer = setInterval(() => {
      setExpiresInSec((s) => (s > 0 ? s - 1 : 0));
      setResendInSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step]);

  const dispatchRealOtp = async () => {
    setError("");
    setStatusNote("");
    const targetEmail = email.trim().toLowerCase();
    const citizenName = fullName.trim();

    if (isAadhaar) {
      if (!aadhaarComplete) {
        setError("Enter your complete 12-digit UIDAI Aadhaar number.");
        return;
      }
      if (!aadhaarValid) {
        setError("Invalid Aadhaar number — UIDAI Verhoeff checksum failed.");
        return;
      }
    } else if (!digiHandleChecksumOk) {
      setError(
        "Entered 12-digit Aadhaar in DigiLocker ID fails UIDAI Verhoeff checksum.",
      );
      return;
    }

    if (!citizenName || citizenName.length < 2) {
      setError("Enter your full legal name for identity verification.");
      return;
    }
    if (!validateEmail(targetEmail)) {
      setError("Enter a valid email address to receive your real-time OTP.");
      return;
    }

    const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
    const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
    const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

    if (!serviceId || !templateId || !publicKey) {
      setError(
        "Real-time Email OTP service is not configured in environment variables.",
      );
      return;
    }

    setBusy(true);
    try {
      const { default: emailjs } = await import("@emailjs/browser");
      const otp = generateSecureOtp();
      const channelLabel = isAadhaar
        ? `UIDAI Aadhaar e-KYC ${authIntent === "register" ? "Registration" : "Sign-In"}`
        : `DigiLocker MeriPehchaan ${authIntent === "register" ? "Registration" : "SSO"}`;

      await emailjs.send(
        serviceId,
        templateId,
        {
          to_name: citizenName,
          to_email: targetEmail,
          user_email: targetEmail,
          email: targetEmail,
          reply_to: targetEmail,
          otp,
          type: channelLabel,
          verification_type: channelLabel,
          doc_type: isAadhaar ? "Aadhaar e-KYC" : "DigiLocker SSO",
          message: `Your real-time ${channelLabel} OTP for PRAAMAN Portal is ${otp}. Valid for 5 minutes.`,
        },
        publicKey,
      );

      setOtpRecord({ expected: otp, email: targetEmail, attemptsLeft: 5 });
      setOtpInput("");
      setExpiresInSec(300);
      setResendInSec(30);
      setStep("verify");
      setStatusNote(
        `A 6-digit verification OTP has been dispatched in real time to ${targetEmail}.`,
      );
    } catch (ex) {
      const detail =
        ex?.text || ex?.message || "Network or EmailJS dispatch error.";
      setError(`Failed to send live OTP: ${detail}`);
    } finally {
      setBusy(false);
    }
  };

  const verifyAndCompleteSignIn = async (e) => {
    e.preventDefault();
    setError("");

    if (!otpRecord) {
      setError("OTP session expired. Request a new OTP.");
      setStep("input");
      return;
    }
    if (expiresInSec <= 0) {
      setError(
        "This OTP has expired. Click Resend OTP to receive a fresh code.",
      );
      return;
    }
    if (otpRecord.attemptsLeft <= 0) {
      setError("Maximum verification attempts exceeded. Request a new OTP.");
      return;
    }

    const enteredOtp = otpInput.replace(/\D/g, "");
    if (enteredOtp.length !== 6 || enteredOtp !== otpRecord.expected) {
      const remaining = otpRecord.attemptsLeft - 1;
      setOtpRecord((r) => (r ? { ...r, attemptsLeft: remaining } : null));
      setError(
        remaining > 0
          ? `Incorrect 6-digit OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
          : "Too many invalid OTP attempts. Please resend a new OTP.",
      );
      return;
    }

    if (!isAadhaar && !/^\d{6}$/.test(digiPin)) {
      setError("Enter your 6-digit DigiLocker Security PIN.");
      return;
    }
    if (!eSignConsent) {
      setError(
        "Please accept the real-time Aadhaar / DigiLocker e-Sign attestation to continue.",
      );
      return;
    }
    if (
      authIntent === "register" &&
      accountPassword &&
      accountPassword.length < 8
    ) {
      setError(
        "Account password must be at least 8 characters when creating password login.",
      );
      return;
    }
    if (
      authIntent === "signin" &&
      linkPasswordMode &&
      linkPassword.length < 6
    ) {
      setError(
        "Enter your PRAAMAN account password (min 6 characters) to sync your Firestore profile.",
      );
      return;
    }

    setBusy(true);
    try {
      const targetEmail = otpRecord.email;
      const citizenName = fullName.trim();
      const maskedId = cleanAadhaar
        ? maskAadhaar(cleanAadhaar)
        : digiHandleIsAadhaar
          ? maskAadhaar(cleanHandle)
          : undefined;
      const authLabel = isAadhaar
        ? `UIDAI Aadhaar Live OTP (${authIntent === "register" ? "Registered" : "Signed In"})`
        : `DigiLocker MeriPehchaan Live OTP (${authIntent === "register" ? "Registered" : "Signed In"})`;

      let uid = null;

      if (authIntent === "register" && accountPassword.length >= 8) {
        const regCred = await createUserWithEmailAndPassword(
          auth,
          targetEmail,
          accountPassword,
        );
        await updateProfile(regCred.user, { displayName: citizenName });
        uid = regCred.user.uid;
      } else if (authIntent === "signin" && linkPasswordMode) {
        const cred = await loginWithFirebase(
          targetEmail,
          linkPassword,
          "citizen",
        );
        uid = cred?.user?.uid || null;
      } else {
        try {
          const anonCred = await signInAnonymously(auth);
          await updateProfile(anonCred.user, { displayName: citizenName });
          uid = anonCred.user.uid;
        } catch {
          // If Firebase Anonymous Auth is disabled in Console, fall back to verified EmailJS session
          uid = null;
        }
      }

      const provisionalUid =
        uid || `cit-${targetEmail.replace(/[^a-z0-9]/g, "").slice(0, 16)}`;
      const eSign = await generateEsignAttestation({
        uid: provisionalUid,
        provider: isAadhaar
          ? "UIDAI Aadhaar e-Sign"
          : "DigiLocker MeriPehchaan e-Sign",
        name: citizenName,
        docMask: maskedId || digiHandle.trim() || targetEmail,
      });

      const finalSession = onSuccessLogin({
        ...(uid ? { uid } : {}),
        name: citizenName,
        email: targetEmail,
        aadhaarMask: maskedId,
        eSign,
        authMethod: authLabel,
        designation: isAadhaar
          ? "Verified Resident · Aadhaar Live e-KYC"
          : "Verified Resident · DigiLocker SSO",
        badgeId: isAadhaar
          ? `UIDAI-${cleanAadhaar.slice(-4)}`
          : `DL-${eSign.nonce.slice(0, 6).toUpperCase()}`,
      });

      const resolvedUid = uid || finalSession.uid;
      const docScopeList = [
        consents.eaadhaar && "e-Aadhaar XML",
        consents.pan && "PAN Verification Record",
        consents.income && "Income / Domicile Certificate",
      ].filter(Boolean);

      try {
        const existingProfile = await backend.loadProfile(resolvedUid);
        await backend.saveProfile(
          resolvedUid,
          {
            ...(existingProfile || {}),
            basic: {
              ...(existingProfile?.basic || {}),
              fullName: citizenName,
              nameAsPerId: citizenName,
              email: targetEmail,
              emailVerified: true,
            },
            identity: {
              ...(existingProfile?.identity || {}),
              docType: isAadhaar
                ? "Aadhaar"
                : existingProfile?.identity?.docType || "Aadhaar",
              docNumber:
                cleanAadhaar ||
                cleanHandle ||
                existingProfile?.identity?.docNumber ||
                "",
              verified: true,
              verifiedAt: nowIso(),
              provider: authLabel,
              eSignSignature: eSign.signature,
            },
            ...(isAadhaar
              ? {}
              : {
                  digilocker: {
                    connected: true,
                    id: digiHandle.trim() || targetEmail,
                    sharedDocs: docScopeList,
                    verifiedAt: nowIso(),
                    eSignSignature: eSign.signature,
                  },
                }),
          },
          {
            authMethod: authLabel,
            aadhaarMask: maskedId || "",
            name: citizenName,
            email: targetEmail,
            role: "citizen",
          },
        );
        await backend.logEvent(resolvedUid, {
          type: "otp-verified",
          title: `${isAadhaar ? "Aadhaar e-KYC" : "DigiLocker SSO"} ${authIntent === "register" ? "Registration" : "Sign-In"} & e-Sign Verified`,
          body: `Live OTP & SHA-256 e-Sign (${eSign.signature.slice(0, 12)}…) verified via ${targetEmail}${docScopeList.length && !isAadhaar ? ` (${docScopeList.join(", ")})` : ""}.`,
          tone: "green",
        });
      } catch (profileErr) {
        console.warn("Non-blocking profile persistence note:", profileErr);
      }

      onClose(true);
    } catch (ex) {
      setError(
        ex?.message
          ? ex.message.replace("Firebase: ", "")
          : "Authentication failed.",
      );
    } finally {
      setBusy(false);
    }
  };

  const mins = String(Math.floor(expiresInSec / 60)).padStart(2, "0");
  const secs = String(expiresInSec % 60).padStart(2, "0");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="federated-auth-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onPointerDown={(e) => {
        backdropDownRef.current = e.target === e.currentTarget;
      }}
      onPointerUp={(e) => {
        if (backdropDownRef.current && e.target === e.currentTarget)
          onClose(false);
        backdropDownRef.current = false;
      }}
    >
      <div className="w-full max-w-[460px] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl dark:border-white/15 dark:bg-[#0f1624]">
        {/* Header Banner */}
        <div
          className={`flex items-center justify-between gap-3 px-6 py-4 text-white ${
            isAadhaar
              ? "bg-gradient-to-r from-[#0b2247] via-[#133266] to-[#1e3a8a]"
              : "bg-gradient-to-r from-[#312e81] via-[#4338ca] to-[#4f46e5]"
          }`}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
              {isAadhaar ? (
                <svg
                  viewBox="0 0 36 28"
                  className="h-6 w-7"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M6 16a12 12 0 0 1 24 0"
                    stroke="#F59E0B"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M9.5 16a8.5 8.5 0 0 1 17 0"
                    stroke="#DC2626"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M13 16a5 5 0 0 1 10 0"
                    stroke="#DC2626"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                  <circle cx="18" cy="15.5" r="2" fill="#F59E0B" />
                  <text
                    x="18"
                    y="25"
                    textAnchor="middle"
                    fontSize="5.8"
                    fontWeight="700"
                    fill="#B91C1C"
                    fontFamily="sans-serif"
                  >
                    AADHAAR
                  </text>
                </svg>
              ) : (
                <svg
                  viewBox="0 0 28 24"
                  className="h-6 w-6"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M7.5 19.5h13a4.5 4.5 0 0 0 .8-8.93A6.5 6.5 0 0 0 8.8 8.3 5 5 0 0 0 7.5 19.5Z"
                    fill="#4F46E5"
                  />
                  <path d="M10.5 11.5h7v5.5h-7z" rx="1" fill="#FFFFFF" />
                  <circle cx="14" cy="14.2" r="1.2" fill="#4F46E5" />
                </svg>
              )}
            </span>
            <div>
              <h2
                id="federated-auth-title"
                className="text-[16px] font-bold leading-tight"
              >
                {authIntent === "register"
                  ? isAadhaar
                    ? "Register & e-Sign with Aadhaar"
                    : "Register & e-Sign with DigiLocker"
                  : isAadhaar
                    ? "Sign in with Aadhaar (UIDAI e-KYC)"
                    : "Sign in with DigiLocker (MeriPehchaan)"}
              </h2>
              <p className="text-[11.5px] text-white/80">
                {isAadhaar
                  ? "Real-time Verhoeff validation, Email OTP & SHA-256 e-Sign"
                  : "Real-time federated OTP, Security PIN & DPDP Consent"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onClose(false)}
            aria-label="Close authentication modal"
            className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="p-6">
          {/* Sign In vs Register Switch */}
          <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-white/10 dark:bg-white/5">
            <button
              type="button"
              onClick={() => {
                setAuthIntent("signin");
                setError("");
              }}
              className={`rounded-lg py-1.5 text-[12.5px] font-bold transition cursor-pointer ${
                authIntent === "signin"
                  ? "bg-white text-slate-900 shadow-2xs dark:bg-[#1e293b] dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthIntent("register");
                setError("");
              }}
              className={`rounded-lg py-1.5 text-[12.5px] font-bold transition cursor-pointer ${
                authIntent === "register"
                  ? "bg-white text-slate-900 shadow-2xs dark:bg-[#1e293b] dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              Register New Account
            </button>
          </div>

          {step === "input" ? (
            <div className="space-y-4">
              {isAadhaar ? (
                <div>
                  <label
                    htmlFor="fed-aadhaar"
                    className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300"
                  >
                    12-Digit Aadhaar Number
                  </label>
                  <input
                    id="fed-aadhaar"
                    type="text"
                    inputMode="numeric"
                    maxLength={14}
                    value={aadhaar}
                    onChange={(e) => {
                      setAadhaar(formatAadhaarGroups(e.target.value));
                      setError("");
                    }}
                    placeholder="XXXX XXXX XXXX"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-[15px] font-semibold tracking-wider text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white"
                  />
                  {aadhaarComplete && (
                    <p
                      className={`mt-1.5 inline-flex items-center gap-1 text-[11.5px] font-semibold ${
                        aadhaarValid
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {aadhaarValid ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Valid UIDAI
                          Verhoeff Checksum
                        </>
                      ) : (
                        "Invalid Aadhaar number — UIDAI Verhoeff checksum mismatch"
                      )}
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="fed-dl-id"
                    className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300"
                  >
                    DigiLocker ID / Aadhaar Number (Optional)
                  </label>
                  <input
                    id="fed-dl-id"
                    type="text"
                    value={digiHandle}
                    onChange={(e) => {
                      setDigiHandle(e.target.value);
                      setError("");
                    }}
                    placeholder="e.g. username@digilocker or 12-digit Aadhaar"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[13.5px] text-slate-900 outline-none focus:border-indigo-600 focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="fed-name"
                  className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300"
                >
                  Full Name {isAadhaar ? "(as on Aadhaar)" : "(Citizen Name)"}
                </label>
                <input
                  id="fed-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setError("");
                  }}
                  placeholder="Enter your full legal name"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[13.5px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="fed-email"
                  className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300"
                >
                  Registered Email Address (for live 6-digit OTP)
                </label>
                <input
                  id="fed-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError("");
                  }}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[13.5px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white"
                />
              </div>

              {authIntent === "register" && (
                <div>
                  <label
                    htmlFor="fed-pass"
                    className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Set Account Password{" "}
                    <span className="font-normal text-slate-400">
                      (optional, min 8 chars for password sign-in)
                    </span>
                  </label>
                  <input
                    id="fed-pass"
                    type="password"
                    minLength={8}
                    value={accountPassword}
                    onChange={(e) => {
                      setAccountPassword(e.target.value);
                      setError("");
                    }}
                    placeholder="Leave blank for passwordless OTP + e-Sign"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[13.5px] text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white"
                  />
                </div>
              )}

              {error && (
                <p
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                  role="alert"
                >
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => onClose(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-[13px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/15 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={dispatchRealOtp}
                  className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-sm disabled:opacity-60 cursor-pointer ${
                    isAadhaar
                      ? "bg-[#0b2247] hover:bg-[#152e5c]"
                      : "bg-indigo-600 hover:bg-indigo-500"
                  }`}
                >
                  {busy
                    ? "Dispatching OTP…"
                    : isAadhaar
                      ? "Send Live Aadhaar OTP"
                      : "Send DigiLocker OTP"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={verifyAndCompleteSignIn} className="space-y-4">
              {statusNote && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12.5px] font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200">
                  {statusNote}
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="fed-otp"
                    className="text-[12.5px] font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Enter 6-Digit Live OTP
                  </label>
                  <span className="inline-flex items-center gap-1 font-mono text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                    <Clock className="h-3.5 w-3.5" /> {mins}:{secs}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="fed-otp"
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
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-center font-mono text-[18px] font-bold tracking-[0.45em] text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={resendInSec > 0 || busy}
                    onClick={dispatchRealOtp}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-300 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {resendInSec > 0 ? `${resendInSec}s` : "Resend"}
                  </button>
                </div>
              </div>

              {!isAadhaar && (
                <>
                  <div>
                    <label
                      htmlFor="fed-dl-pin"
                      className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300"
                    >
                      6-Digit DigiLocker Security PIN
                    </label>
                    <input
                      id="fed-dl-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={digiPin}
                      onChange={(e) => {
                        setDigiPin(
                          e.target.value.replace(/\D/g, "").slice(0, 6),
                        );
                        setError("");
                      }}
                      placeholder="Enter your 6-digit Security PIN"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-[14px] tracking-[0.3em] text-slate-900 outline-none focus:border-indigo-600 focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white"
                    />
                  </div>

                  <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3 dark:border-indigo-500/30 dark:bg-indigo-500/10">
                    <p className="mb-2 text-[11.5px] font-bold text-indigo-900 dark:text-indigo-200">
                      Consent to share issued DigiLocker records with PRAAMAN:
                    </p>
                    <div className="space-y-1.5 text-[12.5px] text-slate-700 dark:text-slate-300">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={consents.eaadhaar}
                          disabled
                          className="rounded"
                        />
                        e-Aadhaar XML &amp; Profile Photo{" "}
                        <span className="text-[11px] text-slate-400">
                          (Required)
                        </span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={consents.pan}
                          onChange={(e) =>
                            setConsents((c) => ({
                              ...c,
                              pan: e.target.checked,
                            }))
                          }
                          className="rounded"
                        />
                        PAN Verification Record
                      </label>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={consents.income}
                          onChange={(e) =>
                            setConsents((c) => ({
                              ...c,
                              income: e.target.checked,
                            }))
                          }
                          className="rounded"
                        />
                        Income / Domicile Certificate
                      </label>
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-white/10">
                <label className="flex cursor-pointer items-start gap-2 text-[12px] font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={eSignConsent}
                    onChange={(e) => {
                      setESignConsent(e.target.checked);
                      setError("");
                    }}
                    className="mt-0.5 rounded"
                  />
                  <span>
                    Generate cryptographic SHA-256{" "}
                    <strong>e-Sign Attestation</strong> &amp;{" "}
                    {authIntent === "register" ? "register" : "sign in"} via{" "}
                    {isAadhaar ? "UIDAI Aadhaar" : "DigiLocker"}.
                  </span>
                </label>

                {authIntent === "signin" && (
                  <>
                    <label className="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-slate-600 dark:text-slate-400">
                      <input
                        type="checkbox"
                        checked={linkPasswordMode}
                        onChange={(e) => {
                          setLinkPasswordMode(e.target.checked);
                          setError("");
                        }}
                        className="rounded"
                      />
                      Sign into my existing PRAAMAN password account (
                      {otpRecord?.email})
                    </label>

                    {linkPasswordMode && (
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={linkPassword}
                        onChange={(e) => setLinkPassword(e.target.value)}
                        placeholder="Enter existing PRAAMAN account password"
                        className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-[13px] text-slate-900 outline-none focus:border-blue-600 dark:border-white/15 dark:bg-white/5 dark:text-white"
                      />
                    )}
                  </>
                )}
              </div>

              {error && (
                <p
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                  role="alert"
                >
                  {error}
                </p>
              )}

              <div className="flex items-center justify-between gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep("input");
                    setError("");
                  }}
                  className="text-[12.5px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 cursor-pointer"
                >
                  &larr; Edit details
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-sm disabled:opacity-60 cursor-pointer ${
                    isAadhaar
                      ? "bg-emerald-600 hover:bg-emerald-500"
                      : "bg-indigo-600 hover:bg-indigo-500"
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" />
                  {busy
                    ? "Verifying…"
                    : authIntent === "register"
                      ? "Verify, e-Sign & Register"
                      : isAadhaar
                        ? "Verify & Sign In"
                        : "Allow & Sign In"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Login({ initialMode = "signin" }) {
  const {
    isLoggedIn,
    loading: authLoading,
    role: activeAuthRole,
    login,
    register,
    completeVerifiedCitizenLogin,
    setRole: setCtxRole,
  } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState(initialMode);
  // Always begin login selection on Citizen rather than restoring a privileged tab
  const [role, setRole] = useState("citizen");
  const [rememberMe, setRememberMe] = useState(true);
  const [form, setForm] = useState({
    name: "",
    email: "",
    deptCode: "",
    password: "",
  });
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [federatedModal, setFederatedModal] = useState(null); // null | 'aadhaar' | 'digilocker'
  const [prefillAadhaar, setPrefillAadhaar] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const formMountedAtRef = useRef(0);

  const routeForRole = (r) =>
    r === "admin" ? "/admin" : r === "officer" ? "/officer" : "/dashboard";

  // Auto-redirect already authenticated users/officers/admins instead of asking them to login again
  useEffect(() => {
    if (!authLoading && isLoggedIn && !location.search.includes("switch=1")) {
      const fromPath = location.state?.from?.pathname;
      const target =
        fromPath && fromPath !== "/login" && fromPath !== "/register"
          ? fromPath
          : routeForRole(activeAuthRole);
      navigate(target, { replace: true });
    }
  }, [authLoading, isLoggedIn, activeAuthRole, location, navigate]);

  useEffect(() => {
    formMountedAtRef.current = Date.now();
  }, [mode, role]);

  const activeRoleCfg = ROLES.find((r) => r.id === role) || ROLES[0];

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErr("");
    setInfoMessage("");
  };

  const handleRoleChange = (nextRole) => {
    setRole(nextRole);
    if (nextRole === "admin") {
      setMode("signin");
    }
    setBusy(false);
    setCtxRole?.(nextRole);
    setCaptchaResetKey((k) => k + 1);
    setErr("");
    setInfoMessage("");
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setErr("");
    setInfoMessage("");

    const botCheck = checkSubmissionBotSignals({
      honeypotValue: honeypot,
      formMountedAt: formMountedAtRef.current,
    });
    if (botCheck.suspicious) {
      setErr(botCheck.reason);
      return;
    }

    const identifier = form.email.trim();
    const lowerId = identifier.toLowerCase();

    const lockout = getAuthLockoutStatus(lowerId || "global");
    if (lockout.locked) {
      setErr(
        `Too many failed attempts. Sign-in is paused for ${lockout.remainingSec}s to stop automated bots.`,
      );
      return;
    }

    if (!lowerId.includes("@")) {
      if (role === "citizen") {
        const numericDigits = identifier.replace(/\s+/g, "");
        if (/^\d{12}$/.test(numericDigits)) {
          if (!validateAadhaar(numericDigits)) {
            setErr(
              "Invalid 12-digit Aadhaar number — UIDAI Verhoeff checksum failed.",
            );
            return;
          }
          setPrefillAadhaar(numericDigits);
          setFederatedModal("aadhaar");
          return;
        }
        setErr(
          "Enter your registered email address, or sign in via Aadhaar OTP or DigiLocker below.",
        );
        return;
      }
      setErr(
        `Enter your official registered ${role === "admin" ? "Root Custodian" : "@gov.in Officer"} email and password.`,
      );
      return;
    }

    setBusy(true);
    try {
      const challengeCheck = await verifyHumanChallengeToken(
        captchaToken,
        mode,
      );
      if (!challengeCheck.ok) {
        setErr(challengeCheck.error);
        setBusy(false);
        return;
      }

      if (mode === "signup") {
        if (role === "admin") {
          setErr(
            "Security Policy: Administrator accounts cannot be self-registered. Contact a Root Custodian.",
          );
          setBusy(false);
          return;
        }
        const regResult = await register(lowerId, form.password, role, {
          name: form.name.trim(),
          deptCode: form.deptCode.trim(),
        });
        if (regResult?.pendingOfficerApproval) {
          setInfoMessage(
            `Officer onboarding request submitted for ${regResult.email}. An Administrator must verify and approve your credentials before Officer Desk access is granted.`,
          );
          setMode("signin");
          setCaptchaResetKey((k) => k + 1);
          setBusy(false);
          return;
        }
        if (auth.currentUser && form.name.trim()) {
          await updateProfile(auth.currentUser, {
            displayName: form.name.trim(),
          });
          await auth.currentUser.reload();
        }
        clearFailedAuthAttempts(lowerId);
        navigate(routeForRole(role));
      } else {
        await login(lowerId, form.password, role, { rememberMe });
        clearFailedAuthAttempts(lowerId);
        navigate(routeForRole(role));
      }
    } catch (ex) {
      setCaptchaResetKey((k) => k + 1);
      const lockState = recordFailedAuthAttempt(lowerId);
      if (lockState.locked) {
        setErr(
          `Security Guard: Repeated failed attempts detected. Sign-in locked for ${lockState.remainingSec}s.`,
        );
      } else if (
        ex.code === "auth/invalid-credential" ||
        ex.code === "auth/wrong-password" ||
        ex.code === "auth/user-not-found"
      ) {
        setErr(
          `${
            role === "citizen"
              ? "Email or password is incorrect. Check your credentials, use Forgot password, or sign in with Aadhaar / DigiLocker below."
              : "Invalid official credentials. Check your email and password or use Forgot password."
          } (${lockState.attemptsLeft} attempt${lockState.attemptsLeft === 1 ? "" : "s"} remaining)`,
        );
      } else if (ex.code === "auth/email-already-in-use") {
        setErr(
          "An account with this email already exists. Please sign in instead.",
        );
      } else if (ex.code === "auth/too-many-requests") {
        setErr(
          "Too many failed sign-in attempts from this device. Please wait a few minutes and try again.",
        );
      } else if (ex.code === "auth/firebase-app-check-token-is-invalid") {
        setErr(
          "Firebase App Check verification failed. Refresh once or check your Firebase App Check setup.",
        );
      } else {
        setErr(
          ex.message
            ? ex.message.replace("Firebase: ", "")
            : "Authentication failed.",
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    const email = form.email.trim().toLowerCase();
    if (!email || !email.includes("@")) {
      setErr(
        "Enter your registered email address above first, then click Forgot password.",
      );
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setInfoMessage(`Password reset link sent to ${email}. Check your inbox.`);
      setErr("");
    } catch (ex) {
      setErr(ex.message.replace("Firebase: ", ""));
      setInfoMessage("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col lg:flex-row">
      {/* Left Brand & India Gate Panel */}
      <div className="relative hidden flex-1 overflow-hidden bg-[#0a1428] lg:flex lg:flex-col lg:justify-between">
        {/* India Gate Background Image */}
        <img
          src={indiaGovBanner}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-[76%_center] opacity-85"
        />
        {/* Deep Navy Gradient Overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(92deg, #060e1f 0%, #091429 38%, rgba(9, 20, 41, 0.72) 60%, rgba(9, 20, 41, 0.25) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(6, 14, 31, 0.78) 0%, transparent 32%, rgba(6, 14, 31, 0.9) 100%)",
          }}
        />

        {/* Flowing Multi-Strand Tricolor Wave Lines (Bottom-Left) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 800 240"
          className="pointer-events-none absolute bottom-0 left-0 w-full opacity-90"
          fill="none"
        >
          <path
            d="M-60 155 C 140 50, 290 225, 530 130 S 740 185, 860 120"
            stroke="#138808"
            strokeWidth="1.5"
            strokeOpacity="0.85"
          />
          <path
            d="M-60 163 C 145 58, 295 233, 535 138 S 745 193, 865 128"
            stroke="#138808"
            strokeWidth="1.1"
            strokeOpacity="0.6"
          />
          <path
            d="M-60 171 C 150 66, 300 241, 540 146 S 750 201, 870 136"
            stroke="#FF9933"
            strokeWidth="1.6"
            strokeOpacity="0.85"
          />
          <path
            d="M-60 179 C 155 74, 305 249, 545 154 S 755 209, 875 144"
            stroke="#FF9933"
            strokeWidth="1.1"
            strokeOpacity="0.6"
          />
          <path
            d="M-60 187 C 160 82, 310 257, 550 162 S 760 217, 880 152"
            stroke="#FFFFFF"
            strokeWidth="1.2"
            strokeOpacity="0.55"
          />
          <path
            d="M-60 195 C 165 90, 315 265, 555 170 S 765 225, 885 160"
            stroke="#FFFFFF"
            strokeWidth="0.9"
            strokeOpacity="0.35"
          />
          <path
            d="M-60 203 C 170 98, 320 273, 560 178 S 770 233, 890 168"
            stroke="#94A3B8"
            strokeWidth="0.8"
            strokeOpacity="0.25"
          />
        </svg>

        {/* Top Official Ministry + Praaman Header with authentic State Emblem */}
        <div className="relative z-10 flex items-center gap-5 px-10 pt-9">
          <Link
            to="/"
            className="group flex items-center gap-3.5"
            aria-label="Back to Praaman Portal Home"
          >
            <img
              src={indiaEmblem}
              alt="State Emblem of India"
              className="h-12 w-auto shrink-0 object-contain brightness-0 invert opacity-95 transition-transform group-hover:scale-105"
            />
            <div className="leading-tight">
              <p className="text-[12px] font-semibold tracking-tight text-white">
                Ministry of Electronics and
              </p>
              <p className="text-[12px] font-semibold tracking-tight text-white">
                Information Technology
              </p>
              <p className="mt-0.5 text-[10.5px] font-medium text-slate-300">
                Government of India
              </p>
            </div>
          </Link>

          <span className="h-10 w-px bg-white/25" aria-hidden="true" />

          <Link to="/" className="group flex items-center gap-2.5">
            <img
              src={praamanIcon}
              alt="Praaman Portal"
              className="h-10 w-10 object-contain transition-transform group-hover:scale-105"
            />
            <div className="leading-none">
              <span className="block text-[17px] font-extrabold tracking-wide text-white">
                PRAAMAN
              </span>
              <span className="mt-0.5 block text-[10px] font-semibold tracking-[0.28em] text-slate-300">
                PORTAL
              </span>
            </div>
          </Link>
        </div>

        {/* Center Hero Copy & 4 Trust Badges */}
        <div className="relative z-10 my-auto px-10 pb-16 pt-8">
          <div className="mb-5 flex items-center gap-3">
            <div
              className="flex h-1 w-14 overflow-hidden rounded-full"
              aria-hidden="true"
            >
              <span className="flex-1 bg-[#FF9933]" />
              <span className="flex-1 bg-white" />
              <span className="flex-1 bg-[#138808]" />
            </div>
            <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-slate-200 backdrop-blur-md">
              {activeRoleCfg.heroBadge}
            </span>
          </div>

          <h1 className="max-w-[430px] font-display text-[44px] font-bold leading-[1.12] tracking-tight text-white">
            One identity.
            <br />
            Every government
            <br />
            service.
          </h1>

          <p className="mt-5 max-w-[400px] text-[15px] leading-relaxed text-slate-200/90">
            A unified platform to access schemes, track applications and share
            verified data — securely and with your consent.
          </p>

          <div className="mt-8 grid max-w-[440px] grid-cols-2 gap-3 xl:grid-cols-4">
            {TRUST_BADGES.map((badge) => {
              const BadgeIcon = badge.icon;
              return (
                <div
                  key={badge.line1}
                  className="flex flex-col items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] px-2.5 py-3.5 text-center backdrop-blur-md"
                >
                  <BadgeIcon
                    className="mb-2 h-5 w-5 text-slate-200"
                    strokeWidth={1.6}
                  />
                  <span className="text-[11.5px] font-semibold leading-tight text-white">
                    {badge.line1}
                  </span>
                  <span className="text-[11px] leading-tight text-slate-300">
                    {badge.line2}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Sign In / Register Form Panel */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#f8fafc] px-4 py-6 dark:bg-[#090d16] sm:px-8 sm:py-8">
        {/* Subtle Tricolor Wave Lines (Top-Right) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 360 150"
          className="pointer-events-none absolute right-0 top-0 w-72 opacity-60 dark:opacity-35"
          fill="none"
        >
          <path
            d="M40 -10 C 120 75, 220 15, 370 90"
            stroke="#FF9933"
            strokeWidth="1.4"
            strokeOpacity="0.45"
          />
          <path
            d="M60 -10 C 140 85, 235 25, 370 102"
            stroke="#CBD5E1"
            strokeWidth="1.2"
            strokeOpacity="0.6"
          />
          <path
            d="M80 -10 C 160 95, 250 35, 370 114"
            stroke="#138808"
            strokeWidth="1.4"
            strokeOpacity="0.45"
          />
        </svg>

        <div className="relative z-10 w-full max-w-[490px]">
          {/* Mobile Brand Header */}
          <div className="mb-5 flex items-center justify-between lg:hidden">
            <Link to="/" className="flex items-center gap-2.5">
              <img
                src={praamanIcon}
                alt="Praaman Portal"
                className="h-8 w-8 object-contain"
              />
              <span className="text-[15px] font-extrabold tracking-wide text-slate-900 dark:text-white">
                PRAAMAN PORTAL
              </span>
            </Link>
            <img
              src={indiaEmblem}
              alt="State Emblem of India"
              className="h-8 w-auto object-contain dark:brightness-0 dark:invert"
            />
          </div>

          <p className="text-[11.5px] font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
            {activeRoleCfg.eyebrow}
          </p>
          <h2 className="mt-1 text-[24px] sm:text-[32px] font-bold tracking-tight text-slate-900 dark:text-white">
            {mode === "signin"
              ? activeRoleCfg.portalTitle
              : activeRoleCfg.portalRegTitle}
          </h2>
          <p className="mt-1 text-[13.5px] sm:text-[14px] text-slate-500 dark:text-slate-400">
            {activeRoleCfg.portalSub}
          </p>

          {/* 3-Column Role Selector */}
          <div
            className="mt-5 grid grid-cols-3 gap-1.5 sm:gap-2.5"
            role="radiogroup"
            aria-label="Select portal role"
          >
            {ROLES.map((r) => {
              const RoleIcon = r.icon;
              const active = role === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleRoleChange(r.id)}
                  className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-1.5 py-2.5 sm:px-2.5 sm:py-3 text-center transition-all cursor-pointer ${
                    active
                      ? "border-[#0f2447] bg-[#eef3fb] text-[#0b1528] shadow-xs ring-1 ring-[#0f2447]/15 dark:border-blue-400 dark:bg-blue-950/40 dark:text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                  }`}
                >
                  <RoleIcon
                    className={`mb-1 h-4.5 w-4.5 sm:mb-1.5 sm:h-5 sm:w-5 ${active ? "text-[#0f2447] dark:text-blue-300" : "text-slate-500 dark:text-slate-400"}`}
                    strokeWidth={1.75}
                  />
                  <span className="text-[12px] sm:text-[13px] font-bold leading-tight">
                    {r.label}
                  </span>
                  <span className="mt-0.5 hidden min-[380px]:block text-[10px] sm:text-[10.5px] leading-tight text-slate-500 dark:text-slate-400">
                    {r.desc}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Auth Card */}
          <div className="mt-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_6px_30px_rgba(15,23,42,0.05)] dark:border-white/15 dark:bg-[#0f1624]">
            <form onSubmit={submit} className="space-y-4">
              {mode === "signup" && (
                <div>
                  <label
                    htmlFor="bc-name"
                    className="mb-1.5 block text-[13px] font-semibold text-slate-800 dark:text-slate-200"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="bc-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      value={form.name}
                      onChange={set("name")}
                      required
                      placeholder="Enter your full name"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-[14px] text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#1e3a5f] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white dark:focus:border-blue-400 dark:focus:bg-white/10"
                    />
                  </div>
                </div>
              )}

              {role !== "citizen" && mode === "signup" && (
                <div>
                  <label
                    htmlFor="bc-dept"
                    className="mb-1.5 block text-[13px] font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {role === "officer"
                      ? "Ministry / Department Code"
                      : "Custodian Division Code"}
                  </label>
                  <div className="relative">
                    <BadgeCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="bc-dept"
                      name="deptCode"
                      type="text"
                      value={form.deptCode}
                      onChange={set("deptCode")}
                      placeholder={
                        role === "officer"
                          ? "e.g. MEITY-DBT-04"
                          : "e.g. ROOT-KMS-01"
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-[14px] text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#1e3a5f] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white dark:focus:border-blue-400 dark:focus:bg-white/10"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="bc-email"
                  className="mb-1.5 block text-[13px] font-semibold text-slate-800 dark:text-slate-200"
                >
                  {mode === "signin"
                    ? activeRoleCfg.identifierLabel
                    : "Official / Registered Email Address"}
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="bc-email"
                    name="email"
                    type={mode === "signup" ? "email" : "text"}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={form.email}
                    onChange={set("email")}
                    required
                    placeholder={
                      mode === "signin"
                        ? activeRoleCfg.identifierPlaceholder
                        : "you@example.com"
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-[14px] text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#1e3a5f] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white dark:focus:border-blue-400 dark:focus:bg-white/10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="bc-pass"
                  className="mb-1.5 block text-[13px] font-semibold text-slate-800 dark:text-slate-200"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="bc-pass"
                    name="password"
                    type={showPw ? "text" : "password"}
                    autoComplete={
                      mode === "signin" ? "current-password" : "new-password"
                    }
                    value={form.password}
                    onChange={set("password")}
                    required
                    minLength={6}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-11 text-[14px] text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#1e3a5f] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-white dark:focus:border-blue-400 dark:focus:bg-white/10"
                  />
                  <button
                    type="button"
                    aria-pressed={showPw}
                    onClick={() => setShowPw((s) => !s)}
                    aria-label={showPw ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPw ? (
                      <EyeOff className="h-4.5 w-4.5" />
                    ) : (
                      <Eye className="h-4.5 w-4.5" />
                    )}
                  </button>
                </div>
              </div>

              {mode === "signin" && (
                <div className="flex items-center justify-between pt-0.5 text-[13px]">
                  <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#0b1528] focus:ring-[#1e3a5f]"
                    />
                    Remember me
                  </label>
                  <button
                    type="button"
                    onClick={forgot}
                    className="font-semibold text-[#1e40af] hover:underline dark:text-blue-400"
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              {err && (
                <p
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
                  role="alert"
                >
                  {err}
                </p>
              )}

              {infoMessage && (
                <p
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
                  role="status"
                >
                  {infoMessage}
                </p>
              )}

              <RecaptchaWidget
                action={mode}
                honeypotValue={honeypot}
                onHoneypotChange={setHoneypot}
                onToken={setCaptchaToken}
                resetKey={captchaResetKey}
              />

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0b1528] px-4 py-3 text-[14.5px] font-semibold text-white shadow-sm transition-all hover:bg-[#152544] active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer"
              >
                {busy ? (
                  "Please wait…"
                ) : (
                  <>
                    <span>
                      {mode === "signin"
                        ? activeRoleCfg.submitLabel
                        : activeRoleCfg.regSubmitLabel}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {role === "citizen" ? (
              <>
                {/* Divider */}
                <div className="my-5 flex items-center gap-3">
                  <span className="h-px flex-1 bg-slate-200 dark:bg-white/15" />
                  <span className="text-[12px] font-medium text-slate-400">
                    or continue with
                  </span>
                  <span className="h-px flex-1 bg-slate-200 dark:bg-white/15" />
                </div>

                {/* Citizen Federated Auth Buttons */}
                <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPrefillAadhaar("");
                      setFederatedModal("aadhaar");
                    }}
                    className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[12.5px] font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <svg
                      viewBox="0 0 36 28"
                      className="h-5 w-6 shrink-0"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M6 16a12 12 0 0 1 24 0"
                        stroke="#F59E0B"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                      <path
                        d="M9.5 16a8.5 8.5 0 0 1 17 0"
                        stroke="#DC2626"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <path
                        d="M13 16a5 5 0 0 1 10 0"
                        stroke="#DC2626"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                      <circle cx="18" cy="15.5" r="2" fill="#F59E0B" />
                      <text
                        x="18"
                        y="25"
                        textAnchor="middle"
                        fontSize="5.8"
                        fontWeight="700"
                        fill="#B91C1C"
                        fontFamily="sans-serif"
                      >
                        AADHAAR
                      </text>
                    </svg>
                    <span className="truncate">
                      {mode === "signup"
                        ? "Register with Aadhaar"
                        : activeRoleCfg.ssoPrimary}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFederatedModal("digilocker")}
                    className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[12.5px] font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <svg
                      viewBox="0 0 28 24"
                      className="h-5 w-5.5 shrink-0"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M7.5 19.5h13a4.5 4.5 0 0 0 .8-8.93A6.5 6.5 0 0 0 8.8 8.3 5 5 0 0 0 7.5 19.5Z"
                        fill="#4F46E5"
                      />
                      <path d="M10.5 11.5h7v5.5h-7z" rx="1" fill="#FFFFFF" />
                      <circle cx="14" cy="14.2" r="1.2" fill="#4F46E5" />
                    </svg>
                    <span className="truncate">
                      {mode === "signup"
                        ? "Register with DigiLocker"
                        : activeRoleCfg.ssoSecondary}
                    </span>
                  </button>
                </div>
              </>
            ) : (
              <p className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-center text-[12px] text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
                Production Security Active: {activeRoleCfg.label} access
                requires verified credentials.
              </p>
            )}

            {/* Footer Switch between Sign In and Create Account */}
            {role !== "admin" ? (
              <p className="mt-5 text-center text-[13px] text-slate-500 dark:text-slate-400">
                {mode === "signin"
                  ? role === "officer"
                    ? "Need departmental Officer access?"
                    : "New to PRAAMAN PORTAL?"
                  : "Already have an account?"}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === "signin" ? "signup" : "signin");
                    setErr("");
                    setInfoMessage("");
                  }}
                  className="font-bold text-[#1e40af] hover:underline dark:text-blue-400 cursor-pointer"
                >
                  {mode === "signin"
                    ? role === "officer"
                      ? "Request Officer onboarding"
                      : "Create an account"
                    : "Sign In"}
                </button>
              </p>
            ) : (
              <p className="mt-5 text-center text-[12px] font-medium text-slate-400 dark:text-slate-500">
                Root Custodian access is strictly invite-only &amp;
                2FA-protected.
              </p>
            )}
          </div>
        </div>
      </div>

      {federatedModal && (
        <FederatedAuthModal
          provider={federatedModal}
          initialIntent={mode === "signup" ? "register" : "signin"}
          initialAadhaar={prefillAadhaar}
          loginWithFirebase={login}
          onSuccessLogin={completeVerifiedCitizenLogin}
          onClose={(didAuthenticate) => {
            setFederatedModal(null);
            if (didAuthenticate) navigate("/dashboard");
          }}
        />
      )}
    </div>
  );
}
