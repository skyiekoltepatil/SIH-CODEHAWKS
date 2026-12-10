import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import zlib from "node:zlib";
import express from "express";
import aiAssistantRouter, {
  APP_KNOWLEDGE,
  buildAnswerMessages,
  buildLiveDbReasoning,
  buildPlannerMessages,
  createAiAssistantRouter,
  extractLearningUpdates,
  pickAdaptiveApproach,
  redactRawPiiString,
  sanitizeCitizenContextForAi,
} from "../src/routes/aiAssistant.js";
import {
  callLlmJson,
  extractFirstJsonObject,
  resolveCapabilities,
  streamLlmChat,
} from "../src/llmProviders.js";
import {
  normalizeAndValidateToolFields,
  resolveSchemeReference,
  validateAndExecuteToolCalls,
} from "../src/aiToolExecutor.js";
import {
  extractDocumentBundle,
  extractTextFromDocxBuffer,
  extractTextFromPdfBuffer,
  parseStructuredFieldsFromText,
} from "../src/documentExtractor.js";

test("redactRawPiiString masks Aadhaar, PAN, long bank account digits, and encrypted blobs", () => {
  const dirty =
    "Aadhaar 9999 9999 0019, PAN ABCDE1234F, Acct 12345678901234, Blob enc.v1:abcdef123456";
  const clean = redactRawPiiString(dirty);

  assert.equal(clean.includes("9999 9999 0019"), false);
  assert.equal(clean.includes("ABCDE1234F"), false);
  assert.equal(clean.includes("12345678901234"), false);
  assert.equal(clean.includes("enc.v1:abcdef"), false);
  assert.ok(clean.includes("XXXX XXXX 0019"));
  assert.ok(clean.includes("[REDACTED-PAN]"));
  assert.ok(clean.includes("[ENCRYPTED]"));
});

test("sanitizeCitizenContextForAi strips all raw sensitive fields while keeping safe analytics context", () => {
  const bundle = {
    uid: "citizen_uid_1",
    email: "aarav@example.in",
    fullName: "Aarav Sharma",
    aadhaarMask: "XXXX XXXX 0019",
    personalDetails: {
      fullName: "Aarav Sharma",
      dob: "2002-05-10",
      gender: "Male",
      mobile: "9876543210",
      domicile: "Maharashtra",
    },
    contactDetails: {
      district: "Pune",
      state: "Maharashtra",
      pincode: "411005",
    },
    identityDetails: {
      docNumber: "999999990019",
      panNumber: "ABCDE1234F",
      verified: true,
    },
    bankDetails: {
      bankName: "State Bank of India",
      ifsc: "SBIN0000454",
      accountNumber: "99887766554433",
      verified: true,
    },
    educationEmployment: {
      highestQualification: "B.Tech",
      occupation: "Student",
      annualIncome: "150000",
    },
    documents: [
      { name: "College ID", type: "education", status: "verified", fileData: "data:application/pdf;base64,SECRET" },
    ],
    applications: [
      {
        appId: "APP-2026-1001",
        schemeId: "SCH-009",
        schemeName: "Digital India Internship",
        department: "MeitY",
        status: "Pending",
        currentStep: 2,
        totalSteps: 4,
        steps: [{ label: "Submitted", done: true }, { label: "Document Verification", done: false }],
        slaHours: 72,
      },
    ],
    consents: [{ departmentId: "education", departmentName: "Scholarship Board", scopes: ["basic", "education"] }],
  };

  const sanitized = sanitizeCitizenContextForAi({
    user: { uid: "citizen_uid_1", role: "citizen", name: "Aarav Sharma" },
    bundle,
  });

  const serialized = JSON.stringify(sanitized);
  assert.equal(serialized.includes("999999990019"), false);
  assert.equal(serialized.includes("ABCDE1234F"), false);
  assert.equal(serialized.includes("99887766554433"), false);
  assert.equal(serialized.includes("9876543210"), false);
  assert.equal(serialized.includes("2002-05-10"), false);
  assert.equal(serialized.includes("base64,SECRET"), false);

  assert.equal(sanitized.authenticated, true);
  assert.equal(sanitized.citizen.firstName, "Aarav");
  assert.ok(typeof sanitized.citizen.age === "number" && sanitized.citizen.age >= 20);
  assert.equal(sanitized.verification.aadhaarMask, "XXXX XXXX 0019");
  assert.equal(sanitized.verification.aadhaarVerified, true);
  assert.equal(sanitized.verification.panProvided, true);
  assert.equal(sanitized.verification.bankVerified, true);
  assert.equal(sanitized.applications.count, 1);
  assert.equal(sanitized.piiShield.zeroExternalApiKey, true);
});

test("buildLiveDbReasoning performs scheme eligibility scoring, history follow-up resolution, and PII scrubbing", () => {
  const sanitizedFarmer = sanitizeCitizenContextForAi({
    user: { uid: "u1", role: "citizen" },
    bundle: {
      personalDetails: { fullName: "Ramesh Patil", dob: "1985-04-12" },
      contactDetails: { state: "Maharashtra", district: "Nashik" },
      identityDetails: { docNumber: "999999990019", verified: true },
      bankDetails: { bankName: "Bank of Maharashtra", ifsc: "MAHB0000123", verified: true },
      educationEmployment: { occupation: "Farmer", annualIncome: "120000" },
    },
  });

  const elig = buildLiveDbReasoning({
    message: "Which schemes am I eligible for? My PAN is ABCDE1234F",
    sanitized: sanitizedFarmer,
  });
  assert.equal(elig.intent, "eligibility");
  assert.ok(elig.thinkingSteps.length >= 4);
  assert.ok(elig.responseText.includes("PM-KISAN Samman Nidhi"));
  assert.equal(elig.responseText.includes("ABCDE1234F"), false);

  const followUp = buildLiveDbReasoning({
    message: "What documents do I need for it?",
    history: [{ role: "user", text: "Tell me about Ayushman Bharat PM-JAY" }],
    sanitized: sanitizedFarmer,
  });
  assert.equal(followUp.intent, "scheme_detail");
  assert.ok(followUp.responseText.includes("Ayushman Bharat PM-JAY"));

  const hiRes = buildLiveDbReasoning({
    message: "Audit my profile",
    sanitized: sanitizedFarmer,
    lang: "hi",
  });
  assert.ok(hiRes.responseText.includes("प्रामाण"));
});

test("AI router serves /ai/capabilities, streams SSE in guest mode, and rejects invalid Bearer token", async () => {
  const app = express();
  app.use(express.json());
  app.use("/api", aiAssistantRouter);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const capRes = await fetch(`${baseUrl}/api/ai/capabilities`);
    assert.equal(capRes.status, 200);
    const capJson = await capRes.json();
    assert.equal(capJson.zeroKey, true);
    assert.equal(capJson.piiShield, true);

    const sseRes = await fetch(`${baseUrl}/api/ai/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Tell me about PM-KISAN and how zero-key AI works",
        noDelay: true,
      }),
    });
    assert.equal(sseRes.status, 200);
    assert.ok(sseRes.headers.get("content-type")?.includes("text/event-stream"));
    const bodyText = await sseRes.text();
    assert.ok(bodyText.includes("event: thinking"));
    assert.ok(bodyText.includes("event: token"));
    assert.ok(bodyText.includes("event: done"));
    assert.ok(bodyText.includes("PM-KISAN"));

    const unauthRes = await fetch(`${baseUrl}/api/ai/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer invalid.jwt.token",
      },
      body: JSON.stringify({ message: "hello", noDelay: true }),
    });
    assert.equal(unauthRes.status, 401);

    const textExtractRes = await fetch(`${baseUrl}/api/ai/extract-text-fields`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: "my name :- graul, state: Maharashtra, bank: SBI, ifsc: SBIN0000454",
      }),
    });
    assert.equal(textExtractRes.status, 200);
    const extracted = await textExtractRes.json();
    assert.equal(extracted.patch.basic.fullName, "Graul");
    assert.equal(extracted.patch.address.state, "Maharashtra");
    assert.equal(extracted.patch.bank.ifsc, "SBIN0000454");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

function buildMinimalZipWithDocxXml(xmlString) {
  const filenameBuf = Buffer.from("word/document.xml", "utf8");
  const compressed = zlib.deflateRawSync(Buffer.from(xmlString, "utf8"));

  const lfh = Buffer.alloc(30 + filenameBuf.length);
  lfh.writeUInt32LE(0x04034b50, 0);
  lfh.writeUInt16LE(20, 4);
  lfh.writeUInt16LE(8, 8);
  lfh.writeUInt32LE(compressed.length, 18);
  lfh.writeUInt32LE(Buffer.byteLength(xmlString, "utf8"), 22);
  lfh.writeUInt16LE(filenameBuf.length, 26);
  filenameBuf.copy(lfh, 30);

  const cdh = Buffer.alloc(46 + filenameBuf.length);
  cdh.writeUInt32LE(0x02014b50, 0);
  cdh.writeUInt16LE(8, 10);
  cdh.writeUInt32LE(compressed.length, 20);
  cdh.writeUInt32LE(Buffer.byteLength(xmlString, "utf8"), 24);
  cdh.writeUInt16LE(filenameBuf.length, 28);
  cdh.writeUInt32LE(0, 42);
  filenameBuf.copy(cdh, 46);

  const cdOffset = lfh.length + compressed.length;
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(1, 8);
  eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(cdh.length, 12);
  eocd.writeUInt32LE(cdOffset, 16);

  return Buffer.concat([lfh, compressed, cdh, eocd]);
}

test("Document extractor parses DOCX, PDF, and inline overrides cleanly", async () => {
  const docxBuf = buildMinimalZipWithDocxXml(
    "<w:document><w:body><w:p><w:r><w:t>Name: Original Doc Name</w:t></w:r></w:p><w:p><w:r><w:t>District: Nagpur</w:t></w:r></w:p><w:p><w:r><w:t>State: Maharashtra</w:t></w:r></w:p></w:body></w:document>",
  );
  const docxText = extractTextFromDocxBuffer(docxBuf);
  assert.ok(docxText.includes("Original Doc Name"));

  const combined = await extractDocumentBundle({
    buffer: docxBuf,
    originalName: "form.docx",
    inlineText: "read this doc and update my name :- graul, dob: 2001-09-14",
  });
  assert.equal(combined.sourceKind, "docx");
  assert.equal(combined.patch.basic.fullName, "Graul");
  assert.equal(combined.patch.basic.dob, "2001-09-14");
  assert.equal(combined.patch.address.district, "Nagpur");

  const compressedStream = zlib.deflateSync(
    Buffer.from("BT (Name: Priya Verma) Tj (PAN: ABCDE1234F) Tj ET", "latin1"),
  );
  const pdfBuf = Buffer.concat([
    Buffer.from("%PDF-1.4\n1 0 obj\n<< /Length 99 >>\nstream\n", "latin1"),
    compressedStream,
    Buffer.from("\nendstream\nendobj\n%%EOF", "latin1"),
  ]);
  const pdfText = extractTextFromPdfBuffer(pdfBuf);
  assert.ok(pdfText.includes("Priya Verma"));
  const pdfParsed = parseStructuredFieldsFromText(pdfText);
  assert.equal(pdfParsed.patch.basic.fullName, "Priya Verma");
  assert.equal(pdfParsed.patch.identity.panNumber, "ABCDE1234F");
});

test("Adaptive approaches rotate cleanly, handle confusion simply, know app release history, and self-learn", () => {
  const firstStyle = pickAdaptiveApproach({ message: "check eligibility" });
  const secondStyle = pickAdaptiveApproach({
    message: "check eligibility again",
    learningMemory: { recentApproaches: [firstStyle], interactionCount: 1 },
  });
  assert.notEqual(firstStyle, secondStyle);

  const confusedStyle = pickAdaptiveApproach({
    message: "I don't understand what should I do, explain in simple words",
  });
  assert.equal(confusedStyle, "simple_eli5");

  const metaRes = buildLiveDbReasoning({
    message: "When was this website updated and what does Mock Site E do?",
  });
  assert.equal(metaRes.intent, "app_meta");
  assert.ok(metaRes.responseText.includes(APP_KNOWLEDGE.lastUpdated));
  assert.ok(metaRes.responseText.includes("Site E"));

  const actionRes = buildLiveDbReasoning({
    message: "fill my form as grual",
    executedActions: [
      {
        type: "profile_updated",
        updatedFields: ["basic.fullName"],
        safePreview: { fullName: "Graul" },
      },
    ],
  });
  assert.equal(actionRes.intent, "executed_actions");
  assert.ok(actionRes.responseText.includes("Graul"));

  const learned = extractLearningUpdates({
    message: "I don't understand Aadhaar e-KYC, my Aadhaar is 9999 8888 7777",
    intent: "simple_guidance",
    approach: "simple_eli5",
    currentMemory: { interactionCount: 2, learnedFacts: [] },
  });
  assert.equal(learned.simplificationLevel, "simple");
  assert.equal(learned.interactionCount, 3);
  assert.equal(JSON.stringify(learned).includes("9999 8888 7777"), false);
});

test("Step 0: LLM provider chain falls back Ollama -> Groq -> Gemini cleanly", async () => {
  assert.equal(extractFirstJsonObject('<think>hmm</think>\n```json\n{"tool_calls":[]}\n```').tool_calls.length, 0);

  const calls = [];
  const mockFetch = async (url) => {
    calls.push(url);
    if (url.includes("11434/api/chat")) {
      return { ok: false, status: 503 };
    }
    if (url.includes("api.groq.com")) {
      return { ok: false, status: 429 };
    }
    if (url.includes("generativelanguage.googleapis.com") && url.includes("generateContent")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify({ thinking: "plan", tool_calls: [] }) }],
              },
            },
          ],
        }),
      };
    }
    if (url.includes("11434/api/tags")) {
      return { ok: true, status: 200, json: async () => ({ models: [{ name: "qwen2.5:7b" }] }) };
    }
    throw new Error("unexpected url " + url);
  };

  const cfg = {
    ollamaUrl: "http://127.0.0.1:11434",
    ollamaModel: "qwen2.5:7b",
    groqApiKey: "gsk_free_test",
    groqModel: "llama-3.3-70b-versatile",
    geminiApiKey: "gem_free_test",
    geminiModel: "gemini-2.5-flash",
    aiProviderOrder: "ollama,groq,gemini",
  };

  const res = await callLlmJson({
    messages: [{ role: "user", content: "hi" }],
    temperature: 0.1,
    cfg,
    fetchImpl: mockFetch,
  });
  assert.equal(res.ok, true);
  assert.equal(res.provider, "gemini");
  assert.equal(calls.length, 3);

  const caps = await resolveCapabilities(cfg, mockFetch);
  assert.equal(caps.activeProvider, "ollama");
  assert.equal(caps.offlineMode, false);

  const offlineCaps = await resolveCapabilities({}, async () => ({ ok: false, status: 500 }));
  assert.equal(offlineCaps.offlineMode, true);
  assert.equal(offlineCaps.engineDisplay, "Offline mode, limited answers");

  // Stream test for Ollama NDJSON + <think> tags
  const streamChunks = [
    JSON.stringify({ message: { content: "<think>analyzing" } }) + "\n",
    JSON.stringify({ message: { content: "</think>Hello citizen!" } }) + "\n",
  ];
  const mockStreamFetch = async () => ({
    ok: true,
    status: 200,
    body: new ReadableStream({
      start(c) {
        streamChunks.forEach((line) => c.enqueue(new TextEncoder().encode(line)));
        c.close();
      },
    }),
  });
  let gotThought = "";
  let gotTokens = "";
  const streamOut = await streamLlmChat({
    messages: [{ role: "user", content: "hello" }],
    cfg: { ollamaUrl: "http://127.0.0.1:11434", ollamaModel: "qwen2.5:7b", aiProviderOrder: "ollama" },
    fetchImpl: mockStreamFetch,
    onThinking: (t) => (gotThought += t),
    onToken: (tok) => (gotTokens += tok),
  });
  assert.equal(streamOut.ok, true);
  assert.ok(gotThought.includes("analyzing"));
  assert.equal(gotTokens, "Hello citizen!");
});

test("Requirement 1: Tool validators enforce formats, reject bad inputs, let typed overrides beat docs, and wire SSE tool planning", async () => {
  // Typed override beats model/document fields
  const conflict = normalizeAndValidateToolFields(
    { basic: { fullName: "Document Name" }, bank: { ifsc: "BADIFSC" }, identity: { docNumber: "999999990018", panNumber: "NOTPAN" } },
    { basic: { fullName: "Graul" } },
  );
  assert.equal(conflict.patch.basic.fullName, "Graul");
  assert.ok(conflict.validationErrors.length === 3); // bad IFSC, failed Verhoeff Aadhaar, bad PAN rejected!
  assert.equal(conflict.patch.bank?.ifsc, undefined);
  assert.equal(conflict.patch.identity?.docNumber, undefined);

  const valid = normalizeAndValidateToolFields(
    { docNumber: "999999990019", pan: "abcde1234f", ifsc: "sbin0000454", name: "Document Name" },
    { basic: { fullName: "Graul" } },
  );
  assert.equal(valid.ok, true);
  assert.equal(valid.patch.basic.fullName, "Graul");
  assert.equal(valid.patch.identity.panNumber, "ABCDE1234F");
  assert.equal(valid.patch.bank.ifsc, "SBIN0000454");

  assert.equal(resolveSchemeReference("SCH-003")?.name, "Stand Up India");

  // Guest attempt at mutating tool fails closed cleanly
  const guestTools = await validateAndExecuteToolCalls({
    toolCalls: [{ name: "update_profile", arguments: { fields: { fullName: "Graul" } } }],
    authedUser: null,
  });
  assert.equal(guestTools[0].ok, false);
  assert.equal(guestTools[0].authRequired, true);

  // Full 2-phase LLM SSE router test using mock callLlmJsonImpl + streamLlmChatImpl
  const plannerMsgs = buildPlannerMessages({
    message: "my name :- graul, fill my profile",
    documentsText: [{ fileName: "form.pdf", sourceKind: "pdf", rawText: "Name: Old Name\nState: Maharashtra" }],
  });
  assert.ok(plannerMsgs.some((m) => String(m.content).includes("Old Name")));

  const answerMsgs = buildAnswerMessages({
    message: "update my profile",
    toolResults: [{ tool: "update_profile", ok: false, error: "Sign in required" }],
  });
  assert.ok(answerMsgs[0].content.includes("Sign in required"));

  const mockedRouter = createAiAssistantRouter({
    resolveCapabilitiesImpl: async () => ({
      activeProvider: "ollama",
      activeModel: "qwen2.5:7b",
      engine: "ollama",
      engineDisplay: "Local Ollama (qwen2.5:7b)",
      offlineMode: false,
    }),
    callLlmJsonImpl: async () => ({
      ok: true,
      provider: "ollama",
      model: "qwen2.5:7b",
      parsedJson: {
        thinking: "Detected clarification question needed",
        tool_calls: [{ name: "ask_clarification", arguments: { question: "Which scheme would you like to apply for?" } }],
      },
    }),
    streamLlmChatImpl: async () => ({ ok: true, provider: "ollama", model: "qwen2.5:7b" }),
  });

  const app = express();
  app.use(express.json());
  app.use("/api", mockedRouter);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    const sse = await fetch(`http://127.0.0.1:${port}/api/ai/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "apply for a scheme for me", noDelay: true }),
    });
    const txt = await sse.text();
    assert.ok(txt.includes("event: tool_start"));
    assert.ok(txt.includes("event: tool_result"));
    assert.ok(txt.includes("Which scheme would you like to apply for?"));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
