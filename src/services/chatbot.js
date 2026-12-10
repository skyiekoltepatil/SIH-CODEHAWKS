import { schemesData, applicationsData } from "../data";
import {
  LINKED_DEPARTMENTS,
  resolveDepartmentBridge,
  executeMiddlewareTransfer,
} from "./middlewareApi";
import backend, { maskAadhaar } from "./bharatBackend";
import { getBackendBaseUrl, getFirebaseBearerToken } from "./dockerApi";
import { extractDocumentsForAi } from "./aiActions";
import {
  getWebLlmState,
  hasWebGpuSupport,
  runWebLlmAgentTurn,
} from "./webLlmClient";

// ===========================================================================
// 0. HELPERS & ANTI-REPETITION APPROACH ENGINE
// ===========================================================================

const APPROACHES = ["checklist", "conversational", "quick_card", "pro_tips"];
const sessionStateMap = new Map(); // sessionKey -> { turnCount, lastIntent, intentApproachIdx: Map }

function getSessionTracker(ctx = {}) {
  const key = ctx.sessionId || ctx.user?.uid || "default";
  if (!sessionStateMap.has(key)) {
    sessionStateMap.set(key, {
      turnCount: 0,
      lastIntent: null,
      intentApproachIdx: new Map(),
    });
  }
  return sessionStateMap.get(key);
}

/**
 * Selects a non-repeating approach for the given intent so repeated or related
 * questions always arrive in a fresh style (never boring or identical).
 */
function pickApproach(intent, ctx = {}) {
  const tracker = getSessionTracker(ctx);
  tracker.turnCount += 1;

  const prevIdx = tracker.intentApproachIdx.get(intent);
  const nextIdx =
    prevIdx === undefined
      ? (tracker.turnCount - 1) % APPROACHES.length
      : (prevIdx + 1) % APPROACHES.length;
  tracker.intentApproachIdx.set(intent, nextIdx);
  tracker.lastIntent = intent;

  return {
    approach: APPROACHES[nextIdx],
    variantIndex: nextIdx,
    turnCount: tracker.turnCount,
  };
}

function trimLower(s) {
  return (s || "").trim().toLowerCase();
}

const SCHEME_BY_ID = Object.fromEntries(schemesData.map((s) => [s.id, s]));

// ===========================================================================
// 1. WHOLE-APP KNOWLEDGE BASE (ALL CITIZEN ROUTES & CAPABILITIES)
// ===========================================================================

const APP_MODULES = [
  {
    id: "overview",
    keywords: [
      "dashboard",
      "overview",
      "home",
      "summary",
      "stats",
      "metric",
      "portal",
    ],
    title: "Citizen Dashboard & Overview",
    route: "/dashboard",
    summary:
      "Your command center showing profile completion %, active applications, approved benefits, and quick shortcuts.",
    steps: [
      "Open **Dashboard Overview** (`/dashboard`) from the left sidebar.",
      "Check your **Profile Completion Meter** — click any incomplete tile to jump directly to that section.",
      "Review recent notifications, e-KYC status, and active scheme cards.",
    ],
  },
  {
    id: "citizen_profile",
    keywords: [
      "citizen profile",
      "10-step",
      "10 step",
      "aes",
      "encryption",
      "master profile",
      "profile",
    ],
    title: "10-Step Citizen Master Profile (AES-256 Encrypted)",
    route: "/dashboard/citizen-profile",
    summary:
      "Stores your Personal, Identity, Address, Family, Education, Employment, Bank, Documents, and Emergency info encrypted with AES-256-GCM.",
    steps: [
      'Open **Citizen Profile** (`/dashboard/citizen-profile`) or type **"open form"** here in chat.',
      "Fill Personal & Identity (12-digit Aadhaar validated via UIDAI Verhoeff checksum) and verify via live Email OTP.",
      "Add Address, Family, Education, Bank (IFSC format `SBIN0001234`), and Documents, then review & lock consent.",
    ],
  },
  {
    id: "scheme_application",
    keywords: [
      "apply",
      "application form",
      "fill form",
      "form",
      "scheme form",
      "auto-fill",
      "autofill",
      "submit application",
    ],
    title: "6-Step Scheme Application & Auto-Fill",
    route: "/dashboard/schemes",
    summary:
      'Apply for welfare schemes in 6 guided steps with one-click "Fetch Entire Form from Profile" auto-fill.',
    steps: [
      "Pick a scheme in **Schemes** (`/dashboard/schemes`) and click **Apply Now** (`/dashboard/apply/:schemeId`).",
      'Click **"Fetch Entire Form from Profile"** at the top to auto-populate Personal, Academic, Family, Bank & Document fields.',
      "Review missing fields, accept the DPDP declaration, and submit — your Application ID (`APP-2026-...`) appears instantly.",
    ],
  },
  {
    id: "data_transfer",
    keywords: [
      "data transfer",
      "site a",
      "site b",
      "middleware",
      "api key",
      "linked department",
      "bridge",
      "consent",
      "share data",
      "fetch data",
    ],
    title: "Site A -> Site B Middleware & Department Data Transfer",
    route: "/dashboard/data-transfer",
    summary:
      "PRAAMAN acts as an API-key-authenticated DPDP middleware so linked departments only receive consented fields.",
    steps: [
      "Choose the verified data scopes you want to share (`basic`, `identity`, `address`, `education`, `bank`).",
      "Select a linked department (Scholarship, Health/MoHFW, Education, Revenue, Utility, PM-KISAN, UIDAI, MahaOnline).",
      'Or simply command me right here: **"Transfer my basic and education data to Scholarship Department"**!',
    ],
  },
  {
    id: "id_card",
    keywords: [
      "id card",
      "virtual id",
      "digital card",
      "qr",
      "praaman id",
      "badge",
    ],
    title: "Virtual Citizen ID Card",
    route: "/dashboard/id-card",
    summary:
      "Tamper-evident digital PRAAMAN identity card with masked Aadhaar status and QR verification.",
    steps: [
      "Go to **Virtual ID Card** (`/dashboard/id-card`).",
      "Verify your e-KYC and upload a profile photo to display your verified QR-backed digital card.",
      "Download or present the card at service centers without exposing raw Aadhaar digits.",
    ],
  },
  {
    id: "audit_logs",
    keywords: [
      "audit",
      "audit log",
      "who accessed",
      "history",
      "access history",
      "dpdp",
      "privacy",
      "revoke",
    ],
    title: "DPDP Data Access & Audit Logs",
    route: "/dashboard/audit-log",
    summary:
      "Every login, OTP verification, profile update, and department data fetch is cryptographically recorded here.",
    steps: [
      "Open **Audit Log** (`/dashboard/audit-log`) to see timestamped access events.",
      "Open **Data Transfer > Active Consents** (`/dashboard/data-transfer`) to revoke any department’s access in one click.",
    ],
  },
  {
    id: "benefits",
    keywords: [
      "benefit",
      "benefits",
      "dbt",
      "money",
      "disbursement",
      "pension amount",
      "payout",
    ],
    title: "Benefits & DBT Tracker",
    route: "/dashboard/benefits",
    summary:
      "Shows active welfare benefits, Direct Benefit Transfer (DBT) seeding status, and estimated payouts.",
    steps: [
      "Visit **Benefits** (`/dashboard/benefits`) to view approved disbursements and linked bank status.",
      "Ensure your Bank Account & IFSC are verified in your Profile so PFMS DBT transfers succeed.",
    ],
  },
  {
    id: "aadhaar_digilocker",
    keywords: [
      "aadhaar",
      "adhar",
      "digilocker",
      "meripehchaan",
      "esign",
      "e-sign",
      "register",
      "signup",
      "sign in",
    ],
    title: "Real-Time Aadhaar & DigiLocker Sign-In / Registration",
    route: "/login",
    summary:
      "Sign in OR register a new account in real time using Aadhaar Verhoeff + Email OTP or DigiLocker PIN + SHA-256 e-Sign.",
    steps: [
      "On `/login` or `/register`, click **Sign in / Register with Aadhaar** or **DigiLocker**.",
      "Switch between **Sign In** and **Register New Account** right inside the modal.",
      "Enter your 12-digit Aadhaar (or DigiLocker handle) + Email to receive a live 6-digit OTP and generate your e-Sign attestation.",
    ],
  },
  {
    id: "accessibility",
    keywords: [
      "language",
      "hindi",
      "marathi",
      "tamil",
      "telugu",
      "punjabi",
      "gujarati",
      "voice",
      "dark mode",
      "theme",
      "accessibility",
      "font",
      "speak",
    ],
    title: "Multilingual Voice, Dark Mode & Accessibility",
    route: "/dashboard/faqs",
    summary:
      "Supports 7 Indian languages (EN, HI, MR, TA, TE, PA, GU), voice dictation, text-to-speech, dark mode, and accessibility sizing.",
    steps: [
      "Use the **Microphone** button in chat to speak your question in your preferred language.",
      "Click **Listen** on any AI reply to hear it read aloud.",
      "Toggle **Dark Mode** or **Accessibility** controls in the top navigation bar.",
    ],
  },
];

// ===========================================================================
// 2. LANGUAGE DETECTION
// ===========================================================================

const SCRIPT_MAP = {
  hi: /[\u0900-\u097F]/,
  mr: /[\u0900-\u097F]/,
  ta: /[\u0B80-\u0BFF]/,
  te: /[\u0C00-\u0C7F]/,
  pa: /[\u0A00-\u0A7F]/,
  gu: /[\u0A80-\u0AFF]/,
};

function detectScript(text) {
  if (!text) return null;
  for (const [lang, re] of Object.entries(SCRIPT_MAP)) {
    if (re.test(text)) return lang;
  }
  return null;
}

export function detectLanguage(msg) {
  const raw = (msg || "").trim();
  if (!raw) return "en";

  if (/हिन्दी|hindi|हिंदी/i.test(raw)) return "hi";
  if (/मराठी|marathi/i.test(raw)) return "mr";
  if (/தமிழ்|tamil/i.test(raw)) return "ta";
  if (/తెలుగు|telugu/i.test(raw)) return "te";
  if (/ਪੰਜਾਬੀ|punjabi/i.test(raw)) return "pa";
  if (/ગુજરાતી|gujarati/i.test(raw)) return "gu";

  const script = detectScript(raw);
  if (!script) return "en";
  if (script === "hi") {
    const mrMarkers = [
      "हे",
      "मदत",
      "सकतो",
      "तुमच्या",
      "आहे",
      "नको",
      "कधी",
      "कुठे",
    ];
    const hiMarkers = [
      "क्या",
      "है",
      "मैं",
      "आप",
      "मेरा",
      "कहाँ",
      "करना",
      "करता",
      "क्यों",
    ];
    let mr = 0;
    let hi = 0;
    for (const w of mrMarkers) if (raw.includes(w)) mr += 2;
    for (const w of hiMarkers) if (raw.includes(w)) hi += 2;
    return mr > hi ? "mr" : "hi";
  }
  return script;
}

const GREETINGS_BY_APPROACH = {
  en: [
    (name) =>
      `👋 Hello **${name}**! I'm **askPRAAMAN** — I know every module in the portal. Ask me to **guide a form**, **explain a scheme**, or **transfer data to a linked department**!`,
    (name) =>
      `✨ Welcome back, **${name}**! Want a quick checklist for your **Citizen Profile**, a check on your **applications**, or a live **Site A → Site B department data transfer**?`,
    (name) =>
      `🚀 Hi **${name}**! Here's what I can do right now:\n• **Form Guide**: Spot missing fields & auto-fill scheme applications\n• **Middleware Bridge**: Send consented data to Scholarship/Health/UIDAI via API key\n• **Tracking**: Check application status, benefits & Virtual ID Card`,
    (name) =>
      `💡 Namaste **${name}**! Tip: You can give me direct commands like *"Transfer my basic and education data to Scholarship Department"* or *"Help me fill PM-KISAN form"*. What shall we tackle first?`,
  ],
  hi: [
    (name) =>
      `👋 नमस्ते **${name}**! मैं PRAAMAN AI सहायक हूँ — फॉर्म भरने, योजनाओं की जानकारी और विभागों को डेटा ट्रांसफर में तुरंत मदद कर सकता हूँ।`,
    (name) =>
      `✨ स्वागत है **${name}**! आज हम क्या करें — प्रोफ़ाइल के अधूरे फ़ील्ड भरें, स्कीम आवेदन जांचें, या किसी विभाग को डेटा भेजें?`,
  ],
  mr: [
    (name) =>
      `👋 नमस्कार **${name}**! मी PRAAMAN AI सहायक आहे — फॉर्म भरणे, योजना तपासणे आणि विभागांना डेटा ट्रान्सफर करणे यासाठी मदत करू शकतो.`,
    (name) =>
      `✨ स्वागत आहे **${name}**! आज आपण प्रोफाइल पूर्ण करूया का, अर्जाची स्थिती पाहूया, की विभागाकडे डेटा पाठवूया?`,
  ],
  ta: [
    (name) =>
      `👋 வணக்கம் **${name}**! நான் PRAAMAN AI உதவியாளர் — படிவங்கள் நிரப்ப, திட்டங்கள் அறிய மற்றும் தரவு பரிமாற்றத்திற்கு உதவுகிறேன்.`,
  ],
  te: [
    (name) =>
      `👋 నమస్తే **${name}**! నేను PRAAMAN AI సహాయకుడిని — ఫారమ్‌లు, పథకాలు మరియు డేటా బదిలీలో సహాయం చేస్తాను.`,
  ],
  pa: [
    (name) =>
      `👋 ਸਤ ਸ੍ਰੀ ਅਕਾਲ **${name}**! ਮੈਂ PRAAMAN AI ਮਦਦਗਾਰ ਹਾਂ — ਫਾਰਮ ਭਰਨ, ਸਕੀਮਾਂ ਅਤੇ ਡੇਟਾ ਟ੍ਰਾਂਸਫਰ ਵਿੱਚ ਮਦਦ ਕਰ ਸਕਦਾ ਹਾਂ।`,
  ],
  gu: [
    (name) =>
      `👋 નમસ્તે **${name}**! હું PRAAMAN AI સહાયક છું — ફોર્મ ભરવા, યોજનાઓ અને ડેટા ટ્રાન્સફરમાં મદદ કરી શકું છું.`,
  ],
};

// ===========================================================================
// 3. PROFILE GAP INSPECTOR (LIVE FORM GUIDANCE)
// ===========================================================================

function analyzeCitizenProfileGaps(ctx = {}) {
  const profile = ctx.user?.profile || ctx.profile || {};
  const basic = profile.basic || {};
  const identity = profile.identity || {};
  const addr = profile.address?.current || profile.address || {};
  const bank = profile.bank || {};
  const edu = profile.education || {};

  const checks = [
    {
      label: "Full Legal Name",
      ok: Boolean(basic.fullName?.trim()),
      step: "Step 1 (Personal)",
    },
    {
      label: "Date of Birth",
      ok: Boolean(basic.dob),
      step: "Step 1 (Personal)",
    },
    {
      label: "10-Digit Mobile (OTP)",
      ok: Boolean(basic.mobile),
      step: "Step 1 (Personal)",
    },
    {
      label: "Aadhaar / ID Number",
      ok: Boolean(identity.docNumber),
      step: "Step 2 (Identity)",
    },
    {
      label: "Identity e-KYC Verification",
      ok: Boolean(identity.verified),
      step: "Step 2 (Identity)",
    },
    {
      label: "Address & 6-Digit PIN",
      ok: Boolean(addr.district && addr.pincode),
      step: "Step 3 (Address)",
    },
    {
      label: "Education Details",
      ok: Boolean(edu.level || edu.entries?.[0]?.level),
      step: "Step 5 (Education)",
    },
    {
      label: "Bank Account & IFSC",
      ok: Boolean(bank.accountNumber && bank.ifsc),
      step: "Step 7 (Bank)",
    },
  ];

  const completed = checks.filter((c) => c.ok);
  const missing = checks.filter((c) => !c.ok);
  const pct = Math.round((completed.length / checks.length) * 100);

  return { pct, completed, missing, hasProfile: completed.length > 0 };
}

// ===========================================================================
// 4. SUGGESTION CHIPS
// ===========================================================================

const BASE_SUGGESTIONS = [
  { label: "📝 Guide me to fill a form", intent: "form_guidance" },
  {
    label: "🔄 Transfer my data to Health Dept",
    intent: "data_transfer_command",
  },
  {
    label: "🔍 Check my application status",
    intent: "check_application_status",
  },
  { label: "📋 Show all schemes", intent: "list_schemes" },
  { label: "🆔 Aadhaar / DigiLocker Guide", intent: "verify_identity" },
  { label: "🔑 How Middleware API Key works", intent: "api_key_help" },
  { label: "👤 Open 10-step profile form", intent: "manual_profile_update" },
];

function translateChip(label, lang) {
  const map = {
    hi: {
      "📝 Guide me to fill a form": "📝 फॉर्म भरने में मदद लें",
      "🔄 Transfer my data to Health Dept": "🔄 स्वास्थ्य विभाग को डेटा भेजें",
      "🔍 Check my application status": "🔍 अपना आवेदन स्टेटस देखें",
      "📋 Show all schemes": "📋 सभी योजनाएं दिखाएं",
      "🆔 Aadhaar / DigiLocker Guide": "🆔 आधार / डिजिलॉकर गाइड",
    },
    mr: {
      "📝 Guide me to fill a form": "📝 फॉर्म भरण्यासाठी मार्गदर्शन",
      "🔄 Transfer my data to Health Dept": "🔄 आरोग्य विभागाला डेटा पाठवा",
      "🔍 Check my application status": "🔍 अर्जाची स्थिती तपासा",
      "📋 Show all schemes": "📋 सर्व योजना दाखवा",
      "🆔 Aadhaar / DigiLocker Guide": "🆔 आधार / डिजिलॉकर माहिती",
    },
  };
  return (map[lang] && map[lang][label]) || label;
}

function chipsFor(intent, lang) {
  const rotateOffset = Math.floor(Date.now() / 1000) % BASE_SUGGESTIONS.length;
  const rotated = [
    ...BASE_SUGGESTIONS.slice(rotateOffset),
    ...BASE_SUGGESTIONS.slice(0, rotateOffset),
  ];
  if (intent === "form_guidance") {
    return [
      {
        label: translateChip("👤 Open 10-step profile form", lang),
        intent: "manual_profile_update",
      },
      {
        label: translateChip("📋 Show all schemes", lang),
        intent: "list_schemes",
      },
      {
        label: translateChip("🔄 Transfer my data to Health Dept", lang),
        intent: "data_transfer_command",
      },
    ];
  }
  if (intent === "data_transfer_command" || intent === "api_key_help") {
    return [
      {
        label: "🎓 Fetch my data to Scholarship Dept",
        intent: "data_transfer_command",
      },
      { label: "🔑 How Middleware API Key works", intent: "api_key_help" },
      { label: "📝 Guide me to fill a form", intent: "form_guidance" },
    ];
  }
  return rotated
    .slice(0, 4)
    .map((c) => ({ ...c, label: translateChip(c.label, lang) }));
}

// ===========================================================================
// 5. MULTI-APPROACH FORMATTER
// ===========================================================================

function formatByApproach({
  approach,
  title,
  checklist,
  conversational,
  quickCard,
  proTips,
}) {
  switch (approach) {
    case "checklist":
      return `📋 **${title} — Step-by-Step Checklist**\n\n${checklist.map((s, i) => `${i + 1}. ${s}`).join("\n")}`;
    case "conversational":
      return `💬 **${title}**\n\n${conversational}`;
    case "quick_card":
      return `⚡ **${title} (Quick Summary Card)**\n\n${quickCard.map(([k, v]) => `• **${k}:** ${v}`).join("\n")}`;
    case "pro_tips":
    default:
      return `💡 **${title} — Smart Tips & Shortcuts**\n\n${proTips.map((t) => `• ${t}`).join("\n")}`;
  }
}

// ===========================================================================
// 6. INTENT MATCHING (WHOLE APP + FORMS + MIDDLEWARE COMMANDS)
// ===========================================================================

function matchIntent(msg) {
  const lower = trimLower(msg);
  if (!lower) return "greet";

  if (lower === "help" || lower.startsWith("help ") || lower === "help me")
    return "help";
  if (/^(hi|hello|hey|namaste|namaskar|vanakkam|sat sri akal)\b/i.test(lower))
    return "greet";
  if (/\b(thanks|thank you|dhanyavad|nandri)\b/i.test(lower)) return "thanks";

  // Command-driven department data transfer (Site A -> Site B / Linked Department fetch)
  if (
    /\b(transfer|send|share|bridge|push|pull|fetch|sync)\b.*\b(data|profile|details|info|record|document|aadhaar|education|bank)\b.*\b(to|with|for|from|department|dept|health|scholarship|education|revenue|utility|uidai|mahaonline|pm-?kisan|site b)\b/i.test(
      lower,
    ) ||
    /\b(health|scholarship|education|revenue|utility|uidai|mahaonline|pm-?kisan)\b.*\b(fetch|pull|get|receive|transfer)\b/i.test(
      lower,
    ) ||
    /\b(site a to site b|site a|site b|linked department)\b/i.test(lower)
  ) {
    return "data_transfer_command";
  }

  if (
    /\b(api key|middleware|apikey|token|x-praaman-api-key|prm_gw)\b/i.test(
      lower,
    )
  ) {
    return "api_key_help";
  }

  // Form / Application filling guidance
  if (
    /\b(manual|10-step|10 step|open form|show form|open profile form)\b/i.test(
      lower,
    )
  ) {
    return "manual_profile_update";
  }
  if (
    /\b(guide|help|how to|fill|complete|missing|step|apply|application form|validate|ifsc|verhoeff|format)\b.*\b(form|application|profile|scheme|pm-?kisan|ayushman|pmay|pension|scholarship|step)\b/i.test(
      lower,
    ) ||
    /\b(how do i apply|how to apply|fill my form|guide me)\b/i.test(lower)
  ) {
    return "form_guidance";
  }

  // Application status tracking
  if (
    /\b(application status|my application|track my|track application|check status|app status)\b/i.test(
      lower,
    )
  ) {
    return "check_application_status";
  }

  // Specific scheme explanation
  for (const s of schemesData) {
    const tokens = [
      s.id.toLowerCase(),
      s.name.toLowerCase(),
      ...s.tags.map((t) => t.toLowerCase()),
    ];
    if (tokens.some((t) => t.length > 3 && lower.includes(t))) {
      return "explain_scheme";
    }
  }
  if (
    /\b(pm kisan|pm-kisan|ayushman|pm-jay|pmay|awas|mudra|pension|sukanya)\b/i.test(
      lower,
    )
  ) {
    return "explain_scheme";
  }
  if (/\b(scheme|schemes|eligib|benefit|welfare)\b/i.test(lower)) {
    return /\beligib/i.test(lower) ? "eligibility" : "list_schemes";
  }

  // Identity / Aadhaar / DigiLocker / OTP
  if (
    /\b(aadhaar|adhar|digilocker|meripehchaan|pan|kyc|ekyc|e-kyc|e-sign|esign|register|signup)\b/i.test(
      lower,
    )
  ) {
    return "verify_identity";
  }
  if (/\b(otp|one time password)\b/i.test(lower)) return "otp";
  if (/\b(document|documents|vault|upload|pdf|certificate)\b/i.test(lower))
    return "documents_required";
  if (/\b(password|reset password|forgot)\b/i.test(lower))
    return "password_help";
  if (/\b(login|log in|sign in|account)\b/i.test(lower)) return "login";
  if (
    /\b(contact|human|support|officer|grievance|call me|email me)\b/i.test(
      lower,
    )
  )
    return "contact_person";

  // Whole-app module matching
  for (const mod of APP_MODULES) {
    if (mod.keywords.some((kw) => lower.includes(kw))) {
      return `module:${mod.id}`;
    }
  }

  return "whole_app_qa";
}

// ===========================================================================
// 7. HANDLERS (ALL MULTI-APPROACH)
// ===========================================================================

function detectTargetDepartmentFromText(msg = "") {
  const lower = trimLower(msg);
  for (const dept of LINKED_DEPARTMENTS) {
    if (
      lower.includes(dept.id) ||
      lower.includes(dept.name.toLowerCase()) ||
      (dept.id === "scholarship" && lower.includes("scholar")) ||
      (dept.id === "health" &&
        (lower.includes("health") ||
          lower.includes("mohfw") ||
          lower.includes("ayushman"))) ||
      (dept.id === "education" && lower.includes("educat")) ||
      (dept.id === "revenue" &&
        (lower.includes("revenu") || lower.includes("income"))) ||
      (dept.id === "utility" &&
        (lower.includes("util") || lower.includes("subsid"))) ||
      (dept.id === "pmkisan" &&
        (lower.includes("kisan") || lower.includes("agri"))) ||
      (dept.id === "uidai" &&
        (lower.includes("uidai") || lower.includes("aadhaar"))) ||
      (dept.id === "statedb" &&
        (lower.includes("state") || lower.includes("maha")))
    ) {
      return dept;
    }
  }
  return null;
}

function detectRequestedScopesFromText(
  msg = "",
  defaultScopes = ["basic", "identity"],
) {
  const lower = trimLower(msg);
  const found = [];
  if (/\b(basic|name|dob|personal)\b/.test(lower)) found.push("basic");
  if (/\b(identity|aadhaar|pan|kyc|ekyc)\b/.test(lower)) found.push("identity");
  if (/\b(address|location|pin|district)\b/.test(lower)) found.push("address");
  if (/\b(family|father|mother)\b/.test(lower)) found.push("family");
  if (/\b(education|academic|college|marks|degree)\b/.test(lower))
    found.push("education");
  if (/\b(employment|job|work|occupation)\b/.test(lower))
    found.push("employment");
  if (/\b(bank|ifsc|account|dbt)\b/.test(lower)) found.push("bank");
  if (/\b(document|documents|vault|certificate)\b/.test(lower))
    found.push("documents");
  return found.length > 0 ? found : defaultScopes;
}

function respondFormGuidance(msg, lang, ctx) {
  const { approach } = pickApproach("form_guidance", ctx);
  const gaps = analyzeCitizenProfileGaps(ctx);
  const userName = ctx?.user?.name || "Citizen";

  const matchedScheme = schemesData.find((s) =>
    trimLower(msg).includes(s.name.toLowerCase().split(" ")[0]),
  );
  const schemeLabel = matchedScheme
    ? matchedScheme.name
    : "any Government Scheme";
  const targetRoute = matchedScheme
    ? `/dashboard/apply/${matchedScheme.id}`
    : "/dashboard/citizen-profile";

  const missingSummary =
    gaps.missing.length > 0
      ? gaps.missing
          .slice(0, 4)
          .map((m) => `**${m.label}** (${m.step})`)
          .join(", ")
      : "All core profile fields look filled!";

  const text = formatByApproach({
    approach,
    title: `Form & Application Guide (${schemeLabel})`,
    checklist: [
      `Your profile is currently **${gaps.pct}% complete** (${gaps.missing.length > 0 ? `Next up: ${missingSummary}` : "Ready for 1-click Auto-Fill!"}).`,
      `Open ${matchedScheme ? `**${matchedScheme.name}** application` : "**Citizen Profile**"} at \`${targetRoute}\`.`,
      "Enter valid formats: **12-digit Aadhaar** (Verhoeff verified), **IFSC** (`SBIN0001234`), and **6-digit PIN**.",
      'On scheme applications, click **"Fetch Entire Form from Profile"** so PRAAMAN auto-fills Steps 1–5 safely.',
      "Upload documents (<5 MB PDF/JPG/PNG), tick the DPDP declaration, and submit.",
    ],
    conversational: `Hi **${userName}**! Let's make filling **${schemeLabel}** effortless. Right now your master profile is **${gaps.pct}% complete**${gaps.missing.length > 0 ? ` — you still need ${missingSummary}` : ""}. Once those are saved in your AES-256 Citizen Profile, every scheme application on PRAAMAN can **auto-fill in one click** using the *"Fetch Entire Form from Profile"* button, leaving only scheme-specific review for you!`,
    quickCard: [
      [
        "Profile Readiness",
        `${gaps.pct}% complete (${gaps.completed.length}/8 core checks)`,
      ],
      [
        "Remaining Gaps",
        gaps.missing.length > 0 ? missingSummary : "None — ready to apply",
      ],
      [
        "Key Validations",
        "Aadhaar (12 digits, Verhoeff) · PAN (ABCDE1234F) · IFSC (AAAA0XXXXXX)",
      ],
      [
        "Fastest Path",
        `Click "Fetch Entire Form from Profile" inside ${targetRoute}`,
      ],
    ],
    proTips: [
      `**Profile Readiness (${gaps.pct}% complete):** ${gaps.missing.length > 0 ? `Fill ${missingSummary} once, then every scheme form auto-populates in one click!` : 'All core fields are ready — click "Fetch Entire Form from Profile" inside the application.'}`,
      '**Type "open form" here:** I can open the interactive 10-step Citizen Profile form right inside this chat window!',
      "**JSON Import:** Have structured profile JSON? Paste or attach it in the AI Assistant workspace to populate all 10 steps immediately.",
    ],
  });

  return {
    text,
    lang,
    actionBtn: {
      label: matchedScheme
        ? `Open ${matchedScheme.name} Form`
        : "Open Citizen Profile Form",
      to: targetRoute,
    },
    suggestions: chipsFor("form_guidance", lang),
  };
}

function respondMiddlewareGuideSync(msg, lang, ctx) {
  const { approach } = pickApproach("data_transfer_command", ctx);
  const dept = detectTargetDepartmentFromText(msg);
  const deptName = dept
    ? dept.name
    : "Scholarship / Health / Education / UIDAI";

  const text = formatByApproach({
    approach,
    title: `Middleware Data Bridge (Site A → Site B · ${deptName})`,
    checklist: [
      "PRAAMAN serves as the **Zero-Trust API-Key Middleware** between **Site A (Your Encrypted Vault)** and **Site B (Linked Department)**.",
      `When you command *"Transfer my data to ${dept?.name || "Health Department"}"*, PRAAMAN binds that department’s SHA-256 hashed **API Key** (\`X-Praaman-Api-Key\`).`,
      "Only your **consented scopes** are extracted; raw Aadhaar digits, raw bank account numbers, and biometrics stay redacted.",
      "The transfer is signed with SHA-256 and delivered to Site B (`/mock-b`) while logging an entry in your Audit Log.",
    ],
    conversational:
      `Think of PRAAMAN as a secure tollgate between **Site A (your Citizen Vault)** and **Site B (${deptName})**. Linked departments cannot freely read your database — they present a scoped **API Key** (` +
      "`prm_gw_...`" +
      `) and only fetch the exact fields you command and consent to share.`,
    quickCard: [
      ["Middleware Role", "API-Key Authenticated DPDP Data Broker"],
      [
        "Target Departments",
        LINKED_DEPARTMENTS.map((d) => d.name)
          .slice(0, 5)
          .join(", "),
      ],
      ["Always Redacted", "Raw Aadhaar, Raw Bank Account, Biometrics"],
      [
        "Command Example",
        '"Transfer my basic and education data to Scholarship Department"',
      ],
    ],
    proTips: [
      'Specify exact fields in your command — e.g., *"Share only basic and address data with Health Department"*.',
      "Linked departments can also pull your consented record via `/mock-c` using their issued API Key.",
      "You can revoke any department’s consent at any time under **Data Transfer > Active Consents**.",
    ],
  });

  return {
    text,
    lang,
    actionBtn: {
      label: "Open Data Transfer Wizard",
      to: "/dashboard/data-transfer",
    },
    suggestions: chipsFor("data_transfer_command", lang),
  };
}

function respondWholeAppTopic(intent, msg, lang, ctx) {
  const userName = ctx?.user?.name || "Citizen";
  const { approach, variantIndex } = pickApproach(intent, ctx);

  if (intent === "greet") {
    const pool = GREETINGS_BY_APPROACH[lang] || GREETINGS_BY_APPROACH.en;
    const fn = pool[variantIndex % pool.length];
    return {
      text: fn(userName),
      lang,
      suggestions: chipsFor("greet", lang),
    };
  }

  if (intent === "thanks") {
    const replies = [
      `You're very welcome, **${userName}**! Need help with a form, scheme check, or department transfer next?`,
      `Glad to help, **${userName}**! I'm right here whenever you want to track applications or send verified data.`,
      `Anytime, **${userName}**! Feel free to test a direct command like *"What's missing in my profile?"* whenever you're ready.`,
    ];
    return {
      text: replies[variantIndex % replies.length],
      lang,
      suggestions: chipsFor("greet", lang),
    };
  }

  if (intent === "help") {
    return {
      text: formatByApproach({
        approach,
        title: "Everything PRAAMAN AI Can Do For You",
        checklist: [
          '**Fill Forms & Applications:** Ask *"Guide me through PM-KISAN form"* or *"What is missing in my profile?"*.',
          '**Transfer Data (Site A → Site B):** Command *"Transfer my basic and education data to Scholarship Department"*.',
          '**Track Applications & Benefits:** Ask *"Check my application status"* or *"Explain Ayushman Bharat"*.',
          '**Real-Time e-KYC & Security:** Ask *"How do I register with Aadhaar or DigiLocker?"* or *"How do API keys protect my data?"*.',
        ],
        conversational: `Hey **${userName}**! I know the entire PRAAMAN platform — from your 10-step encrypted Citizen Profile and Virtual ID Card to Scheme Auto-Fill and API-key department transfers. Ask me anything in plain language or pick a shortcut below!`,
        quickCard: [
          [
            "App Sections Covered",
            "Profile, Schemes, Apply Form, Tracking, Benefits, Data Transfer, ID Card, Audit Log",
          ],
          [
            "Languages",
            "English, हिन्दी, मराठी, தமிழ், తెలుగు, ਪੰਜਾਬੀ, ગુજરાતી",
          ],
          ["Live Commands", "Form guidance + Direct department data transfer"],
        ],
        proTips: [
          "Ask the same question twice if you want a **summary card**, **checklist**, or **pro-tip view** — I adapt my response style automatically!",
          "Use Voice Input (mic icon) or Listen (speaker icon) for hands-free assistance.",
        ],
      }),
      lang,
      suggestions: chipsFor("help", lang),
    };
  }

  if (intent === "check_application_status") {
    const apps =
      ctx.applications && ctx.applications.length > 0
        ? ctx.applications
        : applicationsData;
    const lines = apps.map((a) => {
      const icon =
        a.status === "Approved"
          ? "✅"
          : a.status === "Pending"
            ? "⏳"
            : a.status === "Rejected"
              ? "❌"
              : "📄";
      return `${icon} **${a.schemeName || a.name}** — ${a.status}`;
    });
    const text = formatByApproach({
      approach,
      title: `Application Status (${apps.length} Records)`,
      checklist: apps.map(
        (a) =>
          `**${a.schemeName || a.name}**: Current status is **${a.status}** (Track full timeline at \`/dashboard/applications\`).`,
      ),
      conversational: `Here is where your applications stand right now, **${userName}**:\n\n${lines.join("\n")}\n\nClick into **Applications** to view document verification steps or officer remarks.`,
      quickCard: [
        ["Total Applications", String(apps.length)],
        [
          "Approved",
          String(apps.filter((a) => a.status === "Approved").length),
        ],
        [
          "In Progress / Pending",
          String(
            apps.filter(
              (a) => a.status !== "Approved" && a.status !== "Rejected",
            ).length,
          ),
        ],
        ["Workspace", "`/dashboard/applications`"],
      ],
      proTips: [
        "Keep your **Aadhaar e-KYC** and **Bank IFSC** verified in Citizen Profile to avoid SLA delays during officer review.",
        ...lines.slice(0, 3),
      ],
    });
    return {
      text,
      lang,
      actionBtn: {
        label: "Open Applications Tracker",
        to: "/dashboard/applications",
      },
      suggestions: chipsFor("check_application_status", lang),
    };
  }

  if (intent === "list_schemes" || intent === "eligibility") {
    const topSchemes = schemesData.slice(0, 6);
    const deptNameOf = (sc) =>
      sc.department?.name || sc.department || "Government of India";
    const text = formatByApproach({
      approach,
      title:
        intent === "eligibility"
          ? "Scheme Eligibility & Recommendations"
          : "Available Government Welfare Schemes",
      checklist: topSchemes.map(
        (s) =>
          `**${s.name}** (${deptNameOf(s)}) — ${s.description.slice(0, 95)}…`,
      ),
      conversational: `**${userName}**, PRAAMAN integrates ${schemesData.length} central & state schemes. Popular options include **${topSchemes[0]?.name}**, **${topSchemes[1]?.name}**, and **${topSchemes[2]?.name}**. Ask me about any scheme by name for eligibility, documents, and 1-click application guidance!`,
      quickCard: topSchemes
        .slice(0, 4)
        .map((s) => [
          s.name,
          `${deptNameOf(s)} · Apply via /dashboard/apply/${s.id}`,
        ]),
      proTips: [
        "Complete your **Citizen Profile** first so eligibility & form auto-fill match your income, age, and category automatically.",
        `Top picks: ${topSchemes
          .slice(0, 4)
          .map((s) => s.name)
          .join(" · ")}`,
      ],
    });
    return {
      text,
      lang,
      actionBtn: { label: "Explore All Schemes", to: "/dashboard/schemes" },
      suggestions: chipsFor("list_schemes", lang),
    };
  }

  if (intent === "explain_scheme") {
    const lower = trimLower(msg);
    const s =
      (ctx.schemeId && SCHEME_BY_ID[ctx.schemeId]) ||
      schemesData.find((sc) =>
        [
          sc.id.toLowerCase(),
          ...sc.name.toLowerCase().split(" "),
          ...sc.tags.map((t) => t.toLowerCase()),
        ].some((kw) => kw.length > 2 && lower.includes(kw)),
      ) ||
      schemesData[0];

    const deptLabel =
      s.department?.name || s.department || "Government of India";
    const catLabel = s.subcategory?.name || s.category || "Welfare";

    const text = formatByApproach({
      approach,
      title: s.name,
      checklist: [
        `**Department:** ${deptLabel} (${catLabel})`,
        `**Overview:** ${s.description}`,
        "**Prepare:** Aadhaar (e-KYC verified), Bank Account with IFSC, and scheme-specific certificates.",
        `**Apply:** Open \`/dashboard/apply/${s.id}\` and click **"Fetch Entire Form from Profile"** to auto-fill.`,
      ],
      conversational: `**${s.name}** is administered by **${deptLabel}**. ${s.description} When you're ready, open \`/dashboard/apply/${s.id}\` — I can walk you through every step or auto-fill your saved Citizen Profile fields!`,
      quickCard: [
        ["Scheme ID", s.id],
        ["Ministry / Dept", deptLabel],
        ["Category", catLabel],
        ["Tags", (s.tags || []).join(", ")],
        ["Direct Apply Route", `/dashboard/apply/${s.id}`],
      ],
      proTips: [
        `Have your **Citizen Profile** verified before opening \`/dashboard/apply/${s.id}\` so Personal, Bank & Document fields populate automatically.`,
        `Ask me *"What documents are needed for ${s.name}?"* or *"Guide me to fill ${s.name} form"*.`,
      ],
    });
    return {
      text,
      lang,
      actionBtn: {
        label: `Apply to ${s.name}`,
        to: `/dashboard/apply/${s.id}`,
      },
      suggestions: chipsFor("explain_scheme", lang),
    };
  }

  if (
    intent === "verify_identity" ||
    intent === "otp" ||
    intent === "login" ||
    intent === "password_help"
  ) {
    const text = formatByApproach({
      approach,
      title: "Aadhaar e-KYC, DigiLocker & Real-Time OTP Auth",
      checklist: [
        "On `/login` or `/register`, select **Citizen** and click **Sign in / Register with Aadhaar** or **DigiLocker**.",
        "Switch between **Sign In** and **Register New Account** inside the modal.",
        "Enter your **12-digit Aadhaar** (validated live with UIDAI Verhoeff checksum) + **Email** to receive a real-time 6-digit OTP.",
        "Accept the **SHA-256 e-Sign Attestation** (and enter your 6-digit DigiLocker PIN if using DigiLocker) to sign in or register.",
      ],
      conversational: `You can **sign in OR register in real time** via **Aadhaar** or **DigiLocker** right on the Login page! Every OTP is generated cryptographically, sent live to your email, and paired with a SHA-256 e-Sign receipt so your identity is immediately verified across PRAAMAN.`,
      quickCard: [
        [
          "Supported Providers",
          "UIDAI Aadhaar e-KYC · DigiLocker MeriPehchaan",
        ],
        ["Modes", "Both Sign In & New Account Registration"],
        ["Security", "Verhoeff Checksum · 5-Min Live OTP · SHA-256 e-Sign"],
        [
          "Password Reset",
          'Use "Forgot password?" on /login or Profile > Security',
        ],
      ],
      proTips: [
        "If your 12-digit Aadhaar shows a Verhoeff mismatch, double-check the digits before requesting the OTP.",
        "If an email OTP doesn’t arrive within 30 seconds, check Spam/Promotions and click **Resend**.",
        "You can also link a permanent password during Aadhaar/DigiLocker registration.",
      ],
    });
    return { text, lang, suggestions: chipsFor("verify_identity", lang) };
  }

  if (intent === "api_key_help") {
    const text = formatByApproach({
      approach,
      title: "PRAAMAN Middleware & Scoped API Keys",
      checklist: [
        "Administrators create meaningful **Department API Keys** (`prm_gw_...`) bound to specific scopes (`basic`, `identity`, `address`, `education`, `bank`).",
        "Only the **SHA-256 hash** is stored; incoming department requests are verified in constant time (`timingSafeEqual`).",
        "When a citizen runs a command or approves a transfer, PRAAMAN brokers **Site A → Site B** delivery with zero raw PII leakage.",
      ],
      conversational: `Our middleware acts as a **zero-trust bridge** between your Citizen Vault (Site A) and external portals (Site B). Even with a valid API key, a department can ONLY fetch fields that fall inside **both** the API key's scopes AND your active DPDP consent!`,
      quickCard: [
        ["Auth Header", "`X-Praaman-Api-Key: prm_gw_...`"],
        ["Key Storage", "SHA-256 Hash + Masked Prefix (Raw shown once)"],
        ["Site B Demo", "`/mock-b` (Push Receiver) · `/mock-c` (Dept Fetch)"],
      ],
      proTips: [
        'Try typing: *"Transfer my basic and identity data to Health Department"* to see the middleware in action!',
        "You can inspect or revoke any department consent anytime in `/dashboard/data-transfer`.",
      ],
    });
    return {
      text,
      lang,
      actionBtn: {
        label: "Open Data Transfer Hub",
        to: "/dashboard/data-transfer",
      },
      suggestions: chipsFor("api_key_help", lang),
    };
  }

  if (intent === "manual_profile_update") {
    return {
      text: `📝 Opening the interactive **10-Step Citizen Profile Form** right here! Fill any step, verify with OTP, and click Save — everything is AES-256-GCM encrypted before leaving your browser.`,
      lang,
      showInlineForm: true,
      isProfileGuide: true,
      suggestions: chipsFor("form_guidance", lang),
    };
  }

  if (intent === "documents_required") {
    const text = formatByApproach({
      approach,
      title: "Document Vault & Required Certificates",
      checklist: [
        "Identity Proof: Aadhaar Card or PAN Card (verified via e-KYC).",
        "Address & Age Proof: Electricity Bill, Domicile, or Birth Certificate.",
        "Financial & Eligibility: Bank Passbook (IFSC), Income Certificate, or Caste/Academic Certificates.",
        "Upload PDF/JPG/PNG files (< 5 MB) in **Profile > Document Vault** (`/dashboard/profile`).",
      ],
      conversational: `Your **Document Vault** keeps your certificates encrypted and ready so scheme applications can attach them in one click without re-uploading every time.`,
      quickCard: [
        ["Accepted Formats", "PDF, PNG, JPG, WEBP (up to 5 MB)"],
        ["Security", "Safe MIME validation + AES-256 encrypted metadata"],
        [
          "Where to Upload",
          "`/dashboard/profile` (Document Vault tab) or Step 8 of Citizen Profile",
        ],
      ],
      proTips: [
        "If you signed in with **DigiLocker**, your consented e-Aadhaar & PAN records are linked automatically.",
        "Never upload HTML/SVG files — PRAAMAN strictly blocks executable file types.",
      ],
    });
    return {
      text,
      lang,
      actionBtn: { label: "Open Profile & Vault", to: "/dashboard/profile" },
      suggestions: chipsFor("documents_required", lang),
    };
  }

  if (intent.startsWith("module:")) {
    const modId = intent.slice("module:".length);
    const mod = APP_MODULES.find((m) => m.id === modId) || APP_MODULES[0];
    const text = formatByApproach({
      approach,
      title: mod.title,
      checklist: mod.steps,
      conversational: `${mod.summary} You can jump straight there via \`${mod.route}\` — let me know if you want a walkthrough of any field!`,
      quickCard: [
        ["Module", mod.title],
        ["Route", mod.route],
        ["Purpose", mod.summary],
      ],
      proTips: [
        ...mod.steps.slice(0, 2),
        `Shortcut: Use the button below to open **${mod.title}** directly.`,
      ],
    });
    return {
      text,
      lang,
      actionBtn: {
        label: `Open ${mod.title.split("(")[0].trim()}`,
        to: mod.route,
      },
      suggestions: chipsFor(intent, lang),
    };
  }

  // Whole-app intelligent Q&A fallback (never a dull static "I didn't understand")
  const text = formatByApproach({
    approach,
    title: "PRAAMAN Citizen Guide",
    checklist: [
      '**Form & Profile Help:** Ask *"What is missing in my profile?"* or *"Guide me to fill PM-KISAN form"*.',
      '**Department Data Transfer:** Command *"Transfer my basic and address data to Health Department"*.',
      '**Track & Manage:** Ask *"Check my application status"*, *"Explain Ayushman Bharat"*, or *"How does Virtual ID Card work?"*.',
    ],
    conversational: `I’m here for everything across **PRAAMAN Portal**, **${userName}**! Whether you want step-by-step help filling a form, checking scheme eligibility, verifying Aadhaar/DigiLocker, or sending verified data from Site A to a linked department, just ask in plain words.`,
    quickCard: [
      [
        "Available Modules",
        "Dashboard · Citizen Profile · Schemes · Apply · Data Transfer · ID Card · Audit Log",
      ],
      [
        "Try Asking",
        '"Help me fill a scheme application" or "Send my data to Scholarship Dept"',
      ],
      [
        "Supported Languages",
        "English, Hindi, Marathi, Tamil, Telugu, Punjabi, Gujarati",
      ],
    ],
    proTips: [
      'Try typing **"Transfer my data to Health Department"** to trigger a real API-key middleware transfer.',
      'Try typing **"Guide me to fill a form"** to inspect your live profile completion gaps.',
    ],
  });
  return { text, lang, suggestions: chipsFor("greet", lang) };
}

// ===========================================================================
// 8. EXPORTED ENTRY POINTS (SYNC + ASYNC COMMAND EXECUTION)
// ===========================================================================

export function handleUserMessage(msg, ctx = {}) {
  const lang = detectLanguage(msg);
  if (!msg || !String(msg).trim()) {
    return respondWholeAppTopic("greet", "", lang, ctx);
  }

  const intent = matchIntent(msg);
  if (intent === "form_guidance") {
    return respondFormGuidance(msg, lang, ctx);
  }
  if (intent === "data_transfer_command") {
    return respondMiddlewareGuideSync(msg, lang, ctx);
  }
  return respondWholeAppTopic(intent, msg, lang, ctx);
}

/**
 * Async entry point used by AI chat UIs to execute real middleware commands
 * (e.g., Site A -> Site B transfers & linked department direct fetch on user command).
 */
export async function handleUserMessageAsync(msg, ctx = {}) {
  const lang = detectLanguage(msg);
  if (!msg || !String(msg).trim()) {
    return respondWholeAppTopic("greet", "", lang, ctx);
  }

  const intent = matchIntent(msg);
  if (intent === "data_transfer_command") {
    const dept = detectTargetDepartmentFromText(msg);
    const { approach } = pickApproach("data_transfer_command", ctx);

    if (!dept) {
      return respondMiddlewareGuideSync(msg, lang, ctx);
    }

    const uid = ctx.user?.uid;
    if (!uid) {
      return {
        text: `🔐 Please sign in first so I can authenticate and transfer your verified data to **${dept.name}** using your consent & middleware API key.`,
        lang,
        actionBtn: { label: "Sign In / Register", to: "/login" },
        suggestions: chipsFor("data_transfer_command", lang),
      };
    }

    try {
      const requestedScopes = detectRequestedScopesFromText(
        msg,
        dept.defaultScopes,
      );
      const bridge = await resolveDepartmentBridge(dept.id);
      const record = await executeMiddlewareTransfer({
        citizenUid: uid,
        citizenName:
          ctx.user?.name || ctx.user?.profile?.basic?.fullName || "Citizen",
        citizenProfile: ctx.user?.profile || {},
        departmentId: dept.id,
        requestedScopes,
        direction: /\b(fetch|pull)\b/i.test(msg) ? "pull" : "push",
      });

      // Also persist consent & transfer in citizen's own Firestore/local ledger
      try {
        await backend.grantConsent(
          uid,
          {
            id: dept.id,
            name: dept.name,
            purpose: `User-commanded AI Middleware Bridge (${record.direction})`,
            duration: "Command-scoped session (90 days)",
            fieldLabels: Object.fromEntries(
              record.allowedFields.map((f) => [f, f]),
            ),
          },
          record.allowedFields,
        );
        await backend.transferData(uid, {
          department: { id: dept.id, name: dept.name },
          fields: record.allowedFields,
          snapshot: record.payloadPreview,
          skipMiddlewareBridge: true,
        });
      } catch {
        // Non-blocking audit mirror
      }

      const text = formatByApproach({
        approach,
        title: `Middleware Transfer Complete → ${dept.name}`,
        checklist: [
          `**Transfer Reference:** \`${record.transferId}\` (${record.direction === "pull" ? "Department Direct Fetch" : "Site A → Site B Push"})`,
          `**Middleware API Key Used:** \`${bridge?.keyRecord?.keyPrefix || record.apiKeyPrefix}\``,
          `**Consented Scopes Shared:** ${record.allowedFields.join(", ")}`,
          `**Zero-Leakage Masked:** ${record.blockedFields.slice(0, 5).join(", ")}`,
          `**SHA-256 Signature:** \`${record.signature.slice(0, 20)}…\``,
        ],
        conversational: `Done! On your command, PRAAMAN Middleware authenticated **${dept.name}** via API key \`${record.apiKeyPrefix}\`, verified your consent, and transmitted **${record.allowedFields.join(", ")}** to Site B (Reference: \`${record.transferId}\`). Sensitive fields (${record.blockedFields.slice(0, 3).join(", ")}) were strictly redacted.`,
        quickCard: [
          ["Status", "Completed & Audit-Logged"],
          ["Transfer ID", record.transferId],
          ["Linked Department", dept.name],
          ["API Key Prefix", record.apiKeyPrefix],
          ["Shared Scopes", record.allowedFields.join(", ")],
          ["Redacted", record.blockedFields.slice(0, 4).join(", ")],
        ],
        proTips: [
          `Inspect this live delivery on **Site B (/mock-b)** or **Data Transfer (/dashboard/data-transfer)**.`,
          `SHA-256 Digest: \`${record.signature.slice(0, 24)}…\` guarantees payload integrity.`,
          "You can revoke this consent anytime under Active Consents.",
        ],
      });

      return {
        text,
        lang,
        transferRecord: record,
        actionBtn: {
          label: "View in Data Transfer",
          to: "/dashboard/data-transfer",
        },
        suggestions: chipsFor("data_transfer_command", lang),
      };
    } catch (err) {
      return {
        text: `⚠️ Middleware transfer to **${dept.name}** could not complete: ${err?.message || "Unknown error"}.`,
        lang,
        actionBtn: {
          label: "Open Data Transfer Wizard",
          to: "/dashboard/data-transfer",
        },
        suggestions: chipsFor("data_transfer_command", lang),
      };
    }
  }

  return handleUserMessage(msg, ctx);
}

export function handleQuickCommand(cmd, ctx = {}) {
  if (!cmd || typeof cmd !== "string") return null;
  const trimmed = cmd.trim().toLowerCase();

  const quickMap = {
    check_application_status: "check_application_status",
    list_schemes: "list_schemes",
    explain_scheme: "explain_scheme",
    verify_identity: "verify_identity",
    documents_required: "documents_required",
    password_help: "password_help",
    login: "login",
    eligibility: "eligibility",
    form_guidance: "form_guidance",
    data_transfer_command: "data_transfer_command",
    api_key_help: "api_key_help",
    manual_profile_update: "manual_profile_update",
    help: "help",
    greet: "greet",
    thanks: "thanks",
  };

  const intent = quickMap[trimmed];
  if (!intent) return null;

  const fakeMsg =
    intent === "explain_scheme" && ctx.schemeId
      ? `tell me about ${SCHEME_BY_ID[ctx.schemeId]?.name || ctx.schemeId}`
      : trimmed;

  const lang = detectLanguage(fakeMsg) || "en";
  if (intent === "form_guidance")
    return respondFormGuidance(fakeMsg, lang, ctx);
  if (intent === "data_transfer_command")
    return respondMiddlewareGuideSync(fakeMsg, lang, ctx);
  return respondWholeAppTopic(intent, fakeMsg, lang, ctx);
}

/**
 * Strips raw PII from decrypted client profile before sending over network to /api/ai/chat.
 */
export function redactClientProfileForAi(profile = {}) {
  const cp = profile || {};
  const basic = cp.basic || {};
  const addr = cp.address?.current || cp.address || {};
  const identity = cp.identity || {};
  const bank = cp.bank || {};
  const edu = cp.education || {};
  const emp = cp.employment || {};
  const fam = cp.family || {};

  let age = null;
  if (basic.dob) {
    const dt = new Date(basic.dob);
    if (!Number.isNaN(dt.getTime())) {
      const now = new Date();
      let computed = now.getFullYear() - dt.getFullYear();
      const mDiff = now.getMonth() - dt.getMonth();
      if (mDiff < 0 || (mDiff === 0 && now.getDate() < dt.getDate())) {
        computed -= 1;
      }
      if (computed >= 0 && computed <= 120) age = computed;
    }
  }

  const rawDocNum = String(identity.docNumber || identity.aadhaarNumber || "");
  const safeMask =
    identity.aadhaarMask ||
    (rawDocNum.replace(/\D/g, "").length >= 4 ? maskAadhaar(rawDocNum) : "");

  return {
    basic: {
      fullName: basic.fullName || "",
      gender: basic.gender || "",
      age,
      domicile: basic.domicile || addr.state || "",
      preferredLanguage: basic.preferredLanguage || "",
    },
    address: {
      district: addr.district || "",
      state: addr.state || "",
    },
    identity: {
      aadhaarMask: safeMask,
      verified: Boolean(identity.verified || identity.aadhaarVerified || safeMask),
      panProvided: Boolean(identity.panNumber),
    },
    bank: {
      bankName: bank.bankName || "",
      ifscPrefix: bank.ifsc ? String(bank.ifsc).slice(0, 4) : "",
      verified: Boolean(bank.verified || (bank.bankName && bank.ifsc)),
      accountProvided: Boolean(bank.accountNumber),
    },
    education: {
      level: edu.level || edu.highestQualification || "",
      highestQualification: edu.highestQualification || edu.level || "",
      institution: edu.institution || "",
      occupation: edu.occupation || emp.jobRole || "",
    },
    employment: {
      status: emp.status || emp.employmentStatus || "",
      jobRole: emp.jobRole || emp.occupation || "",
      annualIncome: emp.annualIncome || bank.annualIncome || "",
    },
    family: {
      memberCount: Array.isArray(fam.members)
        ? fam.members.length
        : Number(fam.memberCount || fam.count || (fam.fatherName || fam.motherName ? 2 : 0)),
    },
    land: cp.land?.acres || cp.land?.surveyNumber ? { hasLand: true } : {},
    digilockerLinked: Boolean(cp.digilockerLinked),
  };
}

/**
 * Real-time Zero-Key Streaming AI Client (SSE via POST /api/ai/chat) with automatic
 * fallback to deterministic local guidance when offline or unreachable.
 */
export async function fetchAiCapabilities() {
  try {
    const res = await fetch(`${getBackendBaseUrl()}/api/ai/capabilities`);
    if (res.ok) {
      const json = await res.json();
      return {
        ...json,
        webgpuSupportedClientSide: hasWebGpuSupport(),
      };
    }
  } catch {
    // offline fallback
  }
  return {
    offlineMode: true,
    activeProvider: "offline-fallback",
    activeModel: "praaman-offline-rules",
    engine: "hybrid-live-db",
    engineDisplay: "Offline mode, limited answers",
    webgpuSupportedClientSide: hasWebGpuSupport(),
  };
}

export async function sendAiFeedback({ mode = "helpful", topic = "general", note = "" } = {}) {
  try {
    const token = await getFirebaseBearerToken();
    if (!token) return null;
    const res = await fetch(`${getBackendBaseUrl()}/api/ai/feedback`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mode, topic, note }),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

export async function streamAiAssistantReply({
  message,
  history = [],
  chatContext = {},
  attachments = [],
  executedActions = [],
  requestedApproach = "",
  preferWebGpu = false,
  onThinking,
  onToolStart,
  onToolResult,
  onToken,
  onDone,
  signal,
} = {}) {
  const cleanMsg = String(message || "").trim();
  const baseLang =
    detectLanguage(cleanMsg) ||
    (typeof window !== "undefined" && window.localStorage?.getItem("site_language")) ||
    "en";

  const safeHistory = (Array.isArray(history) ? history : [])
    .filter((m) => m && m.text)
    .slice(-16)
    .map((m) => ({
      role: m.role === "user" ? "user" : "ai",
      text: String(m.text).slice(0, 900),
    }));

  const safeAttachments = (Array.isArray(attachments) ? attachments : []).map((a) => ({
    name: a?.name || "document",
    type: a?.type || "doc",
    size: a?.size || "",
  }));

  const safeApps = Array.isArray(chatContext.applications)
    ? chatContext.applications.slice(0, 20).map((a) => ({
        appId: a.appId || a.id || "",
        schemeId: a.schemeId || "",
        schemeName: a.schemeName || "",
        department: a.department || "",
        status: a.status || "Pending",
        currentStep: a.currentStep || 1,
        totalSteps: a.totalSteps || 4,
        steps: Array.isArray(a.steps) ? a.steps : [],
        slaHours: a.slaHours || 72,
        remarks: a.remarks || a.desc || "",
        dateApplied: a.dateApplied || "",
      }))
    : [];

  const redactedProfile = chatContext.user?.profile
    ? redactClientProfileForAi(chatContext.user.profile)
    : null;

  // Read-only intake of document text + pre-hint (NO premature mutation; LLM decides tools)
  const intake =
    attachments.length > 0
      ? await extractDocumentsForAi({ attachments, message: cleanMsg })
      : { documentsText: [], regexPreHint: null };

  // Optional Browser WebGPU Engine (@mlc-ai/web-llm) when activated and loaded
  const webGpuState = getWebLlmState();
  if (preferWebGpu && webGpuState.ready) {
    try {
      const thinkingList = [];
      const webRes = await runWebLlmAgentTurn({
        message: cleanMsg,
        history: safeHistory,
        documentsText: intake.documentsText,
        sanitizedProfile: redactedProfile || {},
        applications: safeApps,
        user: chatContext.user,
        onThinking: (st) => {
          thinkingList.push(st);
          onThinking?.(st, [...thinkingList]);
        },
        onToolStart,
        onToolResult,
        onToken,
      });
      const finalWeb = {
        text: webRes.text,
        thinkingSteps: thinkingList,
        engine: "webgpu",
        model: webRes.model,
        engineDisplay: webRes.engineDisplay,
        offlineMode: false,
        toolResults: webRes.toolResults || [],
        lang: baseLang,
      };
      onDone?.(finalWeb);
      return finalWeb;
    } catch (webErr) {
      onThinking?.(
        {
          phase: "webgpu_fallback",
          label: "Browser WebGPU Fallback",
          detail: `${webErr?.message || "WebGPU failed"} — switching to server provider chain...`,
        },
        [],
      );
    }
  }

  const bodyPayload = {
    message: cleanMsg,
    lang: baseLang,
    history: safeHistory,
    documentsText: intake.documentsText,
    clientProfile: redactedProfile,
    clientApplications: safeApps,
    attachments: safeAttachments,
    executedActions: Array.isArray(executedActions) ? executedActions : [],
    requestedApproach: String(requestedApproach || ""),
  };

  const callSse = async (forceRefreshToken = false) => {
    const headers = { "Content-Type": "application/json" };
    if (chatContext.user?.uid) {
      const token = await getFirebaseBearerToken(forceRefreshToken).catch(() => null);
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    return fetch(`${getBackendBaseUrl()}/api/ai/chat`, {
      method: "POST",
      headers,
      body: JSON.stringify(bodyPayload),
      signal,
    });
  };

  try {
    let response = await callSse(false);
    if (response.status === 401 && chatContext.user?.uid) {
      response = await callSse(true);
    }

    if (!response.ok || !response.body) {
      throw new Error(`AI stream HTTP ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let accumulatedText = "";
    const thinkingSteps = [];
    const toolResults = [];
    let doneMeta = {};

    const processEventBlock = (block) => {
      if (!block.trim()) return;
      let eventType = "message";
      const dataLines = [];
      for (const rawLine of block.split(/\r?\n/)) {
        if (rawLine.startsWith("event:")) {
          eventType = rawLine.slice(6).trim();
        } else if (rawLine.startsWith("data:")) {
          dataLines.push(rawLine.slice(5).trim());
        }
      }
      if (dataLines.length === 0) return;

      let parsed;
      try {
        parsed = JSON.parse(dataLines.join("\n"));
      } catch {
        return;
      }

      if (eventType === "thinking") {
        thinkingSteps.push(parsed);
        onThinking?.(parsed, [...thinkingSteps]);
      } else if (eventType === "tool_start") {
        onToolStart?.(parsed?.tools || []);
      } else if (eventType === "tool_result") {
        toolResults.push(parsed);
        onToolResult?.(parsed, [...toolResults]);
      } else if (eventType === "token" && parsed?.token) {
        accumulatedText += parsed.token;
        onToken?.(parsed.token, accumulatedText);
      } else if (eventType === "done") {
        doneMeta = parsed || {};
      } else if (eventType === "error") {
        throw new Error(parsed?.error || "SSE AI error");
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() || "";
      for (const block of blocks) {
        processEventBlock(block);
      }
    }
    if (buffer.trim()) processEventBlock(buffer);

    if (!accumulatedText.trim()) {
      throw new Error("Empty SSE AI output");
    }

    const finalToolResults =
      Array.isArray(doneMeta.toolResults) && doneMeta.toolResults.length > 0
        ? doneMeta.toolResults
        : toolResults;

    const result = {
      text: accumulatedText,
      thinkingSteps:
        Array.isArray(doneMeta.thinkingSteps) && doneMeta.thinkingSteps.length > 0
          ? doneMeta.thinkingSteps
          : thinkingSteps,
      toolResults: finalToolResults,
      engine: doneMeta.engine || "hybrid-live-db",
      model: doneMeta.model || "praaman-offline-rules",
      engineDisplay: doneMeta.engineDisplay || "Offline mode, limited answers",
      offlineMode: Boolean(doneMeta.offlineMode),
      approach: doneMeta.approach || "conversational",
      intent: doneMeta.intent || "general_copilot",
      learningCount: doneMeta.learningCount || 0,
      actionBtn: doneMeta.actionBtn || undefined,
      suggestions: doneMeta.suggestions || undefined,
      isProfileGuide: Boolean(doneMeta.isProfileGuide),
      showInlineForm: Boolean(doneMeta.showInlineForm),
      piiShield: doneMeta.piiShield || { zeroExternalApiKey: true },
      lang: baseLang,
    };
    onDone?.(result);
    return result;
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    const localStep = {
      phase: "offline_fallback",
      label: "Offline mode, limited answers",
      detail: "Server unavailable; answering from on-device fallback rules.",
    };
    onThinking?.(localStep, [localStep]);
    const fallback = await handleUserMessageAsync(cleanMsg, chatContext);
    const fullText = fallback?.text || "I'm ready to help with PRAAMAN services.";
    onToken?.(fullText, fullText);
    const wrapped = {
      ...fallback,
      thinkingSteps: [localStep],
      toolResults: [],
      engine: "local-browser-fallback",
      model: "praaman-client-rules",
      engineDisplay: "Offline mode, limited answers",
      offlineMode: true,
      piiShield: { zeroExternalApiKey: true },
    };
    onDone?.(wrapped);
    return wrapped;
  }
}
