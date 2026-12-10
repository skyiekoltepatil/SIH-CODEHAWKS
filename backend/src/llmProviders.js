import { config as defaultConfig } from "./config.js";

/**
 * Strips <think>...</think> reasoning tags and markdown code fences before parsing JSON.
 */
export function extractFirstJsonObject(raw = "") {
  let s = String(raw || "").trim();
  if (!s) return null;
  s = s.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) s = fenced[1].trim();

  try {
    return JSON.parse(s);
  } catch {
    const start = s.indexOf("{");
    if (start === -1) return null;
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let i = start; i < s.length; i += 1) {
      const ch = s[i];
      if (esc) {
        esc = false;
        continue;
      }
      if (ch === "\\" && inStr) {
        esc = true;
        continue;
      }
      if (ch === '"') {
        inStr = !inStr;
        continue;
      }
      if (!inStr) {
        if (ch === "{") depth += 1;
        else if (ch === "}") {
          depth -= 1;
          if (depth === 0) {
            try {
              return JSON.parse(s.slice(start, i + 1));
            } catch {
              return null;
            }
          }
        }
      }
    }
    return null;
  }
}

export function getProviderOrder(cfg = defaultConfig) {
  const raw = String(cfg.aiProviderOrder || "ollama,groq,gemini")
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter((p) => ["ollama", "groq", "gemini"].includes(p));
  return raw.length > 0 ? raw : ["ollama", "groq", "gemini"];
}

export async function probeOllama(url, timeoutMs = 800, fetchImpl = globalThis.fetch) {
  if (!url) return { configured: false, reachable: false, models: [] };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`${url.replace(/\/+$/, "")}/api/tags`, {
      method: "GET",
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return { configured: true, reachable: false, models: [] };
    const json = await res.json().catch(() => ({}));
    const models = Array.isArray(json.models) ? json.models.map((m) => m.name) : [];
    return { configured: true, reachable: true, models };
  } catch {
    clearTimeout(timer);
    return { configured: true, reachable: false, models: [] };
  }
}

export async function resolveCapabilities(cfg = defaultConfig, fetchImpl = globalThis.fetch) {
  const order = getProviderOrder(cfg);
  const ollamaProbe = await probeOllama(cfg.ollamaUrl, 800, fetchImpl);
  const groqConfigured = Boolean(cfg.groqApiKey);
  const geminiConfigured = Boolean(cfg.geminiApiKey);

  let activeProvider = "offline-fallback";
  let activeModel = "praaman-offline-rules";
  let engine = "hybrid-live-db";
  let engineDisplay = "Offline mode, limited answers";
  let offlineMode = true;

  for (const p of order) {
    if (p === "ollama" && ollamaProbe.reachable) {
      activeProvider = "ollama";
      activeModel = cfg.ollamaModel || ollamaProbe.models[0] || "qwen2.5:7b";
      engine = "ollama";
      engineDisplay = `Local Ollama (${activeModel})`;
      offlineMode = false;
      break;
    }
    if (p === "groq" && groqConfigured) {
      activeProvider = "groq";
      activeModel = cfg.groqModel || "llama-3.3-70b-versatile";
      engine = "groq";
      engineDisplay = `Groq Free (${activeModel})`;
      offlineMode = false;
      break;
    }
    if (p === "gemini" && geminiConfigured) {
      activeProvider = "gemini";
      activeModel = cfg.geminiModel || "gemini-2.5-flash";
      engine = "gemini";
      engineDisplay = `Gemini Free (${activeModel})`;
      offlineMode = false;
      break;
    }
  }

  return {
    zeroKey: !groqConfigured && !geminiConfigured,
    noPaidKey: true,
    piiShield: true,
    selfLearning: true,
    documentOcrAndDocxPdf: true,
    webgpuSupportedClientSide: true,
    offlineMode,
    activeProvider,
    activeModel,
    engine,
    engineDisplay,
    providerOrder: order,
    providers: {
      ollama: { ...ollamaProbe, model: cfg.ollamaModel },
      groq: { configured: groqConfigured, model: cfg.groqModel },
      gemini: { configured: geminiConfigured, model: cfg.geminiModel },
    },
    tools: [
      "update_profile",
      "fill_form",
      "apply_scheme",
      "transfer_data",
      "ask_clarification",
    ],
  };
}

function toGeminiPayload(messages = [], temperature = 0.7, jsonMode = false) {
  const systemParts = [];
  const contents = [];
  for (const m of messages) {
    if (m.role === "system") {
      systemParts.push({ text: String(m.content || "") });
    } else {
      contents.push({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: String(m.content || "") }],
      });
    }
  }
  const payload = {
    contents,
    generationConfig: {
      temperature,
      ...(jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  };
  if (systemParts.length > 0) {
    payload.systemInstruction = { parts: systemParts };
  }
  return payload;
}

/**
 * Provider-chain non-streaming JSON call (default temperature 0.1 for tool-calling decisions).
 */
export async function callLlmJson({
  messages,
  temperature = 0.1,
  cfg = defaultConfig,
  fetchImpl = globalThis.fetch,
}) {
  const order = getProviderOrder(cfg);
  const errors = [];

  for (const provider of order) {
    if (provider === "ollama") {
      if (!cfg.ollamaUrl) continue;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), cfg.ollamaTimeoutMs || 10000);
      try {
        const res = await fetchImpl(`${cfg.ollamaUrl.replace(/\/+$/, "")}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: cfg.ollamaModel || "qwen2.5:7b",
            stream: false,
            format: "json",
            options: { temperature },
            messages,
          }),
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        if (!res.ok) {
          errors.push(`ollama HTTP ${res.status}`);
          continue;
        }
        const json = await res.json();
        const rawText = json?.message?.content || "";
        const parsedJson = extractFirstJsonObject(rawText);
        if (parsedJson) {
          return { ok: true, provider: "ollama", model: cfg.ollamaModel, parsedJson, rawText, errors };
        }
        errors.push("ollama returned invalid JSON");
      } catch (err) {
        clearTimeout(timer);
        errors.push(`ollama: ${err?.message || "unreachable"}`);
      }
    } else if (provider === "groq") {
      if (!cfg.groqApiKey) continue;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      try {
        const res = await fetchImpl("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${cfg.groqApiKey}`,
          },
          body: JSON.stringify({
            model: cfg.groqModel || "llama-3.3-70b-versatile",
            temperature,
            response_format: { type: "json_object" },
            messages,
          }),
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        if (!res.ok) {
          errors.push(`groq HTTP ${res.status}`);
          continue;
        }
        const json = await res.json();
        const rawText = json?.choices?.[0]?.message?.content || "";
        const parsedJson = extractFirstJsonObject(rawText);
        if (parsedJson) {
          return { ok: true, provider: "groq", model: cfg.groqModel, parsedJson, rawText, errors };
        }
        errors.push("groq returned invalid JSON");
      } catch (err) {
        clearTimeout(timer);
        errors.push(`groq: ${err?.message || "unreachable"}`);
      }
    } else if (provider === "gemini") {
      if (!cfg.geminiApiKey) continue;
      const model = cfg.geminiModel || "gemini-2.5-flash";
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      try {
        const res = await fetchImpl(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.geminiApiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(toGeminiPayload(messages, temperature, true)),
            signal: ctrl.signal,
          },
        );
        clearTimeout(timer);
        if (!res.ok) {
          errors.push(`gemini HTTP ${res.status}`);
          continue;
        }
        const json = await res.json();
        const parts = json?.candidates?.[0]?.content?.parts || [];
        const rawText = parts.map((p) => p?.text || "").join("");
        const parsedJson = extractFirstJsonObject(rawText);
        if (parsedJson) {
          return { ok: true, provider: "gemini", model, parsedJson, rawText, errors };
        }
        errors.push("gemini returned invalid JSON");
      } catch (err) {
        clearTimeout(timer);
        errors.push(`gemini: ${err?.message || "unreachable"}`);
      }
    }
  }

  return { ok: false, errors };
}

/**
 * Provider-chain token streaming chat call (default temperature 0.7 for natural replies).
 */
export async function streamLlmChat({
  messages,
  temperature = 0.7,
  isAborted = () => false,
  onThinking,
  onToken,
  cfg = defaultConfig,
  fetchImpl = globalThis.fetch,
}) {
  const order = getProviderOrder(cfg);
  const errors = [];

  for (const provider of order) {
    if (isAborted()) break;

    if (provider === "ollama") {
      if (!cfg.ollamaUrl) continue;
      const ctrl = new AbortController();
      const connectTimer = setTimeout(() => ctrl.abort(), cfg.ollamaTimeoutMs || 8000);
      try {
        const upstream = await fetchImpl(`${cfg.ollamaUrl.replace(/\/+$/, "")}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: cfg.ollamaModel || "qwen2.5:7b",
            stream: true,
            options: { temperature },
            messages,
          }),
          signal: ctrl.signal,
        });
        clearTimeout(connectTimer);

        if (!upstream.ok || !upstream.body) {
          errors.push(`ollama HTTP ${upstream.status}`);
          continue;
        }

        const reader = upstream.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let inThink = false;
        let fullText = "";

        while (!isAborted()) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (!line.trim()) continue;
            let obj;
            try {
              obj = JSON.parse(line);
            } catch {
              continue;
            }
            if (obj?.message?.thinking) {
              onThinking?.(obj.message.thinking);
            }
            let delta = obj?.message?.content || "";
            if (!delta) continue;
            if (delta.includes("<think>")) {
              inThink = true;
              delta = delta.replace("<think>", "");
            }
            if (inThink) {
              if (delta.includes("</think>")) {
                const [th, rest] = delta.split("</think>");
                if (th) onThinking?.(th);
                inThink = false;
                delta = rest || "";
              } else {
                if (delta) onThinking?.(delta);
                continue;
              }
            }
            if (delta) {
              fullText += delta;
              onToken?.(delta);
            }
          }
        }
        if (fullText.trim()) {
          return { ok: true, provider: "ollama", model: cfg.ollamaModel, fullText, errors };
        }
        errors.push("ollama empty stream");
      } catch (err) {
        clearTimeout(connectTimer);
        errors.push(`ollama: ${err?.message || "unreachable"}`);
      }
    } else if (provider === "groq") {
      if (!cfg.groqApiKey) continue;
      const ctrl = new AbortController();
      const connectTimer = setTimeout(() => ctrl.abort(), 15000);
      try {
        const upstream = await fetchImpl("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${cfg.groqApiKey}`,
          },
          body: JSON.stringify({
            model: cfg.groqModel || "llama-3.3-70b-versatile",
            stream: true,
            temperature,
            messages,
          }),
          signal: ctrl.signal,
        });
        clearTimeout(connectTimer);

        if (!upstream.ok || !upstream.body) {
          errors.push(`groq HTTP ${upstream.status}`);
          continue;
        }

        const reader = upstream.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let fullText = "";

        while (!isAborted()) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || "";
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (data === "[DONE]") break;
            let obj;
            try {
              obj = JSON.parse(data);
            } catch {
              continue;
            }
            const delta = obj?.choices?.[0]?.delta?.content || "";
            if (delta) {
              fullText += delta;
              onToken?.(delta);
            }
          }
        }
        if (fullText.trim()) {
          return { ok: true, provider: "groq", model: cfg.groqModel, fullText, errors };
        }
        errors.push("groq empty stream");
      } catch (err) {
        clearTimeout(connectTimer);
        errors.push(`groq: ${err?.message || "unreachable"}`);
      }
    } else if (provider === "gemini") {
      if (!cfg.geminiApiKey) continue;
      const model = cfg.geminiModel || "gemini-2.5-flash";
      const ctrl = new AbortController();
      const connectTimer = setTimeout(() => ctrl.abort(), 15000);
      try {
        const upstream = await fetchImpl(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(cfg.geminiApiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(toGeminiPayload(messages, temperature, false)),
            signal: ctrl.signal,
          },
        );
        clearTimeout(connectTimer);

        if (!upstream.ok || !upstream.body) {
          errors.push(`gemini HTTP ${upstream.status}`);
          continue;
        }

        const reader = upstream.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let fullText = "";

        while (!isAborted()) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || "";
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            let obj;
            try {
              obj = JSON.parse(data);
            } catch {
              continue;
            }
            const parts = obj?.candidates?.[0]?.content?.parts || [];
            for (const p of parts) {
              if (!p?.text) continue;
              if (p.thought) {
                onThinking?.(p.text);
              } else {
                fullText += p.text;
                onToken?.(p.text);
              }
            }
          }
        }
        if (fullText.trim()) {
          return { ok: true, provider: "gemini", model, fullText, errors };
        }
        errors.push("gemini empty stream");
      } catch (err) {
        clearTimeout(connectTimer);
        errors.push(`gemini: ${err?.message || "unreachable"}`);
      }
    }
  }

  return { ok: false, errors };
}
