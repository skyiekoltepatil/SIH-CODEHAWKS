import { auth } from "../firebase.js";
import backend from "./bharatBackend.js";
import { getBackendBaseUrl, getFirebaseBearerToken } from "./dockerApi.js";

const STOPWORD_NAMES =
  /^(wrong|missing|empty|blank|pending|verified|not|what|why|how|same|different|here|there|good|bad|ok|okay|profile|form|application|scheme|data|document|details)$/i;

function titleCaseName(name = "") {
  return String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function normalizeDob(raw = "") {
  const s = String(raw || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }
  return s;
}

/**
 * Lightweight client regex extractor kept ONLY as a pre-hint / override signal for the LLM.
 * No longer runs mutations before the LLM reasons.
 */
export function parseTextFieldOverrides(rawText = "") {
  const text = String(rawText || "").trim();
  if (!text) return { patch: {}, updatedKeys: [] };

  const patch = {
    basic: {},
    identity: {},
    address: {},
    bank: {},
    education: {},
    employment: {},
    family: {},
  };
  const updatedKeys = [];

  const setField = (sec, key, val) => {
    const clean = String(val || "")
      .trim()
      .replace(/[.,;]+$/, "")
      .trim();
    if (!clean) return;
    patch[sec][key] = clean;
    updatedKeys.push(`${sec}.${key}`);
  };

  const kvRules = [
    {
      sec: "basic",
      key: "fullName",
      regex:
        /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:full\s*name|applicant\s*name|citizen\s*name|(?<!father'?s?\s)(?<!mother'?s?\s)(?<!bank\s)(?<!scheme\s)name)\s*(?::-|:|=|\bis\b|\bas\b|\bto\b)\s*([A-Za-z][A-Za-z .'-]{1,50}?)(?=\s*(?:\n|,|;|\b(?:and|my|for|to|with|dob|email|phone|mobile|state|district|pin|pincode|aadhaar|pan|bank|ifsc|account|occupation|income)\b|$))/gi,
      transform: titleCaseName,
    },
    {
      sec: "basic",
      key: "dob",
      regex:
        /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:dob|date\s*of\s*birth|birth\s*date|born\s*on)\s*(?::-|:|=|\bis\b|\bas\b|\bto\b)?\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{4})/gi,
      transform: normalizeDob,
    },
    {
      sec: "basic",
      key: "gender",
      regex:
        /(?:^|[\n,;]\s*|\b)(?:my\s+)?gender\s*(?::-|:|=|\bis\b|\bto\b)\s*(Male|Female|Other|Non-Binary)/gi,
      transform: titleCaseName,
    },
    {
      sec: "address",
      key: "line1",
      regex:
        /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:address|street|house|line1)\s*(?::-|:|=|\bis\b|\bto\b)\s*([^\n;]{4,120})/gi,
    },
    {
      sec: "address",
      key: "district",
      regex:
        /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:district|city)\s*(?::-|:|=|\bis\b|\bto\b)\s*([A-Za-z .'-]{2,40})/gi,
      transform: titleCaseName,
    },
    {
      sec: "address",
      key: "state",
      regex:
        /(?:^|[\n,;]\s*|\b)(?:my\s+)?state\s*(?::-|:|=|\bis\b|\bto\b)\s*([A-Za-z .'-]{2,40})/gi,
      transform: titleCaseName,
    },
    {
      sec: "bank",
      key: "bankName",
      regex:
        /(?:^|[\n,;]\s*|\b)(?:my\s+)?bank(?:\s*name)?\s*(?::-|:|=|\bis\b|\bto\b)\s*([A-Za-z0-9 &.'-]{2,60}?)(?=\s*(?:\n|,|;|\b(?:and|ifsc|account)\b|$))/gi,
    },
    {
      sec: "education",
      key: "highestQualification",
      regex:
        /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:education|qualification|highest\s*qualification|degree|course)\s*(?::-|:|=|\bis\b|\bto\b)\s*([^\n,;]{2,60})/gi,
    },
    {
      sec: "employment",
      key: "jobRole",
      regex:
        /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:occupation|job|profession|work|role)\s*(?::-|:|=|\bis\b|\bto\b)\s*([^\n,;]{2,60})/gi,
    },
    {
      sec: "employment",
      key: "annualIncome",
      regex:
        /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:annual\s*income|income|salary)\s*(?::-|:|=|\bis\b|\bto\b)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?(?:\s*(?:lakh|lac)s?)?)/gi,
    },
  ];

  for (const rule of kvRules) {
    const matches = [...text.matchAll(rule.regex)];
    if (matches.length > 0) {
      const valRaw = matches[matches.length - 1][1];
      if (rule.key === "fullName" && STOPWORD_NAMES.test(valRaw.trim()))
        continue;
      setField(
        rule.sec,
        rule.key,
        rule.transform ? rule.transform(valRaw) : valRaw,
      );
    }
  }

  const emailMatch = text.match(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
  );
  if (emailMatch) setField("basic", "email", emailMatch[0].toLowerCase());

  const phoneMatch = text.match(/(?:\+91[\s-]?)?\b([6-9]\d{9})\b/);
  if (phoneMatch) setField("basic", "mobile", phoneMatch[1]);

  const aadhaarMatch = text.match(/\b(\d{4}[\s-]?\d{4}[\s-]?\d{4})\b/);
  if (aadhaarMatch) {
    const digits = aadhaarMatch[1].replace(/\D/g, "");
    if (digits.length === 12) setField("identity", "docNumber", digits);
  }

  const panMatch = text.match(/\b([A-Z]{5}\d{4}[A-Z])\b/i);
  if (panMatch) setField("identity", "panNumber", panMatch[1].toUpperCase());

  const ifscMatch = text.match(/\b([A-Z]{4}0[A-Z0-9]{6})\b/i);
  if (ifscMatch) setField("bank", "ifsc", ifscMatch[1].toUpperCase());

  const acctMatch = text.match(
    /\b(?:account|acct|a\/c|acc\s*no)\s*(?::-|:|=|#|\bis\b)?\s*(\d{9,18})\b/i,
  );
  if (acctMatch) setField("bank", "accountNumber", acctMatch[1]);

  const pinMatch = text.match(
    /\b(?:pin\s*code|pincode|pin)\s*(?::-|:|=|\bis\b)?\s*(\d{6})\b/i,
  );
  if (pinMatch) setField("address", "pincode", pinMatch[1]);

  for (const k of Object.keys(patch)) {
    if (Object.keys(patch[k]).length === 0) delete patch[k];
  }

  return { patch, updatedKeys: Array.from(new Set(updatedKeys)) };
}

export function mergeProfileWithPatch(existingCp = {}, patch = {}, user = {}) {
  const merged = {
    ...(existingCp || {}),
    basic: { ...(existingCp?.basic || {}), ...(patch.basic || {}) },
    identity: { ...(existingCp?.identity || {}), ...(patch.identity || {}) },
    address: {
      ...(existingCp?.address || {}),
      ...(patch.address || {}),
      current: {
        ...(existingCp?.address?.current || {}),
        ...(patch.address || {}),
      },
    },
    bank: { ...(existingCp?.bank || {}), ...(patch.bank || {}) },
    education: { ...(existingCp?.education || {}), ...(patch.education || {}) },
    employment: {
      ...(existingCp?.employment || {}),
      ...(patch.employment || {}),
    },
    family: { ...(existingCp?.family || {}), ...(patch.family || {}) },
  };
  if (merged.basic.fullName) merged.basic.nameAsPerId = merged.basic.fullName;
  else if (user?.name) merged.basic.fullName = user.name;
  if (!merged.basic.email && user?.email) merged.basic.email = user.email;
  if (
    merged.bank.bankName &&
    !merged.bank.accountHolder &&
    merged.basic.fullName
  ) {
    merged.bank.accountHolder = merged.basic.fullName;
  }
  return merged;
}

/**
 * Pure read-only extraction stage: reads attached JSON/TXT/CSV/PDF/DOCX/images so the LLM
 * gets full extracted content and pre-hints before deciding on any tool calls.
 */
export async function extractDocumentsForAi({
  attachments = [],
  message = "",
} = {}) {
  const documentsText = [];

  for (const att of attachments || []) {
    const file = att?.file;
    if (!(file instanceof File)) continue;
    const name = String(file.name || "document");
    const lower = name.toLowerCase();

    if (
      lower.endsWith(".json") ||
      lower.endsWith(".txt") ||
      lower.endsWith(".csv")
    ) {
      try {
        const rawText = await file.text();
        const preHint = parseTextFieldOverrides(rawText);
        documentsText.push({
          fileName: name,
          sourceKind: lower.endsWith(".json")
            ? "json"
            : lower.endsWith(".csv")
              ? "csv"
              : "text",
          rawText: rawText.slice(0, 8000),
          docPreHint: preHint.patch,
        });
        continue;
      } catch {
        // fall through to backend parser
      }
    }

    try {
      const fd = new FormData();
      fd.append("file", file, name);
      if (message) fd.append("inlineText", message);
      const token = await getFirebaseBearerToken().catch(() => null);
      const res = await fetch(`${getBackendBaseUrl()}/api/ai/parse-document`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      if (res.ok) {
        const json = await res.json();
        documentsText.push({
          fileName: name,
          sourceKind: json.sourceKind || att.type || "document",
          rawText: String(json.rawText || "").slice(0, 8000),
          docPreHint: json.docPreHint || json.patch || {},
        });
      } else {
        documentsText.push({
          fileName: name,
          sourceKind: att.type || "document",
          rawText: "",
          docPreHint: {},
        });
      }
    } catch {
      documentsText.push({
        fileName: name,
        sourceKind: att.type || "document",
        rawText: "",
        docPreHint: {},
      });
    }
  }

  return {
    documentsText,
    regexPreHint: parseTextFieldOverrides(message),
  };
}

/**
 * Applies verified server tool_result mutations to client state, re-encrypts client AES-256-GCM cache,
 * and emits real-time UI refresh events without page reloads.
 */
export async function syncToolResultToClient({
  toolResult,
  user = null,
  existingProfile = {},
  onProfileUpdated,
  onApplicationCreated,
  onTransferCompleted,
} = {}) {
  if (!toolResult || !toolResult.ok) return existingProfile;

  if (
    (toolResult.tool === "update_profile" || toolResult.tool === "fill_form") &&
    toolResult.appliedPatch
  ) {
    const merged = mergeProfileWithPatch(
      existingProfile,
      toolResult.appliedPatch,
      user,
    );
    onProfileUpdated?.(merged);

    if (user?.uid && auth.currentUser) {
      // Sync client-encrypted vault blob cleanly alongside server PostgreSQL columns
      backend
        .saveProfile(user.uid, merged, { profileSavedAt: Date.now() })
        .catch(() => {});
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("praaman:profile-updated", {
          detail: {
            profile: merged,
            updatedKeys: toolResult.updatedFields || [],
          },
        }),
      );
    }
    return merged;
  }

  if (toolResult.tool === "apply_scheme" && toolResult.application) {
    onApplicationCreated?.(toolResult.application);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("praaman:applications-updated", {
          detail: toolResult.application,
        }),
      );
    }
  }

  if (toolResult.tool === "transfer_data" && toolResult.transfer) {
    onTransferCompleted?.(toolResult.transfer);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("praaman:transfer-complete", {
          detail: toolResult.transfer,
        }),
      );
    }
  }

  return existingProfile;
}
