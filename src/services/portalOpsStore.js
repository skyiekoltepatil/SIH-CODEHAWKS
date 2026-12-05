import { schemesData } from "../data.js";

// Clean structural state with zero hardcoded demo citizens/officers/logs.
// Live records hydrate from Firebase Auth, Firestore, and Cloudflare D1.
try {
  localStorage.removeItem("praaman_ops_workspace_v6");
} catch {}

const DEFAULT_STATE = {
  applications: [],
  citizens: [],
  kycDocuments: [],
  transfers: [],
  grievances: [],
  notifications: [],
  users: [],
  officerVerifications: [],
  auditLogs: [],
  roles: [
    {
      id: "ROL-ADMIN",
      name: "Admin",
      usersCount: 0,
      accessLevel: "System (Full Access)",
      shortAccess: "System",
      description:
        "Full infrastructure administration, RBAC provisioning, scheme publishing, KMS policy control and audit exports.",
      status: "Active",
      createdOn: "12 Jan 2026",
      updatedOn: "18 Nov 2026",
      tone: "amber",
    },
    {
      id: "ROL-DEPT",
      name: "Department Officer",
      usersCount: 0,
      accessLevel: "Departmental (Manage & Approve)",
      shortAccess: "Departmental",
      description:
        "Application verification, Aadhaar e-KYC review, data exchange approval and grievances.",
      status: "Active",
      createdOn: "12 Jan 2026",
      updatedOn: "18 Nov 2026",
      tone: "blue",
    },
    {
      id: "ROL-VERIF",
      name: "Verifying Officer",
      usersCount: 0,
      accessLevel: "Verification (Document & Field)",
      shortAccess: "Verification",
      description:
        "Document vault SHA-256 verification, Jeevan Pramaan validation, and field e-KYC clearance.",
      status: "Active",
      createdOn: "15 Jan 2026",
      updatedOn: "16 Nov 2026",
      tone: "indigo",
    },
    {
      id: "ROL-DATA",
      name: "Data Operator",
      usersCount: 0,
      accessLevel: "Data Entry (Create & Update)",
      shortAccess: "Data Entry",
      description:
        "Senior citizen registration intake, record digitization, and initial supporting document upload.",
      status: "Active",
      createdOn: "20 Jan 2026",
      updatedOn: "12 Nov 2026",
      tone: "emerald",
    },
    {
      id: "ROL-REV",
      name: "Reviewer",
      usersCount: 0,
      accessLevel: "Review (Validate & Recommend)",
      shortAccess: "Review",
      description:
        "Second-stage eligibility validation, audit remarks annotation, and SLA escalation recommendations.",
      status: "Active",
      createdOn: "22 Jan 2026",
      updatedOn: "14 Nov 2026",
      tone: "orange",
    },
    {
      id: "ROL-READ",
      name: "Read Only",
      usersCount: 0,
      accessLevel: "View (Reports & Records)",
      shortAccess: "View Only",
      description:
        "Audit and analytics inspection across non-PII summaries and reports without mutation rights.",
      status: "Active",
      createdOn: "01 Feb 2026",
      updatedOn: "10 Nov 2026",
      tone: "purple",
    },
  ],
  rolePermissions: {
    Admin: {
      dashboard: {
        view: true,
        create: true,
        edit: true,
        approve: true,
        delete: true,
      },
      applications: {
        view: true,
        create: true,
        edit: true,
        approve: true,
        delete: true,
      },
      verification: {
        view: true,
        create: true,
        edit: true,
        approve: true,
        delete: false,
      },
      citizens: {
        view: true,
        create: true,
        edit: true,
        approve: true,
        delete: true,
      },
      schemes: {
        view: true,
        create: true,
        edit: true,
        approve: true,
        delete: true,
      },
      grievances: {
        view: true,
        create: true,
        edit: true,
        approve: true,
        delete: false,
      },
      reports: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      users: {
        view: true,
        create: true,
        edit: true,
        approve: true,
        delete: true,
      },
    },
    "Department Officer": {
      dashboard: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      applications: {
        view: true,
        create: false,
        edit: true,
        approve: true,
        delete: false,
      },
      verification: {
        view: true,
        create: false,
        edit: true,
        approve: true,
        delete: false,
      },
      citizens: {
        view: true,
        create: true,
        edit: true,
        approve: false,
        delete: false,
      },
      schemes: {
        view: true,
        create: false,
        edit: false,
        approve: true,
        delete: false,
      },
      grievances: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      reports: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      users: {
        view: false,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
    },
    "Verifying Officer": {
      dashboard: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      applications: {
        view: true,
        create: false,
        edit: true,
        approve: true,
        delete: false,
      },
      verification: {
        view: true,
        create: true,
        edit: true,
        approve: true,
        delete: false,
      },
      citizens: {
        view: true,
        create: false,
        edit: true,
        approve: false,
        delete: false,
      },
      schemes: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      grievances: {
        view: true,
        create: false,
        edit: true,
        approve: false,
        delete: false,
      },
      reports: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      users: {
        view: false,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
    },
    "Data Operator": {
      dashboard: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      applications: {
        view: true,
        create: true,
        edit: true,
        approve: false,
        delete: false,
      },
      verification: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      citizens: {
        view: true,
        create: true,
        edit: true,
        approve: false,
        delete: false,
      },
      schemes: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      grievances: {
        view: true,
        create: true,
        edit: false,
        approve: false,
        delete: false,
      },
      reports: {
        view: false,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      users: {
        view: false,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
    },
    Reviewer: {
      dashboard: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      applications: {
        view: true,
        create: false,
        edit: true,
        approve: false,
        delete: false,
      },
      verification: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      citizens: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      schemes: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      grievances: {
        view: true,
        create: false,
        edit: true,
        approve: false,
        delete: false,
      },
      reports: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      users: {
        view: false,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
    },
    "Read Only": {
      dashboard: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      applications: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      verification: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      citizens: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      schemes: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      grievances: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      reports: {
        view: true,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
      users: {
        view: false,
        create: false,
        edit: false,
        approve: false,
        delete: false,
      },
    },
  },
  departments: [
    {
      id: "DEPT-01",
      name: "UIDAI (Aadhaar)",
      ministry: "MeitY Identity Authority",
      endpoint: "https://api.praaman.gov.in/v2/bridge/uidai",
      apiKey: "",
      mode: "Production",
      latencyMs: 28,
      uptime: "99.99%",
      dailyCalls: 0,
      status: "Connected",
    },
    {
      id: "DEPT-02",
      name: "MoHFW (Health)",
      ministry: "Ministry of Health & Family Welfare",
      endpoint: "https://api.praaman.gov.in/v2/bridge/mohfw",
      apiKey: "",
      mode: "Production",
      latencyMs: 39,
      uptime: "99.96%",
      dailyCalls: 0,
      status: "Connected",
    },
    {
      id: "DEPT-03",
      name: "MoSP (Welfare)",
      ministry: "Ministry of Social Justice & Empowerment",
      endpoint: "https://api.praaman.gov.in/v2/bridge/mosp",
      apiKey: "",
      mode: "Production",
      latencyMs: 46,
      uptime: "99.94%",
      dailyCalls: 0,
      status: "Connected",
    },
    {
      id: "DEPT-04",
      name: "State DB (MahaOnline)",
      ministry: "State e-Governance Hub",
      endpoint: "https://api.praaman.gov.in/v2/bridge/statedb",
      apiKey: "",
      mode: "Production",
      latencyMs: 34,
      uptime: "99.97%",
      dailyCalls: 0,
      status: "Connected",
    },
  ],
  settings: {
    portalName: "PRAAMAN Portal",
    defaultLanguage: "English",
    sessionTimeout: "30 minutes",
    twoFactorAuth: false,
    emailNotifications: true,
    maintenanceMode: false,
  },
  policies: {
    aes256Encryption: true,
    dpdpMinimization: true,
    hardwareMfaAdmins: false,
    autoRevokeStaleConsents: true,
    immutableAuditChain: true,
    lockdownReadOnlyMode: false,
  },
  schemes: [
    {
      id: "SCH-001",
      name: "Senior Citizen Pension",
      description: "Financial support for citizens above 60 years.",
      department: "Ministry of Social Justice",
      category: "Pension",
      budgetCr: 60000,
      beneficiaries: "0",
      status: "Active",
      active: true,
      dpdpTier: "Tier-1 Strict",
    },
    {
      id: "SCH-002",
      name: "Health Coverage Scheme",
      description: "Medical and hospitalization benefits up to ₹5 Lakhs.",
      department: "Ministry of Health",
      category: "Health",
      budgetCr: 12400,
      beneficiaries: "0",
      status: "Active",
      active: true,
      dpdpTier: "Tier-1 Strict",
    },
    {
      id: "SCH-003",
      name: "Digital Senior Card",
      description:
        "Unified ID & biometric life certificate for senior citizen services.",
      department: "Ministry of Electronics & IT",
      category: "Digital Identity",
      budgetCr: 4200,
      beneficiaries: "0",
      status: "Active",
      active: true,
      dpdpTier: "Tier-2 Standard",
    },
    ...schemesData.slice(0, 5).map((s, idx) => ({
      id: `SCH-00${idx + 4}`,
      name: s.name,
      description: s.description,
      department: s.department,
      category: s.category,
      budgetCr: [8200, 54000, 4100, 18900, 3200][idx] || 2500,
      beneficiaries: "0",
      status: "Active",
      active: true,
      dpdpTier: idx % 2 === 0 ? "Tier-1 Strict" : "Tier-2 Standard",
    })),
  ],
};

// Operational admin/officer state is stored in Cloudflare D1 & Firestore,
// never persisted to localStorage on local devices.
try {
  localStorage.removeItem("praaman_ops_workspace_v6");
  localStorage.removeItem("praaman_ops_workspace_v7");
} catch {}

export function loadOpsState() {
  return DEFAULT_STATE;
}

export function saveOpsState() {
  // No-op: operational data is synced to Cloudflare D1 / Firestore instead of local device storage
}

export function generateAuditHash(prevHash, payloadText) {
  let h = 2166136261;
  const input = `${prevHash}|${payloadText}|${Date.now()}`;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const part1 = (h >>> 0).toString(16).padStart(8, "0");
  const part2 = Math.imul(h ^ 0x9e3779b9, 2654435761) >>> 0;
  return `${part1}${part2.toString(16).padStart(8, "0")}${part1.split("").reverse().join("")}a4c9e10f`;
}

export function downloadFile(
  filename,
  content,
  mimeType = "text/plain;charset=utf-8",
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
