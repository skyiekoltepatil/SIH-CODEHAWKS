import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Puducherry",
  "Chandigarh",
];

function decodeXmlEntities(str = "") {
  return String(str)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

/**
 * Pure-Node ZIP Central Directory reader for extracting word/document.xml from .docx buffers.
 */
export function extractTextFromDocxBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) return "";

  // Locate End of Central Directory (PK\x05\x06)
  let eocdOffset = -1;
  const minOffset = Math.max(0, buf.length - 65558);
  for (let i = buf.length - 22; i >= minOffset; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return "";

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  let pos = cdOffset;
  let xmlText = "";

  for (let idx = 0; idx < totalEntries && pos + 46 <= buf.length; idx += 1) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compressedSize = buf.readUInt32LE(pos + 20);
    const fileNameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOffset = buf.readUInt32LE(pos + 42);
    const fileName = buf.toString("utf8", pos + 46, pos + 46 + fileNameLen);

    if (fileName === "word/document.xml" && localHeaderOffset + 30 <= buf.length) {
      const lfhNameLen = buf.readUInt16LE(localHeaderOffset + 26);
      const lfhExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
      const slice = buf.subarray(dataStart, dataStart + compressedSize);
      const rawXml =
        method === 8
          ? zlib.inflateRawSync(slice).toString("utf8")
          : method === 0
            ? slice.toString("utf8")
            : "";
      if (rawXml) {
        xmlText = decodeXmlEntities(
          rawXml
            .replace(/<\/w:p>/g, "\n")
            .replace(/<w:tab[^>]*\/>/g, " ")
            .replace(/<w:br[^>]*\/>/g, "\n")
            .replace(/<[^>]+>/g, " "),
        )
          .replace(/[ \t]+/g, " ")
          .replace(/\n\s+/g, "\n")
          .trim();
      }
      break;
    }

    pos += 46 + fileNameLen + extraLen + commentLen;
  }

  return xmlText;
}

function decodePdfLiteralString(s = "") {
  return String(s)
    .replace(/\\([nrtbf()\\])/g, (_m, ch) => {
      if (ch === "n") return "\n";
      if (ch === "r") return "\r";
      if (ch === "t") return "\t";
      return ch;
    })
    .replace(/\\(\d{1,3})/g, (_m, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function collectPdfTextOperators(textBlock = "") {
  const chunks = [];
  // Simple literal string Tj
  const tjRegex = /\(((?:\\.|[^\\)])*)\)\s*Tj/g;
  let match;
  while ((match = tjRegex.exec(textBlock)) !== null) {
    chunks.push(decodePdfLiteralString(match[1]));
  }
  // Array string TJ
  const tjArrRegex = /\[([^\]]+)\]\s*TJ/g;
  while ((match = tjArrRegex.exec(textBlock)) !== null) {
    const inner = match[1];
    const litRegex = /\(((?:\\.|[^\\)])*)\)/g;
    let part;
    const lineParts = [];
    while ((part = litRegex.exec(inner)) !== null) {
      lineParts.push(decodePdfLiteralString(part[1]));
    }
    if (lineParts.length) chunks.push(lineParts.join(""));
  }
  return chunks.join("\n").trim();
}

/**
 * Pure-Node PDF text stream extractor supporting both plain and FlateDecode streams.
 */
export function extractTextFromPdfBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) return "";
  const latin = buf.toString("latin1");
  const collected = [];

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match;
  while ((match = streamRegex.exec(latin)) !== null) {
    const rawBody = Buffer.from(match[1], "latin1");
    let decoded = "";
    try {
      decoded = zlib.inflateSync(rawBody).toString("latin1");
    } catch {
      decoded = rawBody.toString("latin1");
    }
    const extracted = collectPdfTextOperators(decoded);
    if (extracted) {
      collected.push(extracted);
    }
  }

  if (collected.length > 0) {
    return collected.join("\n").trim();
  }

  // Fallback: direct printable ASCII text lines from uncompressed/simple PDFs
  const fallback = collectPdfTextOperators(latin);
  if (fallback) return fallback;

  return latin
    .replace(/[^\x20-\x7E\n\r]/g, " ")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.includes(":") && l.length < 160)
    .join("\n");
}

/**
 * Runs local offline Tesseract OCR on uploaded images inside Docker/Railway (zero API keys).
 */
export async function extractTextFromImageBuffer(buf, ext = ".png") {
  if (!Buffer.isBuffer(buf) || buf.length === 0) return "";
  const safeExt = [".png", ".jpg", ".jpeg", ".webp", ".bmp"].includes(ext.toLowerCase())
    ? ext.toLowerCase()
    : ".png";
  const tmpFile = path.join(
    os.tmpdir(),
    `praaman-ocr-${crypto.randomBytes(6).toString("hex")}${safeExt}`,
  );
  try {
    await fs.writeFile(tmpFile, buf);
    const { stdout } = await execFileAsync(
      "tesseract",
      [tmpFile, "stdout", "-l", "eng", "--psm", "6"],
      { timeout: 12000, maxBuffer: 2 * 1024 * 1024 },
    );
    return String(stdout || "").trim();
  } catch {
    // Graceful fallback when tesseract binary isn't installed on dev host
    const latin = buf.toString("utf8").replace(/[^\x20-\x7E\n]/g, " ");
    return latin
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => /:|aadhaar|pan|name|ifsc|bank/i.test(l) && l.length < 140)
      .join("\n");
  } finally {
    await fs.unlink(tmpFile).catch(() => {});
  }
}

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
 * Parses structured Citizen Profile fields from raw document text AND conversational text overrides.
 * Supports patterns like: "my name :- graul", "Name: Aarav Sharma", "update my name as grual",
 * "state is Maharashtra", "bank: SBI", Aadhaar, PAN, IFSC, pincode, email, mobile, etc.
 */
export function parseStructuredFieldsFromText(rawText = "") {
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

  const setField = (section, key, val) => {
    const clean = String(val || "").trim().replace(/[.,;]+$/, "").trim();
    if (!clean) return;
    patch[section][key] = clean;
    updatedKeys.push(`${section}.${key}`);
  };

  // Line-based KV + explicit conversational separators (e.g. "my name :- graul", "Name: Amit")
  const kvPatterns = [
    {
      section: "basic",
      key: "fullName",
      regex: /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:full\s*name|applicant\s*name|citizen\s*name|(?<!father'?s?\s)(?<!mother'?s?\s)(?<!bank\s)(?<!scheme\s)name)\s*(?::-|:|=|\bis\b|\bas\b|\bto\b)\s*([A-Za-z][A-Za-z .'-]{1,60}?)(?=\s*(?:\n|,|;|\b(?:and|my|for|to|with|dob|email|phone|mobile|state|district|pin|pincode|aadhaar|pan|bank|ifsc|account|occupation|income)\b|$))/gi,
      transform: titleCaseName,
    },
    {
      section: "basic",
      key: "dob",
      regex: /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:dob|date\s*of\s*birth|birth\s*date|born\s*on)\s*(?::-|:|=|\bis\b|\bas\b|\bto\b)?\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{4})/gi,
      transform: normalizeDob,
    },
    {
      section: "basic",
      key: "gender",
      regex: /(?:^|[\n,;]\s*|\b)(?:my\s+)?gender\s*(?::-|:|=|\bis\b|\bto\b)\s*(Male|Female|Other|Non-Binary)/gi,
      transform: titleCaseName,
    },
    {
      section: "address",
      key: "line1",
      regex: /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:address|street|house|line1)\s*(?::-|:|=|\bis\b|\bto\b)\s*([^\n;]{4,120})/gi,
    },
    {
      section: "address",
      key: "district",
      regex: /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:district|city)\s*(?::-|:|=|\bis\b|\bto\b)\s*([A-Za-z .'-]{2,40})/gi,
      transform: titleCaseName,
    },
    {
      section: "address",
      key: "state",
      regex: /(?:^|[\n,;]\s*|\b)(?:my\s+)?state\s*(?::-|:|=|\bis\b|\bto\b)\s*([A-Za-z .'-]{2,40})/gi,
      transform: titleCaseName,
    },
    {
      section: "bank",
      key: "bankName",
      regex: /(?:^|[\n,;]\s*|\b)(?:my\s+)?bank(?:\s*name)?\s*(?::-|:|=|\bis\b|\bto\b)\s*([A-Za-z0-9 &.'-]{2,60}?)(?=\s*(?:\n|,|;|\b(?:and|ifsc|account)\b|$))/gi,
    },
    {
      section: "education",
      key: "highestQualification",
      regex: /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:education|qualification|highest\s*qualification|degree|course)\s*(?::-|:|=|\bis\b|\bto\b)\s*([^\n,;]{2,60})/gi,
    },
    {
      section: "education",
      key: "institution",
      regex: /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:college|university|school|institution)\s*(?::-|:|=|\bis\b)\s*([^\n,;]{2,80})/gi,
    },
    {
      section: "employment",
      key: "jobRole",
      regex: /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:occupation|job|profession|work|role)\s*(?::-|:|=|\bis\b|\bto\b)\s*([^\n,;]{2,60})/gi,
    },
    {
      section: "employment",
      key: "annualIncome",
      regex: /(?:^|[\n,;]\s*|\b)(?:my\s+)?(?:annual\s*income|income|salary)\s*(?::-|:|=|\bis\b|\bto\b)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?(?:\s*(?:lakh|lac)s?)?)/gi,
    },
    {
      section: "family",
      key: "fatherName",
      regex: /(?:^|[\n,;]\s*|\b)(?:father'?s?\s*name|father)\s*(?::-|:|=|\bis\b)\s*([A-Za-z][A-Za-z .'-]{1,60})/gi,
      transform: titleCaseName,
    },
    {
      section: "family",
      key: "motherName",
      regex: /(?:^|[\n,;]\s*|\b)(?:mother'?s?\s*name|mother)\s*(?::-|:|=|\bis\b)\s*([A-Za-z][A-Za-z .'-]{1,60})/gi,
      transform: titleCaseName,
    },
  ];

  for (const rule of kvPatterns) {
    const matches = [...text.matchAll(rule.regex)];
    if (matches.length > 0) {
      const lastMatch = matches[matches.length - 1][1];
      if (
        rule.key === "fullName" &&
        /^(wrong|missing|empty|blank|pending|verified|not|what|why|how|same|different|here|there|good|bad|ok|okay)$/i.test(
          lastMatch.trim(),
        )
      ) {
        continue;
      }
      const val = rule.transform ? rule.transform(lastMatch) : lastMatch;
      setField(rule.section, rule.key, val);
    }
  }

  // Also detect phrasing like "update the form as grual" or "change name to grual" or "call me grual"
  if (!patch.basic.fullName) {
    const aliasName = text.match(
      /\b(?:update|set|change|fill)\s+(?:the\s+|my\s+)?(?:form|profile|name)\s+(?:as|to)\s+([A-Za-z][A-Za-z .'-]{1,50}?)(?=\s*(?:\n|,|;|\.|\band\b|\bfor\b|$))/i,
    );
    if (aliasName && !/^(profile|form|application|scheme|data|document|details)$/i.test(aliasName[1].trim())) {
      setField("basic", "fullName", titleCaseName(aliasName[1]));
    }
  }

  // Structured entity regexes anywhere in document/message
  const emailMatch = text.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/);
  if (emailMatch) setField("basic", "email", emailMatch[0].toLowerCase());

  const phoneMatch = text.match(/(?:\+91[\s-]?)?\b([6-9]\d{9})\b/);
  if (phoneMatch) setField("basic", "mobile", phoneMatch[1]);

  const aadhaarMatch = text.match(/\b(\d{4}[\s-]?\d{4}[\s-]?\d{4})\b/);
  if (aadhaarMatch) {
    const digits = aadhaarMatch[1].replace(/\D/g, "");
    if (digits.length === 12) {
      setField("identity", "docNumber", digits);
      patch.identity.docType = "Aadhaar";
    }
  }

  const panMatch = text.match(/\b([A-Z]{5}\d{4}[A-Z])\b/i);
  if (panMatch) setField("identity", "panNumber", panMatch[1].toUpperCase());

  const ifscMatch = text.match(/\b([A-Z]{4}0[A-Z0-9]{6})\b/i);
  if (ifscMatch) setField("bank", "ifsc", ifscMatch[1].toUpperCase());

  const acctMatch = text.match(/\b(?:account|acct|a\/c|acc\s*no)\s*(?::-|:|=|#|\bis\b)?\s*(\d{9,18})\b/i);
  if (acctMatch) setField("bank", "accountNumber", acctMatch[1]);

  const pinMatch = text.match(/\b(?:pin\s*code|pincode|pin)\s*(?::-|:|=|\bis\b)?\s*(\d{6})\b/i);
  if (pinMatch) setField("address", "pincode", pinMatch[1]);

  if (!patch.address.state) {
    for (const st of INDIAN_STATES) {
      if (new RegExp(`\\b${st}\\b`, "i").test(text)) {
        setField("address", "state", st);
        break;
      }
    }
  }

  // Remove empty sections cleanly
  for (const k of Object.keys(patch)) {
    if (Object.keys(patch[k]).length === 0) delete patch[k];
  }

  return {
    patch,
    updatedKeys: Array.from(new Set(updatedKeys)),
  };
}

function mergeJsonProfilePatch(jsonObj) {
  if (!jsonObj || typeof jsonObj !== "object") return { patch: {}, updatedKeys: [] };
  const patch = {};
  const updatedKeys = [];
  const src = jsonObj.profileData || jsonObj.citizenProfile || jsonObj;

  if (src.basic || src.personalDetails) {
    patch.basic = { ...(src.personalDetails || {}), ...(src.basic || {}) };
    Object.keys(patch.basic).forEach((k) => updatedKeys.push(`basic.${k}`));
  }
  if (src.identity || src.identityDetails) {
    patch.identity = { ...(src.identityDetails || {}), ...(src.identity || {}) };
    Object.keys(patch.identity).forEach((k) => updatedKeys.push(`identity.${k}`));
  }
  if (src.address || src.contactDetails) {
    const a = src.address?.current || src.address || src.contactDetails || {};
    patch.address = { ...a };
    Object.keys(patch.address).forEach((k) => updatedKeys.push(`address.${k}`));
  }
  if (src.bank || src.bankDetails) {
    patch.bank = { ...(src.bankDetails || {}), ...(src.bank || {}) };
    Object.keys(patch.bank).forEach((k) => updatedKeys.push(`bank.${k}`));
  }
  if (src.education || src.educationEmployment) {
    patch.education = { ...(src.educationEmployment || {}), ...(src.education || {}) };
    Object.keys(patch.education).forEach((k) => updatedKeys.push(`education.${k}`));
  }
  if (src.employment || src.educationEmployment) {
    patch.employment = { ...(src.educationEmployment || {}), ...(src.employment || {}) };
    Object.keys(patch.employment).forEach((k) => updatedKeys.push(`employment.${k}`));
  }
  if (src.family || src.familyDetails) {
    patch.family = { ...(src.familyDetails || {}), ...(src.family || {}) };
    Object.keys(patch.family).forEach((k) => updatedKeys.push(`family.${k}`));
  }

  // Flat top-level JSON aliases
  const flatText = Object.entries(src)
    .filter(([, v]) => ["string", "number"].includes(typeof v))
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
  if (flatText) {
    const parsedFlat = parseStructuredFieldsFromText(flatText);
    for (const [sec, fields] of Object.entries(parsedFlat.patch)) {
      patch[sec] = { ...(patch[sec] || {}), ...fields };
    }
    updatedKeys.push(...parsedFlat.updatedKeys);
  }

  return { patch, updatedKeys: Array.from(new Set(updatedKeys)) };
}

export function deepMergeProfilePatch(basePatch = {}, overridePatch = {}) {
  const merged = { ...basePatch };
  for (const [section, fields] of Object.entries(overridePatch || {})) {
    if (fields && typeof fields === "object" && !Array.isArray(fields)) {
      merged[section] = { ...(merged[section] || {}), ...fields };
    } else if (fields !== undefined) {
      merged[section] = fields;
    }
  }
  return merged;
}

/**
 * Extracts unified Citizen Profile patch from an uploaded file buffer (.json/.docx/.pdf/image/.txt/.csv)
 * plus optional user instruction text overrides (text overrides win).
 */
export async function extractDocumentBundle({
  buffer,
  originalName = "",
  mimeType = "",
  inlineText = "",
} = {}) {
  const ext = path.extname(originalName || "").toLowerCase();
  const mime = String(mimeType || "").toLowerCase();
  let docText = "";
  let docPatch = {};
  let docKeys = [];
  let sourceKind = "text";

  if (Buffer.isBuffer(buffer) && buffer.length > 0) {
    if (ext === ".json" || mime.includes("json")) {
      sourceKind = "json";
      const parsedJson = JSON.parse(buffer.toString("utf8"));
      const jsonExtracted = mergeJsonProfilePatch(parsedJson);
      docPatch = jsonExtracted.patch;
      docKeys = jsonExtracted.updatedKeys;
      docText = JSON.stringify(parsedJson);
    } else if (ext === ".docx" || mime.includes("wordprocessingml")) {
      sourceKind = "docx";
      docText = extractTextFromDocxBuffer(buffer);
      const parsed = parseStructuredFieldsFromText(docText);
      docPatch = parsed.patch;
      docKeys = parsed.updatedKeys;
    } else if (ext === ".pdf" || mime === "application/pdf") {
      sourceKind = "pdf";
      docText = extractTextFromPdfBuffer(buffer);
      const parsed = parseStructuredFieldsFromText(docText);
      docPatch = parsed.patch;
      docKeys = parsed.updatedKeys;
    } else if (
      mime.startsWith("image/") ||
      [".png", ".jpg", ".jpeg", ".webp", ".bmp"].includes(ext)
    ) {
      sourceKind = "image_ocr";
      docText = await extractTextFromImageBuffer(buffer, ext || ".png");
      const parsed = parseStructuredFieldsFromText(docText);
      docPatch = parsed.patch;
      docKeys = parsed.updatedKeys;
    } else {
      sourceKind = "plain_text";
      docText = buffer.toString("utf8");
      const parsed = parseStructuredFieldsFromText(docText);
      docPatch = parsed.patch;
      docKeys = parsed.updatedKeys;
    }
  }

  const inlineParsed = parseStructuredFieldsFromText(inlineText);
  const mergedPatch = deepMergeProfilePatch(docPatch, inlineParsed.patch);
  const updatedKeys = Array.from(new Set([...docKeys, ...inlineParsed.updatedKeys]));

  return {
    sourceKind,
    fileName: originalName || "",
    extractedTextLength: docText.length,
    rawText: docText.slice(0, 8000),
    docPreHint: docPatch,
    inlineOverrides: inlineParsed.patch,
    patch: mergedPatch,
    updatedKeys,
  };
}
