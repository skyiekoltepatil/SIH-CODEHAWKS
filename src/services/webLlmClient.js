import { getBackendBaseUrl, getFirebaseBearerToken } from "./dockerApi.js";

export const WEBLUM_MODELS = [
  { id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC", label: "Qwen 2.5 1.5B (Fast)" },
  { id: "Llama-3.2-3B-Instruct-q4f16_1-MLC", label: "Llama 3.2 3B" },
];

let engineInstance = null;
let loadedModelId = "";
let loadingPromise = null;

export function hasWebGpuSupport() {
  return typeof navigator !== "undefined" && Boolean(navigator.gpu);
}

export function getWebLlmState() {
  return {
    ready: Boolean(engineInstance),
    modelId: loadedModelId,
    supported: hasWebGpuSupport(),
  };
}

export async function loadWebLlmEngine({
  modelId = WEBLUM_MODELS[0].id,
  onProgress,
} = {}) {
  if (!hasWebGpuSupport()) {
    throw new Error("WebGPU is not supported in this browser.");
  }
  if (engineInstance && loadedModelId === modelId) {
    return engineInstance;
  }
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const webllm = await import("@mlc-ai/web-llm");
    const engine = await webllm.CreateMLCEngine(modelId, {
      initProgressCallback: (report) => {
        onProgress?.({
          progress: Math.round((report?.progress || 0) * 100),
          text: report?.text || "Loading WebGPU model...",
        });
      },
    });
    engineInstance = engine;
    loadedModelId = modelId;
    return engine;
  })();

  try {
    return await loadingPromise;
  } finally {
    loadingPromise = null;
  }
}

function parseJsonSafe(raw = "") {
  const clean = String(raw || "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();
  try {
    return JSON.parse(clean);
  } catch {
    const i = clean.indexOf("{");
    const j = clean.lastIndexOf("}");
    if (i !== -1 && j > i) {
      try {
        return JSON.parse(clean.slice(i, j + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Executes 2-phase LLM tool planning + server-validated execution + streamed response via browser WebGPU.
 */
export async function runWebLlmAgentTurn({
  message,
  history = [],
  documentsText = [],
  sanitizedProfile = {},
  applications = [],
  user = null,
  onThinking,
  onToolStart,
  onToolResult,
  onToken,
} = {}) {
  if (!engineInstance) {
    throw new Error("WebGPU model is not loaded yet.");
  }

  onThinking?.({
    phase: "webgpu_planner",
    label: `Browser WebGPU (${loadedModelId})`,
    detail: "Planning tools & resolving document/message overrides privately in your browser GPU...",
  });

  const docSummary = (documentsText || [])
    .slice(0, 3)
    .map(
      (d) =>
        `Document ${d.fileName || "file"} (${d.sourceKind}):\n${String(d.rawText || "").slice(0, 2500)}`,
    )
    .join("\n\n");

  const plannerPrompt = `You are PRAAMAN's AI planner. Decide if any tool calls are needed.
Tools (return ONLY valid JSON {"thinking":"...","tool_calls":[{"name":"...","arguments":{...}}]}):
- update_profile({fields})
- fill_form({formId, fields})
- apply_scheme({schemeId, fields}) // SCH-001..SCH-010 (SCH-001=PM-KISAN, SCH-002=Ayushman Bharat, SCH-003=Stand Up India, SCH-004=PMAY, SCH-005=Atal Pension, SCH-006=Sukanya Samriddhi, SCH-007=PM-SYM, SCH-008=KCC, SCH-009=Digital India Internship, SCH-010=Soil Health)
- transfer_data({from:"Site A", to:"health|education|revenue|utility|Site B|Site C|Site D", fields:["basic","identity","address","education","bank"]})
- ask_clarification({question})
RULE: Explicit typed overrides in user's message (like "my name :- graul") ALWAYS override document values.
If no action needed, return {"thinking":"Q&A","tool_calls":[]}.`;

  const planCompletion = await engineInstance.chat.completions.create({
    temperature: 0.1,
    messages: [
      { role: "system", content: plannerPrompt },
      {
        role: "user",
        content: `User Message: ${message}\nSanitized Profile: ${JSON.stringify(sanitizedProfile)}\nApplications: ${JSON.stringify(applications.slice(0, 6))}\n${docSummary}`,
      },
    ],
  });

  const planRaw = planCompletion?.choices?.[0]?.message?.content || "{}";
  const parsedPlan = parseJsonSafe(planRaw) || { thinking: "Q&A", tool_calls: [] };
  const toolCalls = Array.isArray(parsedPlan.tool_calls) ? parsedPlan.tool_calls : [];

  let toolResults = [];
  if (toolCalls.length > 0) {
    onToolStart?.(toolCalls.map((c) => c?.name).filter(Boolean));
    if (user?.uid) {
      const token = await getFirebaseBearerToken().catch(() => null);
      const execRes = await fetch(`${getBackendBaseUrl()}/api/ai/execute-tool`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ toolCalls, message }),
      });
      const json = await execRes.json().catch(() => ({}));
      toolResults = Array.isArray(json.toolResults) ? json.toolResults : [];
    } else {
      toolResults = [
        {
          tool: toolCalls[0]?.name || "action",
          ok: false,
          authRequired: true,
          error: "Please sign in first before saving changes or applying for schemes.",
        },
      ];
    }
    for (const tr of toolResults) {
      onToolResult?.(tr);
    }
  }

  const clarify = toolResults.find((tr) => tr.tool === "ask_clarification" && tr.ok);
  if (clarify?.question) {
    onToken?.(clarify.question, clarify.question);
    return {
      text: clarify.question,
      engine: "webgpu",
      model: loadedModelId,
      engineDisplay: `Browser WebGPU (${loadedModelId})`,
      offlineMode: false,
      toolResults,
    };
  }

  const answerSystem = `You are PRAAMAN's citizen assistant. Answer directly and accurately.
Verified Tool Results: ${JSON.stringify(toolResults)}
Sanitized Profile: ${JSON.stringify(sanitizedProfile)}
${docSummary ? `Documents:\n${docSummary}` : ""}
Never claim an action succeeded unless Verified Tool Results has ok: true.`;

  const chatMsgs = [{ role: "system", content: answerSystem }];
  for (const h of history.slice(-8)) {
    chatMsgs.push({
      role: h.role === "user" ? "user" : "assistant",
      content: String(h.text || "").slice(0, 600),
    });
  }
  chatMsgs.push({ role: "user", content: message || "Summarize uploaded documents." });

  const chunks = await engineInstance.chat.completions.create({
    temperature: 0.7,
    stream: true,
    messages: chatMsgs,
  });

  let fullText = "";
  for await (const chunk of chunks) {
    const delta = chunk?.choices?.[0]?.delta?.content || "";
    if (delta) {
      fullText += delta;
      onToken?.(delta, fullText);
    }
  }

  return {
    text: fullText || "Done.",
    engine: "webgpu",
    model: loadedModelId,
    engineDisplay: `Browser WebGPU (${loadedModelId})`,
    offlineMode: false,
    toolResults,
  };
}
