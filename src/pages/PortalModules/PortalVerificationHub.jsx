import { useContext, useMemo, useState } from "react";
import CustomSelect from "../../components/CustomSelect";
import {
  Layers,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Search,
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
} from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { usePortalOps } from "../../context/PortalOpsContext";
import { downloadFile } from "../../services/portalOpsStore";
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
} from "../../components/ui/charts";
import { UserAvatar } from "../../utils/userAvatar.jsx";
import indiaEmblem from "../../assets/emblem-of-india.svg";

function AadhaarSvgIcon({ className = "h-6 w-8" }) {
  return (
    <svg
      viewBox="0 0 42 30"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <g stroke="#f59e0b" strokeWidth="1.6" strokeLinecap="round">
        <path
          d="M9 17c0-6.6 5.4-12 12-12s12 5.4 12 12"
          strokeDasharray="1.8 2.2"
        />
      </g>
      <path
        d="M12.5 17a8.5 8.5 0 0 1 17 0"
        stroke="#dc2626"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M15.3 17a5.7 5.7 0 0 1 11.4 0"
        stroke="#dc2626"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M18 17a3 3 0 0 1 6 0"
        stroke="#ea580c"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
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

function JeevanPramaanSvgIcon({ className = "h-5 w-5" }) {
  return (
    <svg
      viewBox="0 0 28 28"
      className={className}
      fill="none"
      aria-hidden="true"
    >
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

function DigiLockerSvgIcon({ className = "h-5 w-5" }) {
  return (
    <svg
      viewBox="0 0 28 28"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M11 5.5h8.2l3.3 3.3V19a1.8 1.8 0 0 1-1.8 1.8H11V5.5z"
        fill="#4f46e5"
      />
      <path
        d="M19.2 5.5v3.3h3.3"
        stroke="#ffffff"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M8.6 22.5h10.8a3.2 3.2 0 0 0 .3-6.4 4.7 4.7 0 0 0-9-1.1 3.7 3.7 0 0 0-2.1 7.5z"
        fill="#ffffff"
        stroke="#4f46e5"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M12.2 18.7h4.2M14.3 16.9v3.5"
        stroke="#4f46e5"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function NpciSvgIcon({ className = "h-5 w-11" }) {
  return (
    <svg
      viewBox="0 0 58 22"
      className={className}
      fill="none"
      aria-hidden="true"
    >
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
      <path
        d="M44 5.5l4.2 5.5-4.2 5.5h3.2l4.2-5.5-4.2-5.5H44z"
        fill="#f97316"
      />
      <path
        d="M48.5 5.5l4.2 5.5-4.2 5.5h3l4.2-5.5-4.2-5.5h-3z"
        fill="#16a34a"
      />
    </svg>
  );
}

function IncomeTaxSvgIcon({ className = "h-5 w-5" }) {
  return (
    <img
      src={indiaEmblem}
      alt=""
      aria-hidden="true"
      className={`${className} object-contain opacity-90 dark:brightness-0 dark:invert`}
    />
  );
}

function EligibilitySvgIcon({ className = "h-5 w-5" }) {
  return (
    <Layers
      className={`${className} text-indigo-600 dark:text-indigo-400`}
      aria-hidden="true"
    />
  );
}

const EXTRA_SEED_QUEUE = [
  {
    id: "APP-2026-9926",
    citizenName: "Madhavrao Shinde",
    docTitle: "Aadhaar Offline XML Token",
    docType: "Aadhaar eKYC",
    docRef: "UIDAI · XXXX 4812",
    issuer: "UIDAI Signed Vault",
    uploadedAt: "26 Nov 2026 · 01:40 PM",
    sha256: "4a7b2e8c9d0f1a3b5c7d9e0f2a4b6c8d1e3f5a7b9c0d2e4f6a8b0c2d4e6f8a0b",
    status: "Verified",
    tamperScore: "0.00% Drift · UIDAI Connected",
  },
  {
    id: "APP-2026-9927",
    citizenName: "Kavita Deshpande",
    docTitle: "Jeevan Pramaan Life Certificate",
    docType: "Life Certificate",
    docRef: "Jeevan Pramaan · LC-9012",
    issuer: "NIC Jeevan Pramaan",
    uploadedAt: "25 Nov 2026 · 11:20 AM",
    sha256: "7c9e1a3b5d7f9e0c2a4b6d8f0e2c4a6b8d0f1a3c5e7b9d0f2a4c6e8b0d2f4a6c",
    status: "Pending Review",
    tamperScore: "Biometric Token Queued for Sign-off",
  },
  {
    id: "APP-2026-9928",
    citizenName: "Prakash Sawant",
    docTitle: "PM-SYM Scheme Eligibility Verification",
    docType: "Eligibility Verification",
    docRef: "PM-SYM · ELG-7745",
    issuer: "MoLE Interoperability API",
    uploadedAt: "25 Nov 2026 · 09:50 AM",
    sha256: "2b4d6f8a0c2e4a6b8d0f1c3e5a7b9d0f2a4c6e8b0d2f4a6c8e0b2d4f6a8c0e2b",
    status: "Verified",
    tamperScore: "0.00% Drift · DB Matched",
  },
];

const DOC_META_BY_ID = {
  "DOC-88101": {
    appId: "APP-2026-9921",
    typeLabel: "Aadhaar eKYC",
    docRef: "UIDAI · XXXX 3921",
    submitted: "27 Nov 2026 · 10:15 AM",
  },
  "DOC-88102": {
    appId: "APP-2026-9922",
    typeLabel: "Life Certificate",
    docRef: "Jeevan Pramaan · LC-8437",
    submitted: "27 Nov 2026 · 09:48 AM",
  },
  "DOC-88103": {
    appId: "APP-2026-9923",
    typeLabel: "Document Verification",
    docRef: "Income Cert · IC-2026-1187",
    submitted: "27 Nov 2026 · 09:20 AM",
  },
  "DOC-88104": {
    appId: "APP-2026-9924",
    typeLabel: "Eligibility Verification",
    docRef: "PM-SYM · ELG-7710",
    submitted: "26 Nov 2026 · 06:06 PM",
  },
  "DOC-88105": {
    appId: "APP-2026-9925",
    typeLabel: "Document Verification",
    docRef: "Address Proof · AD-5541",
    submitted: "26 Nov 2026 · 03:11 PM",
  },
};

const OVERVIEW_RADAR_METRICS = [
  { key: "volume", label: "Volume" },
  { key: "sla", label: "SLA" },
  { key: "kyc", label: "e-KYC" },
  { key: "auth", label: "Integrity" },
  { key: "accuracy", label: "Accuracy" },
];

const OVERVIEW_SCALES = {
  "Last 7 Days": { verifiedBase: 2609, pendingBase: 165, flaggedBase: 59 },
  "Last 30 Days": { verifiedBase: 11240, pendingBase: 412, flaggedBase: 118 },
  "All Time": { verifiedBase: 24890, pendingBase: 640, flaggedBase: 195 },
};

function TypeBadgeIcon({ typeLabel }) {
  if (typeLabel === "Aadhaar eKYC") {
    return (
      <span className="inline-flex h-6 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200/80 bg-white dark:border-white/10 dark:bg-white/10">
        <AadhaarSvgIcon className="h-4.5 w-6.5" />
      </span>
    );
  }
  if (typeLabel === "Life Certificate") {
    return (
      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-50 dark:bg-blue-500/15">
        <JeevanPramaanSvgIcon className="h-4 w-4" />
      </span>
    );
  }
  if (typeLabel === "Eligibility Verification") {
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
  const [innerTab, setInnerTab] = useState("documents");
  const [previewDocName, setPreviewDocName] = useState(null);
  const [remarks, setRemarks] = useState(record.tamperScore || "");

  const statusTone =
    record.status === "Verified"
      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
      : record.status === "Flagged"
        ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
        : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300";

  const derivedEmail = `${record.citizenName.toLowerCase().replace(/[^a-z]+/g, ".")}@citizen.gov.in`;
  const derivedMobile = citizenMeta?.mobile || "+91 98765 43210";
  const derivedDistrict = citizenMeta?.district || "Pune, MH";

  const attachedDocs = [
    {
      name: record.docTitle || `${record.typeLabel} Proof`,
      issuer: `${record.issuer || "UIDAI / DigiLocker"} · ${record.docRef}`,
      status: record.status,
    },
    {
      name: "Government ID (Aadhaar)",
      issuer: "UIDAI Offline e-KYC Vault",
      status: "Verified",
    },
    {
      name: "DigiLocker / Revenue Certificate",
      issuer: "DigiLocker Signed Pull",
      status: record.status === "Flagged" ? "Pending Review" : "Verified",
    },
    {
      name: "Biometric & Profile Capture",
      issuer: "NIC Jeevan Pramaan / FaceRD",
      status: "Verified",
    },
  ];

  return (
    <div className="w-full space-y-6">
      <div>
        <p className="text-[12px] font-medium text-slate-400">
          {roleLabel} &rsaquo; Verification Hub &rsaquo;{" "}
          <span className="text-slate-600 dark:text-slate-300">
            {record.displayId}
          </span>
        </p>
        <h1 className="mt-1 text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
          Citizen Verification Details
        </h1>
        <p className="mt-0.5 text-[13.5px] text-slate-500 dark:text-slate-400">
          Inspect submitted identity proofs, SHA-256 verification status, and
          approve or flag the request.
        </p>
      </div>

      {/* Two-Column Split matching uploaded User Detail reference */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Profile Card */}
        <div className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-5">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-5 dark:border-white/10">
            <UserAvatar
              src={record.photoURL}
              name={record.citizenName}
              email={record.email}
              alt={record.citizenName}
              className="h-16 w-16 text-[18px] ring-2 ring-slate-200 dark:ring-white/15"
            />
            <div className="min-w-0">
              <h2 className="truncate text-[20px] font-bold text-slate-900 dark:text-white">
                {record.citizenName}
              </h2>
              <span
                className={`mt-1 inline-block rounded-full px-3 py-0.5 text-[11.5px] font-bold ${statusTone}`}
              >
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
              <dd className="text-right font-semibold text-slate-900 dark:text-white">
                {derivedDistrict}
              </dd>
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
              <dd className="text-right font-medium text-slate-800 dark:text-slate-200">
                {record.submitted}
              </dd>
            </div>
          </dl>
        </div>

        {/* Right Tabbed Card (`Documents | Details | Remarks`) */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-[#0b101d] lg:col-span-7">
          <div
            className="flex gap-8 border-b border-slate-200 text-[14px] font-semibold dark:border-white/10"
            role="tablist"
          >
            {[
              { id: "documents", label: "Documents" },
              { id: "details", label: "Details" },
              { id: "remarks", label: "Remarks" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={innerTab === t.id}
                onClick={() => setInnerTab(t.id)}
                className={`border-b-2 pb-3 transition-colors cursor-pointer ${
                  innerTab === t.id
                    ? "border-[#1d4ed8] text-[#1d4ed8] dark:border-blue-400 dark:text-blue-400"
                    : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {innerTab === "documents" && (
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
                      <p className="truncate text-[13.5px] font-semibold text-slate-900 dark:text-white">
                        {d.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {d.issuer}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      className={`rounded-full px-3 py-0.5 text-[11.5px] font-bold ${
                        d.status === "Verified"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                          : d.status === "Flagged"
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                      }`}
                    >
                      {d.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewDocName(
                          previewDocName === d.name ? null : d.name,
                        );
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
                  <strong>Cryptographic Verification Proof:</strong>{" "}
                  {liveProof[record.id] ||
                    `"${previewDocName}" matched SHA-256 checksum cleanly (0.00% drift).`}
                </div>
              )}
            </div>
          )}

          {innerTab === "details" && (
            <div className="mt-5 space-y-5">
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:grid-cols-2 dark:border-white/10 dark:bg-white/[0.03]">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Application ID
                  </p>
                  <p className="mt-0.5 font-mono text-[13.5px] font-bold">
                    {record.displayId}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Document Reference
                  </p>
                  <p className="mt-0.5 font-mono text-[13px] font-semibold">
                    {record.docRef}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Issuing Vault
                  </p>
                  <p className="mt-0.5 text-[13px] font-semibold">
                    {record.issuer}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Verification Check
                  </p>
                  <p className="mt-0.5 text-[13px] font-bold text-blue-700 dark:text-blue-400">
                    {record.tamperScore}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    SHA-256 Digest
                  </p>
                  <p className="mt-0.5 break-all font-mono text-[11.5px] text-slate-600 dark:text-slate-300">
                    {record.sha256}
                  </p>
                </div>
              </div>
            </div>
          )}

          {innerTab === "remarks" && (
            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="citizen-verif-remarks"
                  className="mb-1.5 block text-[12.5px] font-semibold text-slate-600 dark:text-slate-300"
                >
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
                <p className="text-[12px] font-bold uppercase text-slate-400">
                  Verification Timeline
                </p>
                <div className="border-l-2 border-blue-600 py-0.5 pl-3">
                  <p className="text-[13px] font-medium">
                    {record.docTitle} fetched from {record.issuer}
                  </p>
                  <p className="font-mono text-[11px] text-slate-400">
                    {record.submitted}
                  </p>
                </div>
                <div className="border-l-2 border-emerald-600 py-0.5 pl-3">
                  <p className="text-[13px] font-medium">
                    Status currently marked as {record.status}
                  </p>
                  <p className="font-mono text-[11px] text-slate-400">
                    {record.tamperScore}
                  </p>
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
            onClick={() => onDecision(record, "Flagged")}
            className="rounded-xl border border-rose-300 bg-white px-6 py-2.5 text-[13.5px] font-bold text-rose-600 transition-colors hover:bg-rose-50 dark:border-rose-500/40 dark:bg-transparent dark:text-rose-400 cursor-pointer"
          >
            Flag
          </button>
          <button
            type="button"
            onClick={() => onDecision(record, "Verified")}
            className="rounded-xl bg-emerald-600 px-6 py-2.5 text-[13.5px] font-bold text-white shadow-xs transition-colors hover:bg-emerald-700 cursor-pointer"
          >
            Approve &amp; Verify
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PortalVerificationHub({ roleLabel = "Admin" }) {
  const { user } = useContext(AuthContext);
  const { ops, verifyKycDocument, notify } = usePortalOps();

  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [overviewPeriod, setOverviewPeriod] = useState("Last 7 Days");
  const [hoveredRadarIdx, setHoveredRadarIdx] = useState(null);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [openMenuId, setOpenMenuId] = useState(null);
  const [activeDoc, setActiveDoc] = useState(null);
  const [liveProof, setLiveProof] = useState({});
  const [showNewModal, setShowNewModal] = useState(false);
  const [localAdditions, setLocalAdditions] = useState([]);
  const [extraStatusMap, setExtraStatusMap] = useState({});
  const [newForm, setNewForm] = useState({
    citizenName: "",
    typeLabel: "Aadhaar eKYC",
    docRef: "",
    docTitle: "",
  });

  const actorName = user?.name || roleLabel;

  const unifiedQueue = useMemo(() => {
    const contextRows = ops.kycDocuments.map((d) => {
      const meta = DOC_META_BY_ID[d.id] || {};
      const typeLabel =
        meta.typeLabel ||
        (d.docType === "Aadhaar e-KYC"
          ? "Aadhaar eKYC"
          : d.docType === "Face Verification"
            ? "Eligibility Verification"
            : d.docType || "Document Verification");
      return {
        ...d,
        isContextDoc: true,
        displayId: meta.appId || d.id,
        typeLabel,
        docRef:
          meta.docRef ||
          `${d.issuer || "Vault"} · ${String(d.id || "0000").slice(-4)}`,
        submitted: meta.submitted || d.uploadedAt,
      };
    });

    const extraRows = [...localAdditions, ...EXTRA_SEED_QUEUE].map((item) => ({
      ...item,
      isContextDoc: false,
      displayId: item.id,
      typeLabel: item.docType,
      submitted: item.uploadedAt,
      status: extraStatusMap[item.id] || item.status,
    }));

    return [...contextRows, ...extraRows];
  }, [ops.kycDocuments, localAdditions, extraStatusMap]);

  const counts = useMemo(() => {
    const verifiedLive = unifiedQueue.filter(
      (r) => r.status === "Verified",
    ).length;
    const pendingLive = unifiedQueue.filter(
      (r) => r.status === "Pending Review",
    ).length;
    const flaggedLive = unifiedQueue.filter(
      (r) => r.status === "Flagged",
    ).length;

    const scale =
      OVERVIEW_SCALES[overviewPeriod] || OVERVIEW_SCALES["Last 7 Days"];
    const verified = scale.verifiedBase + verifiedLive;
    const pending = scale.pendingBase + pendingLive;
    const flagged = scale.flaggedBase + flaggedLive;
    const total = verified + pending + flagged;

    return {
      total,
      verified,
      pending,
      flagged,
      verifiedPct: ((verified / total) * 100).toFixed(1),
      pendingPct: ((pending / total) * 100).toFixed(1),
      flaggedPct: ((flagged / total) * 100).toFixed(1),
      kpiTotal: 2832 + unifiedQueue.length,
      kpiVerified: 2609 + verifiedLive,
      kpiPending: 165 + pendingLive,
      kpiFlagged: 59 + flaggedLive,
    };
  }, [unifiedQueue, overviewPeriod]);

  const overviewLegendData = useMemo(
    () => [
      {
        label: "Verified",
        value: counts.verified,
        maxValue: counts.total,
        pct: counts.verifiedPct,
        color: "#10b981",
      },
      {
        label: "Pending Review",
        value: counts.pending,
        maxValue: counts.total,
        pct: counts.pendingPct,
        color: "#f59e0b",
      },
      {
        label: "Flagged",
        value: counts.flagged,
        maxValue: counts.total,
        pct: counts.flaggedPct,
        color: "#ef4444",
      },
    ],
    [counts],
  );

  const overviewRadarData = useMemo(
    () => [
      {
        label: "Verified",
        color: "#10b981",
        values: { volume: 46, sla: 92, kyc: 88, auth: 86, accuracy: 44 },
      },
      {
        label: "Pending Review",
        color: "#f59e0b",
        values: { volume: 82, sla: 48, kyc: 42, auth: 36, accuracy: 89 },
      },
      {
        label: "Flagged",
        color: "#ef4444",
        values: { volume: 93, sla: 36, kyc: 26, auth: 58, accuracy: 78 },
      },
    ],
    [],
  );

  const filteredQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedQueue.filter((item) => {
      if (categoryFilter !== "All" && item.typeLabel !== categoryFilter)
        return false;
      if (statusFilter !== "All" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.citizenName.toLowerCase().includes(q) ||
        item.displayId.toLowerCase().includes(q) ||
        item.docRef.toLowerCase().includes(q) ||
        item.typeLabel.toLowerCase().includes(q)
      );
    });
  }, [unifiedQueue, categoryFilter, statusFilter, searchQuery]);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filteredQueue.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = filteredQueue.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const handleVerifyAction = (item, nextStatus) => {
    if (item.isContextDoc) {
      verifyKycDocument(item.id, nextStatus, actorName);
    } else {
      setExtraStatusMap((m) => ({ ...m, [item.id]: nextStatus }));
      notify(
        `${item.displayId} marked ${nextStatus}`,
        nextStatus === "Verified" ? "emerald" : "amber",
      );
    }
    if (activeDoc?.id === item.id) {
      setActiveDoc((prev) => (prev ? { ...prev, status: nextStatus } : null));
    }
    setOpenMenuId(null);
  };

  const runShaCheck = async (doc) => {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const buf = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(`${doc.displayId}|${doc.sha256}`),
      );
      const hex = Array.from(new Uint8Array(buf), (b) =>
        b.toString(16).padStart(2, "0"),
      )
        .join("")
        .slice(0, 22);
      setLiveProof((m) => ({ ...m, [doc.id]: `SHA-256 Match (${hex}...)` }));
    } else {
      setLiveProof((m) => ({
        ...m,
        [doc.id]: "Integrity Verified (0% Drift)",
      }));
    }
    notify(`Cryptographic signature verified for ${doc.displayId}`, "emerald");
  };

  const handleBulkVerify = () => {
    const targets =
      selectedIds.size > 0
        ? unifiedQueue.filter((r) => selectedIds.has(r.id))
        : unifiedQueue.filter((r) => r.status === "Pending Review");

    if (targets.length === 0) {
      notify("No pending records selected for bulk verification", "amber");
      return;
    }

    targets.forEach((t) => {
      if (t.isContextDoc) {
        verifyKycDocument(t.id, "Verified", actorName);
      } else {
        setExtraStatusMap((m) => ({ ...m, [t.id]: "Verified" }));
      }
    });
    setSelectedIds(new Set());
    notify(
      `Bulk verification completed for ${targets.length} record(s)`,
      "emerald",
    );
  };

  const handleExportReport = () => {
    const headers = [
      "Application ID",
      "Citizen Name",
      "Verification Type",
      "Document / Reference",
      "Status",
      "Submitted On",
    ];
    const rows = filteredQueue.map((r) =>
      [r.displayId, r.citizenName, r.typeLabel, r.docRef, r.status, r.submitted]
        .map((v) => `"${v}"`)
        .join(","),
    );
    downloadFile(
      `praaman_verification_logs_${roleLabel.toLowerCase()}.csv`,
      [headers.join(","), ...rows].join("\n"),
      "text/csv;charset=utf-8",
    );
    notify("Verification queue CSV exported", "emerald");
  };

  const handleCreateVerification = (e) => {
    e.preventDefault();
    if (!newForm.citizenName.trim()) return;
    const nextNum = 9929 + localAdditions.length;
    const newItem = {
      id: `APP-2026-${nextNum}`,
      citizenName: newForm.citizenName.trim(),
      docTitle:
        newForm.docTitle.trim() || `${newForm.typeLabel} Manual Request`,
      docType: newForm.typeLabel,
      docRef: newForm.docRef.trim() || `REF · MV-${nextNum}`,
      issuer: "Portal Manual Desk",
      uploadedAt: "28 Nov 2026 · 10:35 AM",
      sha256:
        "e7d5c3b1a9f8e6d4c2b0a8f6e4d2c0b8a6f4e2d0c8b6a4f2e0d8c6b4a2f0e8d6",
      status: "Pending Review",
      tamperScore: "Queued by Verification Desk · Ready for Check",
    };
    setLocalAdditions((prev) => [newItem, ...prev]);
    setPage(1);
    setShowNewModal(false);
    setNewForm({
      citizenName: "",
      typeLabel: "Aadhaar eKYC",
      docRef: "",
      docTitle: "",
    });
    notify(`Created verification request ${newItem.id}`, "emerald");
  };

  const toggleRowSelection = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allPageSelected =
    pagedRows.length > 0 && pagedRows.every((r) => selectedIds.has(r.id));
  const toggleSelectPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        pagedRows.forEach((r) => next.delete(r.id));
      } else {
        pagedRows.forEach((r) => next.add(r.id));
      }
      return next;
    });
  };

  // When a Citizen Name, Application ID, or Eye icon is clicked, render the 2-column User Detail UI
  if (activeDoc) {
    const matchedCitizen = ops.citizens.find(
      (c) => c.name.toLowerCase() === activeDoc.citizenName.toLowerCase(),
    );
    return (
      <CitizenVerificationDetailView
        record={activeDoc}
        citizenMeta={matchedCitizen}
        roleLabel={roleLabel}
        liveProof={liveProof}
        onRunShaCheck={runShaCheck}
        onDecision={handleVerifyAction}
        onBack={() => setActiveDoc(null)}
      />
    );
  }

  const categoryCards = [
    {
      key: "Aadhaar eKYC",
      title: "Aadhaar eKYC",
      desc: "Verify identity with UIDAI",
      tileBg:
        "border border-slate-200/80 bg-white dark:border-white/10 dark:bg-white/10",
      renderIcon: () => <AadhaarSvgIcon className="h-6 w-8" />,
    },
    {
      key: "Document Verification",
      title: "Document Verification",
      desc: "Validate uploaded proofs (PAN, Income, Address, etc.)",
      tileBg: "bg-indigo-50/80 dark:bg-indigo-500/15",
      renderIcon: () => <DigiLockerSvgIcon className="h-6 w-6" />,
    },
    {
      key: "Life Certificate",
      title: "Life Certificate",
      desc: "Verify Jeevan Pramaan (Digital Life Certificate)",
      tileBg: "bg-sky-50 dark:bg-blue-500/15",
      renderIcon: () => <JeevanPramaanSvgIcon className="h-6 w-6" />,
    },
    {
      key: "Eligibility Verification",
      title: "Eligibility Verification",
      desc: "Check scheme eligibility with integrated databases",
      tileBg: "bg-indigo-50 dark:bg-indigo-500/15",
      renderIcon: () => <EligibilitySvgIcon className="h-5 w-5" />,
    },
  ];

  const integrations = [
    {
      name: "Aadhaar (UIDAI)",
      tileClass:
        "border border-slate-200/70 bg-white dark:border-white/10 dark:bg-white/10",
      renderIcon: () => <AadhaarSvgIcon className="h-6 w-8" />,
    },
    {
      name: "Jeevan Pramaan",
      tileClass: "bg-sky-50 dark:bg-blue-500/15",
      renderIcon: () => <JeevanPramaanSvgIcon className="h-5 w-5" />,
    },
    {
      name: "DigiLocker",
      tileClass: "bg-indigo-50 dark:bg-indigo-500/15",
      renderIcon: () => <DigiLockerSvgIcon className="h-5 w-5" />,
    },
    {
      name: "NPCI (DBT)",
      tileClass:
        "border border-slate-200/70 bg-white dark:border-white/10 dark:bg-white/95",
      renderIcon: () => <NpciSvgIcon className="h-4.5 w-10" />,
    },
    {
      name: "Income Tax (PAN)",
      tileClass:
        "border border-slate-200/70 bg-slate-50 dark:border-white/10 dark:bg-white/10",
      renderIcon: () => <IncomeTaxSvgIcon className="h-5.5 w-5.5" />,
    },
  ];

  const kpiCards = [
    {
      label: "Total Verifications",
      value: counts.kpiTotal.toLocaleString("en-IN"),
      delta: "+12%",
      positive: true,
      filter: "All",
      iconBg: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
      icon: Layers,
    },
    {
      label: "Verified",
      value: counts.kpiVerified.toLocaleString("en-IN"),
      delta: "+15%",
      positive: true,
      filter: "Verified",
      iconBg:
        "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
      icon: CheckCircle2,
    },
    {
      label: "Pending Review",
      value: counts.kpiPending.toLocaleString("en-IN"),
      delta: "-8%",
      positive: false,
      filter: "Pending Review",
      iconBg:
        "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
      icon: Clock,
    },
    {
      label: "Flagged",
      value: counts.kpiFlagged.toLocaleString("en-IN"),
      delta: "+3%",
      positive: false,
      filter: "Flagged",
      iconBg: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
      icon: AlertTriangle,
    },
  ];

  const startEntry =
    filteredQueue.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endEntry = Math.min(filteredQueue.length, safePage * pageSize);

  return (
    <div className="w-full space-y-6">
      {/* Page Title & Breadcrumb */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium text-slate-400">
            {roleLabel} &rsaquo;{" "}
            <span className="text-slate-600 dark:text-slate-300">
              Verification Hub
            </span>
          </p>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
            Verification Hub
          </h1>
          <p className="mt-0.5 text-[13.5px] text-slate-500 dark:text-slate-400">
            Verify citizen identity, documents, and eligibility for government
            schemes with secure, real-time validations.
          </p>
        </div>

        {(categoryFilter !== "All" || statusFilter !== "All") && (
          <button
            type="button"
            onClick={() => {
              setCategoryFilter("All");
              setStatusFilter("All");
              setPage(1);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-300 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" /> Clear Filters
          </button>
        )}
      </div>

      {/* Main Two-Column Verification Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Main Area (8 cols) */}
        <div className="min-w-0 space-y-5 xl:col-span-8">
          {/* Row 1: 4 Summary KPI Cards */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {kpiCards.map((card) => {
              const IconComp = card.icon;
              const isSelected =
                statusFilter === card.filter && card.filter !== "All";
              return (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => {
                    setStatusFilter((prev) =>
                      prev === card.filter ? "All" : card.filter,
                    );
                    setPage(1);
                  }}
                  className={`flex items-center gap-3.5 rounded-2xl border bg-white p-4 text-left shadow-2xs transition-all hover:shadow-md dark:bg-[#0b101d] cursor-pointer ${
                    isSelected
                      ? "border-blue-500 ring-1 ring-blue-500/20"
                      : "border-slate-200/90 dark:border-white/10"
                  }`}
                >
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.iconBg}`}
                  >
                    <IconComp className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[22px] font-bold leading-tight tabular-nums text-slate-900 dark:text-white">
                      {card.value}
                    </p>
                    <div className="mt-0.5 flex items-center justify-between gap-1">
                      <span className="truncate text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
                        {card.label}
                      </span>
                      <span
                        className={`inline-flex items-center text-[11px] font-bold ${
                          card.positive
                            ? "text-emerald-600 dark:text-emerald-400"
                            : card.delta.startsWith("-")
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-500 dark:text-rose-400"
                        }`}
                      >
                        {card.delta.startsWith("-") ? (
                          <ArrowDownRight className="h-3 w-3" />
                        ) : (
                          <ArrowUpRight className="h-3 w-3" />
                        )}
                        {card.delta}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Row 2: 4 Verification Type Selector Cards */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {categoryCards.map((cat) => {
              const isSelected = categoryFilter === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => {
                    setCategoryFilter((prev) =>
                      prev === cat.key ? "All" : cat.key,
                    );
                    setPage(1);
                  }}
                  className={`relative flex items-start gap-2.5 rounded-2xl border bg-white p-3.5 text-left shadow-2xs transition-all hover:border-blue-300 dark:bg-[#0b101d] cursor-pointer ${
                    isSelected
                      ? "border-blue-600 ring-2 ring-blue-600/15 dark:border-blue-500"
                      : "border-slate-200/90 dark:border-white/10"
                  }`}
                >
                  {isSelected && (
                    <span className="absolute top-2.5 right-2.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-blue-600 text-white">
                      <CheckCircle2 className="h-3 w-3" />
                    </span>
                  )}
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${cat.tileBg}`}
                  >
                    {cat.renderIcon()}
                  </span>
                  <div className="min-w-0 pr-3">
                    <p className="text-[13px] font-bold leading-snug text-slate-900 dark:text-white">
                      {cat.title}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                      {cat.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Row 3: Verification Queue Table Card */}
          <section className="rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-white/10">
              <div>
                <h2 className="text-[17px] font-bold text-slate-900 dark:text-white">
                  Verification Queue
                </h2>
                <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                  Review and verify pending requests from citizens.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search citizen, ID, or doc no..."
                    aria-label="Search verification queue"
                    className="w-60 rounded-xl border border-slate-200 bg-slate-50/70 py-1.5 pr-3 pl-9 text-[12.5px] text-slate-700 outline-none focus:border-blue-500 focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
                  />
                </div>

                <CustomSelect
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter verifications by status"
                  className="rounded-xl border border-slate-200 bg-white py-1.5 pr-3 pl-3 text-[12.5px] font-semibold text-slate-700 outline-none hover:border-slate-300 dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-200 cursor-pointer"
                >
                  <option value="All">All Verifications</option>
                  <option value="Verified">Verified</option>
                  <option value="Pending Review">Pending Review</option>
                  <option value="Flagged">Flagged</option>
                </CustomSelect>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[12px] font-semibold text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300">
                    <th scope="col" className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={allPageSelected}
                        onChange={toggleSelectPage}
                        aria-label="Select all verifications on page"
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 cursor-pointer"
                      />
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Application ID
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Citizen Name
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Verification Type
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Document / Reference
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Status
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Submitted On
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {pagedRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-6 py-10 text-center text-[13px] text-slate-500"
                      >
                        No verification records match the current filters.
                      </td>
                    </tr>
                  ) : (
                    pagedRows.map((row) => {
                      const [datePart, timePart] = String(
                        row.submitted || "",
                      ).split(" · ");
                      return (
                        <tr
                          key={row.id}
                          className="transition-colors hover:bg-slate-50/80 dark:hover:bg-white/[0.02]"
                        >
                          <td className="px-4 py-3.5">
                            <input
                              type="checkbox"
                              checked={selectedIds.has(row.id)}
                              onChange={() => toggleRowSelection(row.id)}
                              aria-label={`Select ${row.displayId}`}
                              className="h-4 w-4 rounded border-slate-300 text-blue-600 cursor-pointer"
                            />
                          </td>
                          <td className="px-3 py-3.5 font-mono text-[12.5px] font-semibold">
                            <button
                              type="button"
                              onClick={() => setActiveDoc(row)}
                              className="text-blue-700 hover:underline dark:text-blue-400 cursor-pointer"
                            >
                              {row.displayId}
                            </button>
                          </td>
                          <td className="px-3 py-3.5 font-semibold">
                            <button
                              type="button"
                              onClick={() => setActiveDoc(row)}
                              className="text-left font-semibold text-slate-900 hover:text-blue-700 hover:underline dark:text-white dark:hover:text-blue-400 cursor-pointer"
                            >
                              {row.citizenName}
                            </button>
                          </td>
                          <td className="px-3 py-3.5">
                            <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                              <TypeBadgeIcon typeLabel={row.typeLabel} />
                              {row.typeLabel}
                            </span>
                          </td>
                          <td className="px-3 py-3.5 font-mono text-[12px] text-slate-600 dark:text-slate-300">
                            {row.docRef}
                          </td>
                          <td className="px-3 py-3.5">
                            {row.status === "Verified" ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11.5px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5" />{" "}
                                Verified
                              </span>
                            ) : row.status === "Flagged" ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-[11.5px] font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                                <AlertTriangle className="h-3.5 w-3.5" />{" "}
                                Flagged
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11.5px] font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                                <Clock className="h-3.5 w-3.5" /> Pending Review
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3.5 text-[12px] text-slate-600 dark:text-slate-300">
                            <p className="font-medium">{datePart}</p>
                            {timePart && (
                              <p className="text-[11px] text-slate-400">
                                {timePart}
                              </p>
                            )}
                          </td>
                          <td className="relative px-4 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setActiveDoc(row)}
                                aria-label={`Inspect ${row.displayId}`}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenMenuId((cur) =>
                                    cur === row.id ? null : row.id,
                                  )
                                }
                                aria-label={`Actions for ${row.displayId}`}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                              >
                                <MoreVertical className="h-4 w-4" />
                              </button>
                            </div>

                            {openMenuId === row.id && (
                              <div className="absolute top-11 right-4 z-30 w-44 rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-lg dark:border-white/15 dark:bg-[#0f172a]">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleVerifyAction(row, "Verified")
                                  }
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-500/15 cursor-pointer"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />{" "}
                                  Approve &amp; Verify
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleVerifyAction(row, "Flagged")
                                  }
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/15 cursor-pointer"
                                >
                                  <AlertTriangle className="h-3.5 w-3.5" /> Flag
                                  Record
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setActiveDoc(row);
                                    runShaCheck(row);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer"
                                >
                                  <RefreshCw className="h-3.5 w-3.5" /> Open
                                  Citizen Detail
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 px-5 py-3.5 text-[12px] text-slate-500 dark:border-white/10 dark:text-slate-400">
              <span>
                Showing{" "}
                <strong className="font-mono text-slate-800 dark:text-white">
                  {startEntry}–{endEntry}
                </strong>{" "}
                of{" "}
                <strong className="font-mono text-slate-800 dark:text-white">
                  {filteredQueue.length}
                </strong>{" "}
                active queue entries ({counts.kpiTotal.toLocaleString("en-IN")}{" "}
                total)
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40 hover:bg-slate-50 dark:border-white/15 dark:text-slate-300 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                  (pNum) => (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => setPage(pNum)}
                      className={`h-7 min-w-[28px] rounded-lg px-2 font-mono text-[12px] font-bold transition-colors cursor-pointer ${
                        pNum === safePage
                          ? "bg-[#0b2247] text-white dark:bg-blue-600"
                          : "border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/15 dark:text-slate-300"
                      }`}
                    >
                      {pNum}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Next page"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40 hover:bg-slate-50 dark:border-white/15 dark:text-slate-300 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Right Sidebar Column (4 cols) */}
        <div className="space-y-5 xl:col-span-4">
          {/* Card 1: Verification Overview Donut + Legend */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
                Verification Overview
              </h2>
              <CustomSelect
                value={overviewPeriod}
                onChange={(e) => setOverviewPeriod(e.target.value)}
                aria-label="Verification overview period"
                className="rounded-lg border border-slate-200 bg-slate-50/70 py-1 pr-2.5 pl-2.5 text-[11.5px] font-semibold text-slate-700 outline-none dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
              >
                <option value="Last 7 Days">Last 7 Days</option>
                <option value="Last 30 Days">Last 30 Days</option>
                <option value="All Time">All Time</option>
              </CustomSelect>
            </div>

            <div className="mt-4 flex flex-col items-center gap-4">
              <div className="flex w-full items-center justify-center">
                <RadarChart
                  data={overviewRadarData}
                  metrics={OVERVIEW_RADAR_METRICS}
                  size={302}
                  levels={5}
                  margin={56}
                  hoveredIndex={hoveredRadarIdx}
                  onHoverChange={setHoveredRadarIdx}
                >
                  <RadarGrid showLabels />
                  <RadarAxis />
                  <RadarLabels offset={22} fontSize={11.5} interactive />
                  {overviewRadarData.map((entry, idx) => (
                    <RadarArea
                      key={entry.label}
                      index={idx}
                      showPoints
                      showGlow
                    />
                  ))}
                </RadarChart>
              </div>

              <div className="w-full">
                <Legend
                  items={overviewLegendData}
                  hoveredIndex={hoveredRadarIdx}
                  onHoverChange={setHoveredRadarIdx}
                >
                  <LegendItemComponent className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1 rounded-lg px-2 py-1 hover:bg-slate-50 dark:hover:bg-white/5">
                    <LegendMarker />
                    <LegendLabel className="text-[12.5px] font-medium text-slate-600 dark:text-slate-300" />
                    <LegendValue
                      showPercentage
                      className="font-mono text-[12.5px] font-bold text-slate-900 dark:text-white"
                      percentageClassName="font-mono text-[11px] font-semibold text-slate-400"
                    />
                    <div className="col-span-3 pl-4.5">
                      <LegendProgress height="h-1" />
                    </div>
                  </LegendItemComponent>
                </Legend>
              </div>
            </div>
          </section>

          {/* Card 2: System Integrations with exact custom SVGs */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
                System Integrations
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> All
                Connected
              </span>
            </div>

            <div className="mt-4 divide-y divide-slate-200/70 dark:divide-white/10">
              {integrations.map((sys) => (
                <div
                  key={sys.name}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-1"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-9 w-12 shrink-0 items-center justify-center rounded-xl ${sys.tileClass}`}
                    >
                      {sys.renderIcon()}
                    </span>
                    <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
                      {sys.name}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{" "}
                    Connected
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Card 3: Quick Actions */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-[#0b101d]">
            <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
              Quick Actions
            </h2>

            <div className="mt-3.5 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200/90 p-3 text-left transition-all hover:border-blue-300 hover:bg-slate-50/70 dark:border-white/10 dark:hover:bg-white/[0.04] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                    <Plus className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-bold text-slate-900 dark:text-white">
                      New Verification
                    </p>
                    <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                      Start manual verification
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={handleBulkVerify}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200/90 p-3 text-left transition-all hover:border-blue-300 hover:bg-slate-50/70 dark:border-white/10 dark:hover:bg-white/[0.04] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                    <Upload className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-bold text-slate-900 dark:text-white">
                      Bulk Verification
                    </p>
                    <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                      {selectedIds.size > 0
                        ? `Verify ${selectedIds.size} selected record(s)`
                        : "Upload and verify multiple records"}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={handleExportReport}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200/90 p-3 text-left transition-all hover:border-blue-300 hover:bg-slate-50/70 dark:border-white/10 dark:hover:bg-white/[0.04] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                    <Download className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-bold text-slate-900 dark:text-white">
                      Export Report
                    </p>
                    <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                      Download verification logs
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* New Manual Verification Modal */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Create new verification request"
        >
          <form
            onSubmit={handleCreateVerification}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-white/15 dark:bg-[#0f172a]"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[18px] font-bold text-slate-900 dark:text-white">
                Start New Verification
              </h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-[13px]">
              <div>
                <label
                  htmlFor="nv-citizen"
                  className="mb-1 block font-semibold text-slate-700 dark:text-slate-200"
                >
                  Citizen Full Name
                </label>
                <input
                  id="nv-citizen"
                  type="text"
                  required
                  value={newForm.citizenName}
                  onChange={(e) =>
                    setNewForm((f) => ({ ...f, citizenName: e.target.value }))
                  }
                  placeholder="e.g. Suresh Patil"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-white/15 dark:bg-white/5"
                />
              </div>

              <div>
                <label
                  htmlFor="nv-type"
                  className="mb-1 block font-semibold text-slate-700 dark:text-slate-200"
                >
                  Verification Type
                </label>
                <CustomSelect
                  id="nv-type"
                  value={newForm.typeLabel}
                  onChange={(e) =>
                    setNewForm((f) => ({ ...f, typeLabel: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-blue-500 dark:border-white/15 dark:bg-[#0b101d]"
                >
                  <option value="Aadhaar eKYC">Aadhaar eKYC</option>
                  <option value="Document Verification">
                    Document Verification
                  </option>
                  <option value="Life Certificate">Life Certificate</option>
                  <option value="Eligibility Verification">
                    Eligibility Verification
                  </option>
                </CustomSelect>
              </div>

              <div>
                <label
                  htmlFor="nv-ref"
                  className="mb-1 block font-semibold text-slate-700 dark:text-slate-200"
                >
                  Document / Reference No.
                </label>
                <input
                  id="nv-ref"
                  type="text"
                  value={newForm.docRef}
                  onChange={(e) =>
                    setNewForm((f) => ({ ...f, docRef: e.target.value }))
                  }
                  placeholder="e.g. UIDAI · XXXX 9104"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-white/15 dark:bg-white/5"
                />
              </div>

              <div>
                <label
                  htmlFor="nv-title"
                  className="mb-1 block font-semibold text-slate-700 dark:text-slate-200"
                >
                  Document Title
                </label>
                <input
                  id="nv-title"
                  type="text"
                  value={newForm.docTitle}
                  onChange={(e) =>
                    setNewForm((f) => ({ ...f, docTitle: e.target.value }))
                  }
                  placeholder="Optional verification description"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-blue-500 dark:border-white/15 dark:bg-white/5"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#0b2247] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[#133266] dark:bg-blue-600 cursor-pointer"
              >
                Create Verification
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
