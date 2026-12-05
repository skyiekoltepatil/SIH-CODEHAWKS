/**
 * React-safe live DOM translator using Google Translate public gtx endpoint
 * with MyMemory fallback, session caching, and exact original-text restoration.
 *
 * Updates existing Text.nodeValue in place (never wraps nodes in <font> tags)
 * so React virtual-DOM reconciliation never crashes across route changes.
 */

const SESSION_CACHE_PREFIX = "praaman_tr_cache_v1:";
const originalTextMap = new WeakMap(); // Text node -> original English string
const appliedTextMap = new WeakMap(); // Text node -> last string written by translator
const memoryCache = new Map(); // lang -> Map<english, translated>

let activeLang = "en";
let observer = null;
let translateTimer = null;
let isApplying = false;

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "CODE",
  "PRE",
  "SVG",
  "TEXTAREA",
  "INPUT",
  "SELECT",
  "OPTION",
]);

function readLangCache(lang) {
  if (memoryCache.has(lang)) return memoryCache.get(lang);
  const map = new Map();
  try {
    const raw = sessionStorage.getItem(SESSION_CACHE_PREFIX + lang);
    if (raw) {
      const obj = JSON.parse(raw);
      for (const [k, v] of Object.entries(obj)) map.set(k, v);
    }
  } catch {}
  memoryCache.set(lang, map);
  return map;
}

function writeLangCache(lang, map) {
  try {
    const entries = Array.from(map.entries()).slice(-600);
    sessionStorage.setItem(
      SESSION_CACHE_PREFIX + lang,
      JSON.stringify(Object.fromEntries(entries)),
    );
  } catch {}
}

function shouldTranslateText(raw) {
  const s = String(raw || "");
  const trimmed = s.trim();
  if (!trimmed || trimmed.length < 2 || trimmed.length > 500) return false;
  if (/^[\d\s.,:/%+\-–—₹$€•|()[\]{}]+$/.test(trimmed)) return false;
  if (
    /^(https?:\/\/|mailto:|praaman-|APP-|TRF-|AUD-|SCH-|PRM-|OFF-|ADM-)/i.test(
      trimmed,
    )
  )
    return false;
  if (!/[a-zA-Z]{2,}/.test(trimmed)) return false;
  return true;
}

function collectTranslatableNodes(rootEl) {
  if (!rootEl || typeof document === "undefined") return [];
  const out = [];
  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
      if (
        parent.closest(
          '.notranslate, [translate="no"], [data-no-translate="true"]',
        )
      ) {
        return NodeFilter.FILTER_REJECT;
      }
      if (
        originalTextMap.has(node) &&
        appliedTextMap.get(node) !== node.nodeValue
      ) {
        originalTextMap.set(node, node.nodeValue);
      }
      const orig = originalTextMap.has(node)
        ? originalTextMap.get(node)
        : node.nodeValue;
      if (!shouldTranslateText(orig)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let cur;
  while ((cur = walker.nextNode())) {
    if (
      !originalTextMap.has(cur) ||
      appliedTextMap.get(cur) !== cur.nodeValue
    ) {
      originalTextMap.set(cur, cur.nodeValue);
    }
    out.push(cur);
  }
  return out;
}

async function translateSingleGoogle(text, targetLang) {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Translate HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data?.[0])) return text;
  return data[0].map((part) => part?.[0] || "").join("") || text;
}

async function translateSingleFallback(text, targetLang) {
  try {
    return await translateSingleGoogle(text, targetLang);
  } catch {
    try {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${encodeURIComponent(targetLang)}`;
      const res = await fetch(url);
      const data = await res.json();
      const t = data?.responseData?.translatedText;
      return typeof t === "string" && t.trim() ? t.trim() : text;
    } catch {
      return text;
    }
  }
}

async function translateBatch(uniqueStrings, targetLang) {
  const cache = readLangCache(targetLang);
  const missing = uniqueStrings.filter((s) => !cache.has(s));
  if (missing.length === 0) return;

  const SEP = "\n[[[PR_SEP]]]\n";
  const CHUNK_SIZE = 18;
  for (let i = 0; i < missing.length; i += CHUNK_SIZE) {
    const chunk = missing.slice(i, i + CHUNK_SIZE);
    try {
      const joined = chunk.join(SEP);
      const translatedJoined = await translateSingleGoogle(joined, targetLang);
      const parts = translatedJoined.split(/\s*\[\[\[PR_SEP\]\]\]\s*/);
      if (parts.length === chunk.length) {
        chunk.forEach((src, idx) => {
          cache.set(src, parts[idx] || src);
        });
        continue;
      }
    } catch {
      // Fall through to parallel individual calls
    }

    await Promise.all(
      chunk.map(async (src) => {
        const res = await translateSingleFallback(src, targetLang);
        cache.set(src, res);
      }),
    );
  }
  writeLangCache(targetLang, cache);
}

function restoreEnglish(rootEl) {
  if (!rootEl || typeof document === "undefined") return;
  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
  let cur;
  isApplying = true;
  try {
    while ((cur = walker.nextNode())) {
      if (originalTextMap.has(cur)) {
        const orig = originalTextMap.get(cur);
        if (cur.nodeValue !== orig) cur.nodeValue = orig;
      }
      appliedTextMap.delete(cur);
    }
  } finally {
    isApplying = false;
  }
}

export async function translatePageTo(langCode) {
  const normalized =
    String(langCode || "en")
      .trim()
      .toLowerCase() || "en";
  activeLang = normalized;
  if (typeof document === "undefined") return;
  document.documentElement.lang = normalized;

  const rootEl = document.getElementById("root") || document.body;
  if (!rootEl) return;

  if (normalized === "en") {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    restoreEnglish(rootEl);
    return;
  }

  ensureObserver(rootEl);
  const nodes = collectTranslatableNodes(rootEl);
  const uniqueTrimmed = Array.from(
    new Set(
      nodes
        .map((n) => String(originalTextMap.get(n) || "").trim())
        .filter(Boolean),
    ),
  );

  if (uniqueTrimmed.length === 0) return;
  await translateBatch(uniqueTrimmed, normalized);

  if (activeLang !== normalized) return;
  const cache = readLangCache(normalized);

  isApplying = true;
  try {
    for (const node of nodes) {
      const origFull = originalTextMap.get(node);
      if (!origFull) continue;
      const leading = origFull.match(/^\s*/)?.[0] || "";
      const trailing = origFull.match(/\s*$/)?.[0] || "";
      const core = origFull.trim();
      const translatedCore = cache.get(core);
      if (translatedCore && translatedCore !== core) {
        const nextVal = `${leading}${translatedCore}${trailing}`;
        if (node.nodeValue !== nextVal) {
          node.nodeValue = nextVal;
        }
        appliedTextMap.set(node, nextVal);
      } else {
        appliedTextMap.set(node, node.nodeValue);
      }
    }
  } finally {
    isApplying = false;
  }
}

function ensureObserver(rootEl) {
  if (observer || typeof MutationObserver === "undefined") return;
  observer = new MutationObserver(() => {
    if (isApplying || activeLang === "en") return;
    clearTimeout(translateTimer);
    translateTimer = setTimeout(() => {
      if (activeLang !== "en") {
        translatePageTo(activeLang).catch(() => {});
      }
    }, 180);
  });
  observer.observe(rootEl, {
    childList: true,
    subtree: true,
    characterData: true,
  });
}
