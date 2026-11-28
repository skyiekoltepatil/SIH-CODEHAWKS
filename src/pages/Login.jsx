import { useContext, useEffect, useRef, useState } from 'react';
import { AuthContext, DEMO_ACCESS_ENABLED, ROLE_PRESETS } from '../context/AuthContext';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { updateProfile, sendPasswordResetEmail, signInAnonymously } from 'firebase/auth';
import { auth } from '../firebase';
import backend, { validateAadhaar, validateEmail, maskAadhaar, nowIso } from '../services/bharatBackend';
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
  KeyRound,
  Sparkles,
  BadgeCheck,
  CheckCircle2,
  Clock,
  RefreshCw,
  X,
} from 'lucide-react';
import indiaGovBanner from '../assets/india_gov_banner.jpg';
import praamanIcon from '../assets/Praamanprotallogo.svg';
import indiaEmblem from '../assets/emblem-of-india.svg';

const ROLES = [
  {
    id: 'citizen',
    label: 'Citizen',
    desc: 'Access services & schemes',
    icon: Users,
    portalTitle: 'Citizen Sign In',
    portalRegTitle: 'Create Citizen Account',
    portalSub: 'Choose your role and access your dashboard',
    eyebrow: 'PRAAMAN PORTAL',
    identifierLabel: 'Registered Email Address / 12-Digit Aadhaar',
    identifierPlaceholder: 'Enter your email or 12-digit Aadhaar number',
    submitLabel: 'Sign In',
    regSubmitLabel: 'Create Citizen Account',
    demoActionLabel: null,
    targetRoute: '/dashboard',
    ssoPrimary: 'Sign in with Aadhaar',
    ssoSecondary: 'Sign in with DigiLocker',
    heroBadge: 'Citizen Identity & DBT Services',
  },
  {
    id: 'officer',
    label: 'Officer',
    desc: 'For department officials',
    icon: Briefcase,
    portalTitle: 'Officer Desk Sign In',
    portalRegTitle: 'Officer Portal Onboarding',
    portalSub: 'Departmental verification, e-KYC review & DBT authorization',
    eyebrow: 'PRAAMAN OFFICER WORKBENCH',
    identifierLabel: 'Officer ID / Official @gov.in Email',
    identifierPlaceholder: 'e.g. r.kulkarni@meity.gov.in or OFF-MEITY-2048',
    submitLabel: 'Sign In to Officer Desk',
    regSubmitLabel: 'Request Officer Credentials',
    demoActionLabel: 'Instant Officer Workspace',
    targetRoute: '/officer',
    ssoPrimary: 'NIC Parichay SSO',
    ssoSecondary: 'DSC Hardware Token',
    heroBadge: 'Departmental Verification Command',
  },
  {
    id: 'admin',
    label: 'Admin',
    desc: 'System administration',
    icon: Shield,
    portalTitle: 'Admin Control Sign In',
    portalRegTitle: 'Provision Root Custodian',
    portalSub: 'Infrastructure control plane, KMS Vault, RBAC & DPDP governance',
    eyebrow: 'PRAAMAN ADMIN CORE',
    identifierLabel: 'Admin Root ID / Security Email',
    identifierPlaceholder: 'e.g. root.security@praaman.gov.in or ADM-ROOT-0001',
    submitLabel: 'Sign In to Admin Console',
    regSubmitLabel: 'Register Admin Identity',
    demoActionLabel: 'Instant Admin Control Plane',
    targetRoute: '/admin',
    ssoPrimary: 'FIDO2 Passkey Auth',
    ssoSecondary: 'HSM Vault Gateway',
    heroBadge: 'National Middleware Control Plane',
  },
];

const TRUST_BADGES = [
  { icon: Fingerprint, line1: 'Aadhaar', line2: 'e-KYC' },
  { icon: Layers, line1: 'DPDP', line2: 'Compliant' },
  { icon: ShieldCheck, line1: 'AES-256', line2: 'Encrypted' },
  { icon: Lock, line1: 'Verified', line2: '& Secure' },
];


export default function Login({ initialMode = 'signin' }) {
  const { login, register } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState(() => location.state?.suggestedRole || 'citizen');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const activeRoleCfg = ROLES.find((r) => r.id === role) || ROLES[0];
  const submit = async (e) => {
    e.preventDefault();
    try {
      if (mode === 'signup') await register(form.email.trim(), form.password, role);
      else await login(form.email.trim(), form.password, role);
      navigate(activeRoleCfg.targetRoute);
    } catch (ex) {
      setErr(ex.message);
    }
  };
  return (
    <div className="flex min-h-screen w-full flex-col lg:flex-row">
      <div className="relative hidden flex-1 bg-[#0a1428] lg:flex lg:flex-col lg:justify-between">
        <img src={indiaGovBanner} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-80" />
        <div className="relative z-10 flex items-center gap-4 px-10 pt-9 text-white">
          <img src={indiaEmblem} alt="State Emblem of India" className="h-12 w-auto invert" />
          <img src={praamanIcon} alt="Praaman Portal" className="h-10 w-10" />
        </div>
        <div className="relative z-10 px-10 pb-16">
          <h1 className="font-display text-[42px] font-bold text-white">One identity. Every government service.</h1>
          <div className="mt-6 grid max-w-[440px] grid-cols-4 gap-3">
            {TRUST_BADGES.map((b) => (
              <div key={b.line1} className="rounded-xl border border-white/15 bg-white/10 p-3 text-center text-xs text-white">
                {b.line1} {b.line2}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-1 items-center justify-center bg-[#f8fafc] p-8 dark:bg-[#090d16]">
        <form onSubmit={submit} className="w-full max-w-[440px] space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-2xl font-bold">{mode === 'signin' ? activeRoleCfg.portalTitle : activeRoleCfg.portalRegTitle}</h2>
          <div className="grid grid-cols-3 gap-2">
            {ROLES.map((r) => (
              <button key={r.id} type="button" onClick={() => setRole(r.id)} className="rounded-xl border p-2 text-xs font-bold">
                {r.label}
              </button>
            ))}
          </div>
          {err && <p className="text-xs text-red-600">{err}</p>}
          <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="w-full rounded-xl border p-2.5" required />
          <input type="password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} className="w-full rounded-xl border p-2.5" required />
          <button type="submit" className="w-full rounded-xl bg-[#0b1528] py-2.5 text-sm font-semibold text-white">
            {mode === 'signin' ? activeRoleCfg.submitLabel : activeRoleCfg.regSubmitLabel}
          </button>
          <button type="button" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')} className="text-xs text-blue-600">
            {mode === 'signin' ? 'Create an account' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
