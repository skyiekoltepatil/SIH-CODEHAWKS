import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Maximize2,
  Minimize2,
  Mic,
  Paperclip,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { AuthContext } from "../context/AuthContext";
import { auth } from "../firebase";
import CitizenProfileModal from "./CitizenProfileModal";
import {
  handleQuickCommand,
  handleUserMessageAsync,
  streamAiAssistantReply,
  fetchAiCapabilities,
  sendAiFeedback,
} from "../services/chatbot";
import { syncToolResultToClient } from "../services/aiActions";
import {
  getWebLlmState,
  hasWebGpuSupport,
  loadWebLlmEngine,
} from "../services/webLlmClient";
import backend from "../services/bharatBackend.js";
import { Mascot } from "page-mascot";
import assistantMascot from "../assets/praaman-assistant.png";
import praamanIcon from "../assets/praaman-icon.png";

const MASCOT_DIRECTIONS = "/mascots/praaman-directions.webp";
const MASCOT_REACTIONS = "/mascots/praaman-reactions.webp";

const SUPPORTS_POPOVER =
  typeof HTMLElement !== "undefined" &&
  Object.hasOwn(HTMLElement.prototype, "popover");

const PROMPT_GRID = [
  "Track my scheme application status.",
  "I want to access documents from DigiLocker.",
  "Show available government welfare schemes.",
  "I want to verify Aadhaar e-KYC & PAN.",
];

function formatMessageParts(text) {
  if (!text) return null;
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return (
    <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i} className="font-bold">
            {part.slice(2, -2)}
          </strong>
        ) : (
          part
        ),
      )}
    </div>
  );
}

export default function FloatingAIAssistant() {
  const { user, role } = useContext(AuthContext);
  const location = useLocation();

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [userApplications, setUserApplications] = useState([]);
  const [userProfile, setUserProfile] = useState({});
  const [appsLoading, setAppsLoading] = useState(true);
  const [expandedThoughts, setExpandedThoughts] = useState({});
  const [isExpandedWindow, setIsExpandedWindow] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [feedbackSent, setFeedbackSent] = useState({});
  const [aiCaps, setAiCaps] = useState(null);
  const [preferWebGpu, setPreferWebGpu] = useState(() => getWebLlmState().ready);
  const [webGpuProgress, setWebGpuProgress] = useState(null);
  const [showTenStepModal, setShowTenStepModal] = useState(false);

  useEffect(() => {
    if (isOpen && !aiCaps) {
      fetchAiCapabilities().then((c) => setAiCaps(c));
    }
  }, [isOpen, aiCaps]);

  const handleEnableWebGpu = async () => {
    try {
      setWebGpuProgress({ progress: 1, text: "Loading WebGPU..." });
      await loadWebLlmEngine({ onProgress: (p) => setWebGpuProgress(p) });
      setPreferWebGpu(true);
      setWebGpuProgress(null);
    } catch (err) {
      console.error("WebGPU error:", err);
      setWebGpuProgress(null);
    }
  };

  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const sendRef = useRef(null);

  const dialogId = useId();
  const titleId = useId();

  const isPortalRoute =
    location.pathname.startsWith("/officer") ||
    location.pathname.startsWith("/admin") ||
    location.pathname === "/dashboard/ai-assistant";

  useEffect(() => {
    let alive = true;
    const fetchUserContext = async () => {
      if (!user?.uid || !auth.currentUser) {
        if (alive) setAppsLoading(false);
        return;
      }
      try {
        const [apps, profile] = await Promise.all([
          backend.listApplications(user.uid),
          backend.loadProfile(user.uid),
        ]);
        if (alive) {
          setUserApplications(apps || []);
          setUserProfile(profile || {});
        }
      } catch (err) {
        console.error("Failed to load user context for askPRAAMAN:", err);
      } finally {
        if (alive) setAppsLoading(false);
      }
    };
    fetchUserContext();

    const onProfileUpdated = (e) => {
      if (alive && e?.detail?.profile) setUserProfile(e.detail.profile);
    };
    const onAppsUpdated = (e) => {
      if (alive && e?.detail) {
        setUserApplications((prev) => [e.detail, ...(Array.isArray(prev) ? prev : [])]);
      }
    };
    window.addEventListener("praaman:profile-updated", onProfileUpdated);
    window.addEventListener("praaman:applications-updated", onAppsUpdated);

    return () => {
      alive = false;
      window.removeEventListener("praaman:profile-updated", onProfileUpdated);
      window.removeEventListener("praaman:applications-updated", onAppsUpdated);
    };
  }, [user?.uid]);

  const chatContext = useMemo(
    () => ({
      sessionId: `floating-${user?.uid || "guest"}`,
      user: {
        ...user,
        name: userProfile?.basic?.fullName || user?.name || "Citizen",
        profile: userProfile,
      },
      applications: userApplications,
    }),
    [user, userProfile, userApplications],
  );

  useEffect(() => {
    const handleOpenChatbot = () => {
      if (!isPortalRoute) setIsOpen(true);
    };
    window.addEventListener("openChatbot", handleOpenChatbot);
    return () => window.removeEventListener("openChatbot", handleOpenChatbot);
  }, [isPortalRoute]);

  useEffect(() => {
    if (isPortalRoute) {
      queueMicrotask(() => setIsOpen(false));
    }
  }, [isPortalRoute]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !isPortalRoute) {
      if (SUPPORTS_POPOVER) {
        try {
          if (!dialog.matches(":popover-open")) dialog.showPopover();
        } catch {
          if (!dialog.open) dialog.show();
        }
      } else if (!dialog.open) {
        dialog.show();
      }
      requestAnimationFrame(() =>
        inputRef.current?.focus({ preventScroll: true }),
      );
    } else {
      if (SUPPORTS_POPOVER) {
        try {
          if (dialog.matches(":popover-open")) dialog.hidePopover();
        } catch {
          if (dialog.open) dialog.close();
        }
      } else if (dialog.open) {
        dialog.close();
      }
    }
  }, [isOpen, isPortalRoute]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleAttachmentSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setAttachments((prev) => [
      ...prev,
      ...files.map((file) => ({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        name: file.name,
        size: `${Math.max(1, Math.round(file.size / 1024))} KB`,
        type: /\.(docx|doc)$/i.test(file.name)
          ? "docx"
          : /\.pdf$/i.test(file.name)
            ? "pdf"
            : /\.json$/i.test(file.name)
              ? "json"
              : file.type.startsWith("image/")
                ? "image"
                : "doc",
      })),
    ]);
    e.target.value = "";
  };

  const sendMessage = useCallback(
    async (rawText, sendOpts = {}) => {
      const candidate = typeof rawText === "string" ? rawText : input;
      const text = String(candidate || "").trim();
      const currentAttachments = [...attachments];
      if ((!text && currentAttachments.length === 0) || loading) return;

      setInput("");
      setAttachments([]);
      const timestamp = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      const userMsg = {
        id: `u-${Date.now()}`,
        role: "user",
        text:
          text ||
          (currentAttachments.length === 1
            ? `Uploaded ${currentAttachments[0].name}`
            : `Uploaded ${currentAttachments.length} files`),
        attachments: currentAttachments.map((a) => ({ id: a.id, name: a.name, type: a.type })),
        timestamp,
      };
      const priorHistory = messages.slice(-8);

      setMessages((prev) => [...prev, userMsg]);
      setLoading(true);

      const syncToCloud = (nextList) => {
        if (user?.uid && auth.currentUser && backend?.saveChatSession) {
          backend
            .saveChatSession(
              user.uid,
              {
                id: `floating-chat-${user.uid}`,
                title: `askPRAAMAN: ${(text || "Document").slice(0, 28)}`,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                messages: nextList,
              },
              user.email,
            )
            .catch((err) =>
              console.error("Failed to sync askPRAAMAN chat:", err),
            );
        }
      };

      const quickReply = !sendOpts.requestedApproach
        ? handleQuickCommand(text, chatContext)
        : null;
      if (quickReply && currentAttachments.length === 0) {
        setTimeout(async () => {
          try {
            const reply = quickReply || (await handleUserMessageAsync(text, chatContext));
            const aiMsg = {
              id: `a-${Date.now()}`,
              role: "ai",
              promptText: text,
              text:
                reply.text ||
                "I'm not sure how to help with that. Try asking about schemes, KYC, or application tracking.",
              suggestions:
                Array.isArray(reply.suggestions) && reply.suggestions.length > 0
                  ? reply.suggestions
                  : undefined,
              timestamp: new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
            };

            setMessages((prev) => {
              const nextList = [...prev, aiMsg];
              syncToCloud(nextList);
              return nextList;
            });
          } catch (err) {
            console.error("askPRAAMAN reply error:", err);
          } finally {
            setLoading(false);
          }
        }, 200);
        return;
      }

      const aiMsgId = `a-${Date.now()}`;
      const initSteps = [
        {
          phase: "intake_orchestrator",
          label: currentAttachments.length
            ? "Reading Documents for AI Planner"
            : "Understanding Request & Tool Context",
          detail: currentAttachments.length
            ? `Extracting ${currentAttachments.length} file(s) so the AI can resolve fields and run tools...`
            : "Connecting to active AI provider chain...",
        },
      ];
      setMessages((prev) => [
        ...prev,
        {
          id: aiMsgId,
          role: "ai",
          promptText: text,
          text: "",
          thinkingSteps: initSteps,
          toolResults: [],
          isStreaming: true,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);

      try {
        let profileRef = userProfile;
        const streamedToolResults = [];

        const reply = await streamAiAssistantReply({
          message:
            text ||
            (currentAttachments.length > 0
              ? `Read uploaded document(s): ${currentAttachments.map((a) => a.name).join(", ")}`
              : ""),
          history: priorHistory,
          chatContext,
          attachments: currentAttachments,
          requestedApproach: sendOpts.requestedApproach || "",
          preferWebGpu,
          onThinking: (_step, allSteps) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === aiMsgId
                  ? { ...m, thinkingSteps: allSteps, isStreaming: true }
                  : m,
              ),
            );
          },
          onToolStart: (tools) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === aiMsgId
                  ? {
                      ...m,
                      thinkingSteps: [
                        ...(m.thinkingSteps || []),
                        {
                          phase: "tool_start",
                          label: `Validating Tools (${tools.join(", ")})`,
                          detail: "Applying schema/format checks and updating PostgreSQL...",
                        },
                      ],
                    }
                  : m,
              ),
            );
          },
          onToolResult: async (toolRes, allResults) => {
            streamedToolResults.push(toolRes);
            profileRef = await syncToolResultToClient({
              toolResult: toolRes,
              user,
              existingProfile: profileRef,
              onProfileUpdated: (nextCp) => setUserProfile(nextCp),
              onApplicationCreated: (createdApp) =>
                setUserApplications((prev) => [
                  createdApp,
                  ...(Array.isArray(prev) ? prev : []),
                ]),
            });
            setMessages((prev) =>
              prev.map((m) =>
                m.id === aiMsgId
                  ? { ...m, toolResults: allResults || [...streamedToolResults] }
                  : m,
              ),
            );
          },
          onToken: (_token, fullText) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === aiMsgId
                  ? { ...m, text: fullText, isStreaming: true }
                  : m,
              ),
            );
          },
        });

        const finalAiMsg = {
          id: aiMsgId,
          role: "ai",
          promptText: text,
          text:
            reply.text ||
            "I'm not sure how to help with that. Try asking about schemes, KYC, or application tracking.",
          thinkingSteps: reply.thinkingSteps || initSteps,
          toolResults:
            Array.isArray(reply.toolResults) && reply.toolResults.length > 0
              ? reply.toolResults
              : streamedToolResults,
          engine: reply.engine || "hybrid-live-db",
          engineDisplay:
            reply.engineDisplay ||
            (reply.offlineMode ? "Offline mode, limited answers" : aiCaps?.engineDisplay || "Live AI"),
          offlineMode: Boolean(reply.offlineMode),
          intent: reply.intent || "general_copilot",
          actionBtn: reply.actionBtn,
          isStreaming: false,
          suggestions:
            Array.isArray(reply.suggestions) && reply.suggestions.length > 0
              ? reply.suggestions
              : undefined,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };

        setMessages((prev) => {
          const nextList = prev.map((m) => (m.id === aiMsgId ? finalAiMsg : m));
          syncToCloud(nextList);
          return nextList;
        });
      } catch (err) {
        console.error("askPRAAMAN reply error:", err);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId
              ? {
                  ...m,
                  isStreaming: false,
                  text:
                    m.text ||
                    "Sorry, something went wrong. Please try again.",
                }
              : m,
          ),
        );
      } finally {
        setLoading(false);
      }
    },
    [
      input,
      attachments,
      loading,
      messages,
      chatContext,
      user,
      userProfile,
      preferWebGpu,
      aiCaps,
    ],
  );

  useEffect(() => {
    sendRef.current = sendMessage;
  }, [sendMessage]);

  useEffect(() => {
    const SpeechRecognition =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;
    if (!SpeechRecognition) return;
    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = false;
    rec.onstart = () => setIsListening(true);
    rec.onend = () => setIsListening(false);
    rec.onerror = () => setIsListening(false);
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput(transcript);
        setTimeout(() => sendRef.current?.(transcript), 200);
      }
    };
    recognitionRef.current = rec;
    return () => {
      try {
        rec.stop();
      } catch {}
    };
  }, []);

  const toggleVoice = () => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      try {
        recognitionRef.current.lang =
          localStorage.getItem("site_language") === "hi"
            ? "hi-IN"
            : localStorage.getItem("site_language") === "mr"
              ? "mr-IN"
              : "en-IN";
        recognitionRef.current.start();
      } catch {
        setIsListening(false);
      }
    }
  };

  if (isPortalRoute) return null;

  return (
    <>
      {/* Non-modal Bottom-Right askPRAAMAN Dialog Panel */}
      <dialog
        ref={dialogRef}
        id={dialogId}
        popover={SUPPORTS_POPOVER ? "manual" : undefined}
        aria-labelledby={titleId}
        className={`floating-chat-panel floating-chat-widget ${
          isExpandedWindow ? "floating-chat-expanded" : ""
        } overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-slate-900 shadow-[0_22px_55px_rgba(15,35,88,0.22)] dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-100`}
      >
        <div className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl">
          {/* Royal Blue Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 bg-gradient-to-r from-[#1c4ac7] via-[#2256db] to-[#275fe6] px-3.5 py-2.5 sm:px-4 sm:py-3 text-white">
            <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/95 p-1 shadow-xs">
                <img
                  src={praamanIcon}
                  alt=""
                  aria-hidden="true"
                  className="h-full w-full object-contain"
                />
              </span>
              <span
                className="h-4.5 w-px shrink-0 bg-white/30"
                aria-hidden="true"
              />
              <h2
                id={titleId}
                className="flex shrink-0 items-baseline gap-0.5 text-[15.5px] sm:text-[16.5px] font-bold tracking-tight leading-none"
              >
                <span className="font-semibold text-white">ask</span>
                <span className="font-extrabold text-[#fb923c]">PRAAMAN</span>
              </h2>
              <span className="rounded-full border border-white/40 bg-white/10 px-2 py-0.5 text-[9.5px] font-bold tracking-wider uppercase text-white">
                BETA
              </span>
              <span
                title={
                  preferWebGpu && getWebLlmState().ready
                    ? `Browser WebGPU (${getWebLlmState().modelId})`
                    : aiCaps?.engineDisplay || "AI Engine"
                }
                className={`hidden min-[460px]:inline-flex max-w-[170px] truncate rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
                  preferWebGpu && getWebLlmState().ready
                    ? "bg-emerald-400/25 text-emerald-100 border border-emerald-300/40"
                    : aiCaps && !aiCaps.offlineMode
                      ? "bg-white/15 text-white border border-white/30"
                      : "bg-amber-400/25 text-amber-100 border border-amber-300/40"
                }`}
              >
                {preferWebGpu && getWebLlmState().ready
                  ? "WebGPU Live"
                  : aiCaps?.offlineMode
                    ? "Offline Fallback"
                    : aiCaps?.activeProvider?.toUpperCase() || "LIVE"}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
              {aiCaps?.offlineMode && hasWebGpuSupport() && !getWebLlmState().ready && (
                <button
                  type="button"
                  onClick={handleEnableWebGpu}
                  disabled={Boolean(webGpuProgress)}
                  className="rounded-lg bg-white/15 px-2 py-1 text-[10px] font-semibold text-white hover:bg-white/25 cursor-pointer"
                  title="Load local WebGPU model in Chrome"
                >
                  {webGpuProgress ? `${webGpuProgress.progress}%` : "WebGPU"}
                </button>
              )}
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  aria-label="New conversation"
                  title="New conversation"
                  className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsExpandedWindow((prev) => !prev)}
                aria-label={isExpandedWindow ? "Restore default AI size" : "Expand AI window"}
                title={isExpandedWindow ? "Compact size" : "Larger window"}
                className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
              >
                {isExpandedWindow ? (
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              {user && role === "citizen" && (
                <Link
                  to="/dashboard/ai-assistant"
                  onClick={() => setIsOpen(false)}
                  aria-label="Open full AI Assistant page"
                  title="Open full AI page"
                  className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Minimize AI Assistant"
                className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white/90 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <ChevronDown className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close AI Assistant"
                className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white/90 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Scrollable Welcome / Conversation Area */}
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#fcfdff] px-3.5 py-4 sm:px-5 sm:py-5 dark:bg-[#0b101d]">
            {appsLoading ? (
              <div className="my-auto flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
                <span className="h-7 w-7 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
                <span className="text-[13px] font-medium">
                  Preparing askPRAAMAN...
                </span>
              </div>
            ) : messages.length === 0 ? (
              <div className="my-auto flex flex-col items-center">
                <div className="flex h-[90px] w-[90px] items-end justify-center overflow-hidden rounded-full border-[2.5px] border-[#0e3282] bg-white shadow-sm">
                  <Mascot
                    directions={MASCOT_DIRECTIONS}
                    reactions={MASCOT_REACTIONS}
                    size={90}
                    label="askPRAAMAN assistant"
                    className="translate-y-[5%] scale-[1.06] cursor-pointer"
                  />
                </div>

                <h3 className="mt-3.5 text-center text-[21px] font-bold tracking-tight text-slate-900 dark:text-white">
                  Namaste! How can I help?
                </h3>
                <p className="mt-1.5 text-center text-[13px] font-medium text-slate-400 dark:text-slate-500">
                  Try asking
                </p>

                {/* Highlighted Wide Prompt Card */}
                <button
                  type="button"
                  onClick={() => sendMessage("Find schemes I'm eligible for")}
                  className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-3 text-left shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition hover:border-blue-300 hover:shadow-md dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] cursor-pointer"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ffedd5] text-[#f97316] dark:bg-orange-500/20">
                    <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <span className="flex-1 text-[13.5px] font-bold text-slate-800 dark:text-white">
                    Find schemes I&apos;m eligible for
                  </span>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-orange-300 text-[#f97316] dark:border-orange-500/50">
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </button>

                {/* 2x2 Quick Prompts Grid */}
                <div className="mt-3 grid w-full grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
                  {PROMPT_GRID.map((promptText) => (
                    <button
                      key={promptText}
                      type="button"
                      onClick={() => sendMessage(promptText)}
                      className="flex min-h-[74px] items-center rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left text-[12.5px] font-medium leading-snug text-slate-700 shadow-[0_1px_4px_rgba(15,23,42,0.02)] transition hover:border-blue-300 hover:bg-slate-50/70 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08] cursor-pointer"
                    >
                      {promptText}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3.5">
                {messages.map((msg) => {
                  const isAi = msg.role === "ai";
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2 ${isAi ? "justify-start" : "justify-end"}`}
                    >
                      {isAi && (
                        <img
                          src={assistantMascot}
                          alt=""
                          aria-hidden="true"
                          className="h-7 w-7 shrink-0 rounded-full border border-[#0e3282]/40 bg-white object-cover object-top"
                        />
                      )}
                      <div
                        className={`flex max-w-[82%] flex-col ${isAi ? "items-start" : "items-end"}`}
                      >
                        <div
                          className={`rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                            isAi
                              ? "rounded-bl-xs border border-slate-200/80 bg-white text-slate-800 shadow-2xs dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-100"
                              : "rounded-br-xs bg-[#1d4ed8] text-white shadow-xs"
                          }`}
                        >
                          {isAi &&
                            Array.isArray(msg.thinkingSteps) &&
                            msg.thinkingSteps.length > 0 && (
                              <details
                                open={
                                  expandedThoughts[msg.id] !== undefined
                                    ? expandedThoughts[msg.id]
                                    : Boolean(msg.isStreaming)
                                }
                                onToggle={(e) => {
                                  const isOpenNow = e.currentTarget.open;
                                  setExpandedThoughts((prev) =>
                                    prev[msg.id] === isOpenNow
                                      ? prev
                                      : { ...prev, [msg.id]: isOpenNow },
                                  );
                                }}
                                className="mb-2 rounded-lg border border-blue-200/70 bg-blue-50/50 px-2.5 py-1.5 text-[11px] dark:border-blue-800/40 dark:bg-blue-950/30"
                              >
                                <summary className="cursor-pointer select-none font-semibold text-[#1d4ed8] dark:text-blue-300">
                                  {msg.isStreaming
                                    ? "Thinking privately (Zero-Key)..."
                                    : `Reasoning (${msg.thinkingSteps.length} steps · Zero-Key)`}
                                </summary>
                                <ul className="mt-1.5 space-y-1 border-t border-blue-200/50 pt-1.5 text-[10.5px] text-slate-600 dark:border-white/10 dark:text-slate-300">
                                  {msg.thinkingSteps.map((step, sIdx) => (
                                    <li key={`${step.phase || "s"}-${sIdx}`}>
                                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                                        {step.label}:
                                      </span>{" "}
                                      {step.detail}
                                    </li>
                                  ))}
                                </ul>
                              </details>
                            )}
                          {isAi &&
                            Array.isArray(msg.toolResults) &&
                            msg.toolResults.length > 0 && (
                              <div className="mb-2 flex flex-wrap gap-1">
                                {msg.toolResults.map((tr, tIdx) => (
                                  <span
                                    key={`${tr.tool || "t"}-${tIdx}`}
                                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold ${
                                      tr.ok
                                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-300"
                                        : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/50 dark:bg-rose-950/40 dark:text-rose-300"
                                    }`}
                                  >
                                    <span>{tr.ok ? "✓" : "⚠"}</span>
                                    <span>
                                      {tr.tool === "update_profile" || tr.tool === "fill_form"
                                        ? tr.ok
                                          ? `Updated ${(tr.updatedFields || []).slice(0, 2).join(", ")}`
                                          : tr.error || "Validation error"
                                        : tr.tool === "apply_scheme"
                                          ? tr.ok
                                            ? `Applied ${tr.appId}`
                                            : tr.error || "Apply error"
                                          : tr.tool === "transfer_data"
                                            ? tr.ok
                                              ? `Sent ${tr.transferId}`
                                              : tr.error || "Transfer failed"
                                            : tr.tool === "ask_clarification"
                                              ? "Clarification"
                                              : tr.error || tr.tool}
                                    </span>
                                  </span>
                                ))}
                              </div>
                            )}
                          {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
                            <div className="mb-1.5 flex flex-wrap gap-1">
                              {msg.attachments.map((att) => (
                                <span
                                  key={att.id}
                                  className="rounded-md bg-white/20 px-2 py-0.5 text-[10.5px] font-medium"
                                >
                                  📎 {att.name}
                                </span>
                              ))}
                            </div>
                          )}
                          <div aria-live={msg.isStreaming ? "polite" : undefined}>
                            {msg.text
                              ? formatMessageParts(msg.text)
                              : msg.isStreaming
                                ? "Analyzing securely..."
                                : null}
                          </div>
                          {isAi && msg.actionBtn && (
                            msg.actionBtn.to === "/dashboard/citizen-profile" ||
                            /10-step/i.test(msg.actionBtn.label || "") ? (
                              <button
                                type="button"
                                onClick={() => setShowTenStepModal(true)}
                                className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#1d4ed8] px-3 py-1 text-[11.5px] font-semibold text-white hover:bg-[#1e40af] cursor-pointer"
                              >
                                {msg.actionBtn.label}
                              </button>
                            ) : (
                              <Link
                                to={msg.actionBtn.to}
                                onClick={() => setIsOpen(false)}
                                className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#1d4ed8] px-3 py-1 text-[11.5px] font-semibold text-white hover:bg-[#1e40af]"
                              >
                                {msg.actionBtn.label}
                              </Link>
                            )
                          )}
                        </div>
                        {isAi && !msg.isStreaming && (
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              aria-label="Thumbs up"
                              title="Helpful"
                              onClick={() => {
                                setFeedbackSent((p) => ({ ...p, [msg.id]: "helpful" }));
                                sendAiFeedback({ mode: "helpful", topic: msg.intent || "general" });
                              }}
                              className={`inline-flex items-center justify-center rounded-full border p-1 cursor-pointer transition ${
                                feedbackSent[msg.id] === "helpful"
                                  ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                  : "border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-white/15 dark:text-slate-400"
                              }`}
                            >
                              <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label="Thumbs down"
                              title="Not helpful"
                              onClick={() => {
                                setFeedbackSent((p) => ({ ...p, [msg.id]: "not_helpful" }));
                                sendAiFeedback({ mode: "not_helpful", topic: msg.intent || "general" });
                              }}
                              className={`inline-flex items-center justify-center rounded-full border p-1 cursor-pointer transition ${
                                feedbackSent[msg.id] === "not_helpful"
                                  ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                                  : "border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-white/15 dark:text-slate-400"
                              }`}
                            >
                              <ThumbsDown className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                sendAiFeedback({ mode: "simpler", topic: msg.intent || "general" });
                                sendMessage(
                                  "I don't understand, explain simply step by step what to do",
                                  { requestedApproach: "simple_eli5" },
                                );
                              }}
                              className="rounded-full border border-slate-200 px-2 py-0.5 text-[10.5px] font-medium text-slate-600 hover:bg-blue-50 hover:text-blue-700 dark:border-white/15 dark:text-slate-300 cursor-pointer"
                            >
                              Explain simply
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                sendAiFeedback({ mode: "different_style", topic: msg.intent || "general" });
                                sendMessage(msg.promptText || "Explain differently");
                              }}
                              className="rounded-full border border-slate-200 px-2 py-0.5 text-[10.5px] font-medium text-slate-600 hover:bg-blue-50 hover:text-blue-700 dark:border-white/15 dark:text-slate-300 cursor-pointer"
                            >
                              Different style
                            </button>
                          </div>
                        )}
                        {isAi && msg.suggestions && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {msg.suggestions.slice(0, 3).map((chip, cIdx) => (
                              <button
                                key={cIdx}
                                type="button"
                                onClick={() => sendMessage(chip.command || chip.label)}
                                className="rounded-full border border-blue-200/80 bg-blue-50/70 px-2.5 py-1 text-[11px] font-semibold text-[#1d4ed8] transition hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300 cursor-pointer"
                              >
                                {chip.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {loading && !messages.some((m) => m.isStreaming) && (
                  <div className="flex items-center gap-2 text-[12px] text-slate-400">
                    <img
                      src={assistantMascot}
                      alt=""
                      aria-hidden="true"
                      className="h-6 w-6 rounded-full border border-[#0e3282]/40 bg-white object-cover object-top"
                    />
                    <span>askPRAAMAN is typing...</span>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Bottom Pill Input Dock */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="shrink-0 border-t border-slate-200/80 bg-white px-3 pb-2.5 pt-2.5 sm:px-4 sm:pt-3 dark:border-white/10 dark:bg-[#0b101d]"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.docx,.doc,.json,.txt,.csv"
              onChange={handleAttachmentSelect}
              className="hidden"
            />
            {attachments.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {attachments.map((att) => (
                  <span
                    key={att.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-800 dark:border-blue-700/50 dark:bg-blue-950/50 dark:text-blue-200"
                  >
                    <span className="max-w-[140px] truncate">{att.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                      }
                      aria-label={`Remove ${att.name}`}
                      className="text-blue-500 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach document (PDF, DOCX, Image, JSON)"
                title="Attach document (PDF, DOCX, Image, JSON)"
                className="flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full bg-[#eef3ff] text-[#2563eb] transition hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-400 dark:hover:bg-blue-500/25 cursor-pointer"
              >
                <Paperclip className="h-4.5 w-4.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={toggleVoice}
                aria-label={
                  isListening ? "Stop voice input" : "Start voice input"
                }
                title={isListening ? "Listening..." : "Voice input"}
                className={`flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full transition cursor-pointer ${
                  isListening
                    ? "animate-pulse bg-rose-500 text-white"
                    : "bg-[#eef3ff] text-[#2563eb] hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-400 dark:hover:bg-blue-500/25"
                }`}
              >
                <Mic className="h-4.5 w-4.5" aria-hidden="true" />
              </button>

              <textarea
                ref={inputRef}
                id="ask-praaman-input"
                rows={1}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 112)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (!loading && (input.trim() || attachments.length > 0)) {
                      sendMessage();
                    }
                  }
                }}
                placeholder={
                  isListening
                    ? "Listening..."
                    : "Ask anything (Shift+Enter for new line)"
                }
                aria-label="Ask PRAAMAN AI Assistant"
                disabled={loading}
                className="min-w-0 flex-1 max-h-28 resize-none overflow-y-auto rounded-2xl border border-slate-200 bg-white px-4 py-2.5 sm:py-2 text-[14px] sm:text-[13.5px] leading-snug text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 dark:border-white/15 dark:bg-white/5 dark:text-white dark:placeholder:text-slate-500"
              />

              <button
                type="submit"
                disabled={loading || (!input.trim() && attachments.length === 0)}
                aria-label="Send message"
                className={`flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full transition ${
                  (input.trim() || attachments.length > 0) && !loading
                    ? "bg-[#1d4ed8] text-white hover:bg-[#1e40af] cursor-pointer"
                    : "bg-slate-200 text-slate-400 dark:bg-white/10 dark:text-slate-500 cursor-not-allowed"
                }`}
              >
                <ArrowUp className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1.5 text-center text-[11px] text-slate-400 dark:text-slate-500">
              AI-generated responses may be inaccurate.
            </p>
          </form>
        </div>
      </dialog>

      {/* Live 10-Step Citizen Profile Window inside AI */}
      <CitizenProfileModal
        open={showTenStepModal}
        onClose={() => setShowTenStepModal(false)}
        onOpenFullPage={() => setIsOpen(false)}
      />

      {/* Responsive askPRAAMAN Floating Launcher: compact circular FAB on phones, edge-docked expandable tab on tablet/desktop */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-expanded={isOpen}
          aria-controls={dialogId}
          aria-label="Open askPRAAMAN AI Assistant"
          className="floating-ai-trigger group fixed right-3 bottom-[max(1rem,calc(env(safe-area-inset-bottom,0px)+0.75rem))] sm:right-0 sm:bottom-[clamp(4.5rem,18vh,9.5rem)] z-[110] flex items-center cursor-pointer border-0 bg-transparent p-0"
        >
          {/* Interactive Cursor-Tracking Mascot Medallion */}
          <span className="relative z-10 sm:-mr-5 flex h-[54px] w-[54px] shrink-0 items-end justify-center overflow-hidden rounded-full border-[2.5px] border-[#0c2d7a] bg-white shadow-[0_8px_22px_rgba(12,45,122,0.36)] ring-[3px] ring-[#1d419e] transition-transform duration-300 ease-out group-hover:scale-105 group-active:scale-95 dark:shadow-[0_6px_22px_rgba(37,99,235,0.45)]">
            <Mascot
              directions={MASCOT_DIRECTIONS}
              reactions={MASCOT_REACTIONS}
              size={54}
              label="askPRAAMAN assistant"
              className="pointer-events-none translate-y-[6%] scale-[1.1]"
            />
          </span>

          {/* Royal-Blue Bar (Desktop/Tablet): peeking stub at rest, expands leftward on hover/focus to reveal askPRAAMAN */}
          <span className="hidden sm:flex h-[42px] items-center overflow-hidden bg-gradient-to-r from-[#1d419e] to-[#234cb5] pl-7 pr-2.5 text-[15.5px] font-bold tracking-tight text-white shadow-[0_10px_24px_rgba(12,45,122,0.34)] ring-1 ring-white/15 transition-all duration-300 ease-out group-hover:pl-8 group-hover:pr-5 group-focus-visible:pl-8 group-focus-visible:pr-5">
            <span className="inline-flex max-w-0 items-center overflow-hidden whitespace-nowrap opacity-0 transition-all duration-300 ease-out group-hover:max-w-[140px] group-hover:opacity-100 group-focus-visible:max-w-[140px] group-focus-visible:opacity-100">
              <span className="text-white">ask</span>
              <span className="text-[#fb923c]">PRAAMAN</span>
            </span>
          </span>
        </button>
      )}
    </>
  );
}
