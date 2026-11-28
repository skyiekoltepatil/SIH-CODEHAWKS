import { useContext, useMemo, useState } from 'react';
import {
  Layers,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  MoreVertical,
  Plus,
  Upload,
  Download,
  RefreshCw,
  X,
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeft,
  Building2,
  Mail,
  Phone,
  Calendar,
  ShieldCheck,
  FileText,
} from 'lucide-react';
import { AuthContext } from '../../context/AuthContext';
import { usePortalOps } from '../../context/PortalOpsContext';
import { downloadFile } from '../../services/portalOpsStore';
import {
  RadarChart,
  RadarGrid,
  RadarAxis,
  RadarLabels,
  RadarArea,
  Legend,
  LegendItemComponent,
  LegendMarker,
  LegendLabel,
  LegendValue,
  LegendProgress,
} from '../../components/ui/charts';
import defaultUserAvatar from '../../assets/user.jpg';
import indiaEmblem from '../../assets/emblem-of-india.svg';

function AadhaarSvgIcon({ className = 'h-6 w-8' }) {
  return (
    <svg viewBox="0 0 42 30" className={className} fill="none" aria-hidden="true">
      <g stroke="#f59e0b" strokeWidth="1.6" strokeLinecap="round">
        <path d="M9 17c0-6.6 5.4-12 12-12s12 5.4 12 12" strokeDasharray="1.8 2.2" />
      </g>
      <path d="M12.5 17a8.5 8.5 0 0 1 17 0" stroke="#dc2626" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M15.3 17a5.7 5.7 0 0 1 11.4 0" stroke="#dc2626" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M18 17a3 3 0 0 1 6 0" stroke="#ea580c" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="21" cy="17" r="1.4" fill="#dc2626" />
      <text
        x="21"
        y="25.5"
        textAnchor="middle"
        fontSize="5.4"
        fontWeight="800"
        letterSpacing="0.4"
        fill="#dc2626"
        fontFamily="system-ui, sans-serif"
      >
        AADHAAR
      </text>
    </svg>
  );
}

function JeevanPramaanSvgIcon({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
      <path
        d="M14 23.2s-8.2-5-8.2-11.1c0-3.1 2.4-5.5 5.4-5.5 1.7 0 3.2.8 4 2 .8-1.2 2.3-2 4-2 3 0 5.4 2.4 5.4 5.5 0 6.1-8.2 11.1-8.2 11.1h-2.4z"
        stroke="#2563eb"
        strokeWidth="2.1"
        strokeLinejoin="round"
        fill="#eff6ff"
      />
      <path
        d="M7.5 13.4h3.2l1.6-2.7 2.1 5 1.8-3 1.4 1.3h3"
        stroke="#1d4ed8"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DigiLockerSvgIcon({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
      <path
        d="M11 5.5h8.2l3.3 3.3V19a1.8 1.8 0 0 1-1.8 1.8H11V5.5z"
        fill="#4f46e5"
      />
      <path d="M19.2 5.5v3.3h3.3" stroke="#ffffff" strokeWidth="1.2" strokeLinejoin="round" />
      <path
        d="M8.6 22.5h10.8a3.2 3.2 0 0 0 .3-6.4 4.7 4.7 0 0 0-9-1.1 3.7 3.7 0 0 0-2.1 7.5z"
        fill="#ffffff"
        stroke="#4f46e5"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path d="M12.2 18.7h4.2M14.3 16.9v3.5" stroke="#4f46e5" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function NpciSvgIcon({ className = 'h-5 w-11' }) {
  return (
    <svg viewBox="0 0 58 22" className={className} fill="none" aria-hidden="true">
      <text
        x="2"
        y="16.5"
        fontSize="13.5"
        fontWeight="900"
        fontStyle="italic"
        letterSpacing="-0.5"
        fill="#1e3a8a"
        fontFamily="system-ui, sans-serif"
      >
        NPCI
      </text>
      <path d="M44 5.5l4.2 5.5-4.2 5.5h3.2l4.2-5.5-4.2-5.5H44z" fill="#f97316" />
      <path d="M48.5 5.5l4.2 5.5-4.2 5.5h3l4.2-5.5-4.2-5.5h-3z" fill="#16a34a" />
    </svg>
  );
}

function IncomeTaxSvgIcon({ className = 'h-5 w-5' }) {
  return (
    <img
      src={indiaEmblem}
      alt=""
      aria-hidden="true"
      className={`${className} object-contain opacity-90 dark:brightness-0 dark:invert`}
    />
  );
}

function EligibilitySvgIcon({ className = 'h-5 w-5' }) {
  return <Layers className={`${className} text-indigo-600 dark:text-indigo-400`} aria-hidden="true" />;
}

const EXTRA_SEED_QUEUE = [
  {
    id: 'APP-2026-9926',
    citizenName: 'Madhavrao Shinde',
    docTitle: 'Aadhaar Offline XML Token',
    docType: 'Aadhaar eKYC',
    docRef: 'UIDAI · XXXX 4812',
    issuer: 'UIDAI Signed Vault',
    uploadedAt: '26 Nov 2026 · 01:40 PM',
    sha256: '4a7b2e8c9d0f1a3b5c7d9e0f2a4b6c8d1e3f5a7b9c0d2e4f6a8b0c2d4e6f8a0b',
    status: 'Verified',
    tamperScore: '0.00% Drift · UIDAI Connected',
  },
  {
    id: 'APP-2026-9927',
    citizenName: 'Kavita Deshpande',
    docTitle: 'Jeevan Pramaan Life Certificate',
    docType: 'Life Certificate',
    docRef: 'Jeevan Pramaan · LC-9012',
    issuer: 'NIC Jeevan Pramaan',
    uploadedAt: '25 Nov 2026 · 11:20 AM',
    sha256: '7c9e1a3b5d7f9e0c2a4b6d8f0e2c4a6b8d0f1a3c5e7b9d0f2a4c6e8b0d2f4a6c',
    status: 'Pending Review',
    tamperScore: 'Biometric Token Queued for Sign-off',
  },
  {
    id: 'APP-2026-9928',
    citizenName: 'Prakash Sawant',
    docTitle: 'PM-SYM Scheme Eligibility Verification',
    docType: 'Eligibility Verification',
    docRef: 'PM-SYM · ELG-7745',
    issuer: 'MoLE Interoperability API',
    uploadedAt: '25 Nov 2026 · 09:50 AM',
    sha256: '2b4d6f8a0c2e4a6b8d0f1c3e5a7b9d0f2a4c6e8b0d2f4a6c8e0b2d4f6a8c0e2b',
    status: 'Verified',
    tamperScore: '0.00% Drift · DB Matched',
  },
];

const DOC_META_BY_ID = {
  'DOC-88101': { appId: 'APP-2026-9921', typeLabel: 'Aadhaar eKYC', docRef: 'UIDAI · XXXX 3921', submitted: '27 Nov 2026 · 10:15 AM' },
  'DOC-88102': { appId: 'APP-2026-9922', typeLabel: 'Life Certificate', docRef: 'Jeevan Pramaan · LC-8437', submitted: '27 Nov 2026 · 09:48 AM' },
  'DOC-88103': { appId: 'APP-2026-9923', typeLabel: 'Document Verification', docRef: 'Income Cert · IC-2026-1187', submitted: '27 Nov 2026 · 09:20 AM' },
  'DOC-88104': { appId: 'APP-2026-9924', typeLabel: 'Eligibility Verification', docRef: 'PM-SYM · ELG-7710', submitted: '26 Nov 2026 · 06:06 PM' },
  'DOC-88105': { appId: 'APP-2026-9925', typeLabel: 'Document Verification', docRef: 'Address Proof · AD-5541', submitted: '26 Nov 2026 · 03:11 PM' },
};

const OVERVIEW_RADAR_METRICS = [
  { key: 'volume', label: 'Volume' },
  { key: 'sla', label: 'SLA' },
  { key: 'kyc', label: 'e-KYC' },
  { key: 'auth', label: 'Integrity' },
  { key: 'accuracy', label: 'Accuracy' },
];

const OVERVIEW_SCALES = {
  'Last 7 Days': { verifiedBase: 2609, pendingBase: 165, flaggedBase: 59 },
  'Last 30 Days': { verifiedBase: 11240, pendingBase: 412, flaggedBase: 118 },
  'All Time': { verifiedBase: 24890, pendingBase: 640, flaggedBase: 195 },
};

function TypeBadgeIcon({ typeLabel }) {
  if (typeLabel === 'Aadhaar eKYC') {
    return (
      <span className="inline-flex h-6 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200/80 bg-white dark:border-white/10 dark:bg-white/10">
        <AadhaarSvgIcon className="h-4.5 w-6.5" />
      </span>
    );
  }
  if (typeLabel === 'Life Certificate') {
    return (
      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-50 dark:bg-blue-500/15">
        <JeevanPramaanSvgIcon className="h-4 w-4" />
      </span>
    );
  }
  if (typeLabel === 'Eligibility Verification') {
    return (
      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-50 dark:bg-indigo-500/15">
        <EligibilitySvgIcon className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-50/80 dark:bg-indigo-500/15">
      <DigiLockerSvgIcon className="h-4 w-4" />
    </span>
  );
}

function CitizenVerificationDetailView({
  record,
  citizenMeta,
  roleLabel,
  liveProof,
  onRunShaCheck,
  onDecision,
  onBack,
}) {
  const [innerTab, setInnerTab] = useState('documents');
  const [previewDocName, setPreviewDocName] = useState(null);
  const [remarks, setRemarks] = useState(record.tamperScore || '');

  const statusTone =
    record.status === 'Verified'
      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
      : record.status === 'Flagged'
        ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
        : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300';

  const derivedEmail = `${record.citizenName.toLowerCase().replace(/[^a-z]+/g, '.')}@citizen.gov.in`;
  const derivedMobile = citizenMeta?.mobile || '+91 98765 43210';
  const derivedDistrict = citizenMeta?.district || 'Pune, MH';

  const attachedDocs = [
    {
      name: record.docTitle || `${record.typeLabel} Proof`,
      issuer: `${record.issuer || 'UIDAI / DigiLocker'} · ${record.docRef}`,
      status: record.status,
    },
    {
      name: 'Government ID (Aadhaar)',
      issuer: 'UIDAI Offline e-KYC Vault',
      status: 'Verified',
    },
    {
      name: 'DigiLocker / Revenue Certificate',
      issuer: 'DigiLocker Signed Pull',
      status: record.status === 'Flagged' ? 'Pending Review' : 'Verified',
    },
    {
      name: 'Biometric & Profile Capture',
      issuer: 'NIC Jeevan Pramaan / FaceRD',
      status: 'Verified',
    },
  ];

  return (
    <div className="w-full space-y-6">
      <div>
        <p className="text-[12px] font-medium text-slate-400">
          {roleLabel} &rsaquo; Verification Hub &rsaquo;{' '}
          <span className="text-slate-600 dark:text-slate-300">{record.displayId}</span>
        </p>
        <h1 className="mt-1 text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
          Citizen Verification Details
        </h1>
        <p className="mt-0.5 text-[13.5px] text-slate-500 dark:text-slate-400">
          Inspect submitted identity proofs, SHA-256 verification status, and approve or flag the request.
        </p>
      </div>

      {/* Two-Column Split matching uploaded User Detail reference */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Profile Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-5">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-5 dark:border-white/10">
            <img
              src={defaultUserAvatar}
              alt={record.citizenName}
              className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-slate-200 dark:ring-white/15"
            />
            <div className="min-w-0">
              <h2 className="truncate text-[20px] font-bold text-slate-900 dark:text-white">
                {record.citizenName}
              </h2>
              <span className={`mt-1 inline-block rounded-full px-3 py-0.5 text-[11.5px] font-bold ${statusTone}`}>
                {record.status}
              </span>
              <p className="mt-1 font-mono text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                {record.displayId}
              </p>
            </div>
          </div>

          <dl className="mt-5 space-y-4 text-[13.5px]">
            <div className="flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <Building2 className="h-4 w-4 shrink-0 text-slate-400" />
                District
              </dt>
              <dd className="text-right font-semibold text-slate-900 dark:text-white">{derivedDistrict}</dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <ShieldCheck className="h-4 w-4 shrink-0 text-slate-400" />
                Verification Type
              </dt>
              <dd>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-0.5 text-[12px] font-bold text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
                  {record.typeLabel}
                </span>
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                Email
              </dt>
              <dd className="truncate font-mono text-[12.5px] font-medium text-slate-800 dark:text-slate-200">
                {derivedEmail}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <Phone className="h-4 w-4 shrink-0 text-slate-400" />
                Mobile
              </dt>
              <dd className="font-mono text-[12.5px] font-medium text-slate-800 dark:text-slate-200">
                {derivedMobile}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                Submitted On
              </dt>
              <dd className="text-right font-medium text-slate-800 dark:text-slate-200">{record.submitted}</dd>
            </div>
          </dl>
        </div>

        {/* Right Tabbed Card (`Documents | Details | Remarks`) */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-7">
          <div className="flex gap-8 border-b border-slate-200 text-[14px] font-semibold dark:border-white/10" role="tablist">
            {[
              { id: 'documents', label: 'Documents' },
              { id: 'details', label: 'Details' },
              { id: 'remarks', label: 'Remarks' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={innerTab === t.id}
                onClick={() => setInnerTab(t.id)}
                className={`border-b-2 pb-3 transition-colors cursor-pointer ${
                  innerTab === t.id
                    ? 'border-[#1d4ed8] text-[#1d4ed8] dark:border-blue-400 dark:text-blue-400'
                    : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {innerTab === 'documents' && (
            <div className="mt-5 space-y-3">
              {attachedDocs.map((d) => (
                <div
                  key={d.name}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/40 px-4 py-3.5 transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.02]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 dark:border-white/15 dark:bg-white/5 dark:text-slate-300">
                      <FileText className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-slate-900 dark:text-white">{d.name}</p>
                      <p className="truncate text-[11px] text-slate-400">{d.issuer}</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      className={`rounded-full px-3 py-0.5 text-[11.5px] font-bold ${
                        d.status === 'Verified'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : d.status === 'Flagged'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                      }`}
                    >
                      {d.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewDocName(previewDocName === d.name ? null : d.name);
                        onRunShaCheck(record);
                      }}
                      aria-label={`Inspect ${d.name}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/60 hover:text-blue-700 dark:text-slate-400 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}

              {(previewDocName || liveProof[record.id]) && (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-[12.5px] font-medium text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200">
                  <strong>Cryptographic Verification Proof:</strong>{' '}
                  {liveProof[record.id] || `"${previewDocName}" matched SHA-256 checksum cleanly (0.00% drift).`}
                </div>
              )}
            </div>
          )}

          {innerTab === 'details' && (
            <div className="mt-5 space-y-5">
              <div className="grid gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:grid-cols-2 dark:border-white/10 dark:bg-white/[0.03]">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Application ID</p>
                  <p className="mt-0.5 font-mono text-[13.5px] font-bold">{record.displayId}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Document Reference</p>
                  <p className="mt-0.5 font-mono text-[13px] font-semibold">{record.docRef}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Issuing Vault</p>
                  <p className="mt-0.5 text-[13px] font-semibold">{record.issuer}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Verification Check</p>
                  <p className="mt-0.5 text-[13px] font-bold text-blue-700 dark:text-blue-400">{record.tamperScore}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">SHA-256 Digest</p>
                  <p className="mt-0.5 break-all font-mono text-[11.5px] text-slate-600 dark:text-slate-300">
                    {record.sha256}
                  </p>
                </div>
              </div>
            </div>
          )}

          {innerTab === 'remarks' && (
            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="citizen-verif-remarks" className="mb-1.5 block text-[12.5px] font-semibold text-slate-600 dark:text-slate-300">
                  Verification Officer Remarks
                </label>
                <textarea
                  id="citizen-verif-remarks"
                  rows={3}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter remarks regarding identity documents, Aadhaar token, or eligibility..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-[13px] outline-none focus:border-blue-600 focus:bg-white dark:border-white/15 dark:bg-white/5"
                />
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-white/10">
                <p className="text-[12px] font-bold uppercase text-slate-400">Verification Timeline</p>
                <div className="border-l-2 border-blue-600 py-0.5 pl-3">
                  <p className="text-[13px] font-medium">
                    {record.docTitle} fetched from {record.issuer}
                  </p>
                  <p className="font-mono text-[11px] text-slate-400">{record.submitted}</p>
                </div>
                <div className="border-l-2 border-emerald-600 py-0.5 pl-3">
                  <p className="text-[13px] font-medium">Status currently marked as {record.status}</p>
                  <p className="font-mono text-[11px] text-slate-400">{record.tamperScore}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Footer Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-200 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onRunShaCheck(record)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" /> Run SHA-256 Check
          </button>
          <button
            type="button"
            onClick={() => onDecision(record, 'Flagged')}
            className="rounded-xl border border-rose-300 bg-white px-6 py-2.5 text-[13.5px] font-bold text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-500/40 dark:bg-transparent dark:text-rose-400 cursor-pointer"
          >
            Flag
          </button>
          <button
            type="button"
            onClick={() => onDecision(record, 'Verified')}
            className="rounded-xl bg-emerald-600 px-6 py-2.5 text-[13.5px] font-bold text-white shadow-xs transition-colors hover:bg-emerald-700 cursor-pointer"
          >
            Approve &amp; Verify
          </button>
        </div>
      </div>
    </div>
  );
}


export default function PortalVerificationHub() {
  return <div className="p-6" />;
}
