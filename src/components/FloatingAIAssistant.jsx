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
  Mic,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { AuthContext } from "../context/AuthContext";
import { db, auth } from "../firebase";
import { collection, getDocs } from "firebase/firestore";
import {
  handleQuickCommand,
  handleUserMessageAsync,
} from "../services/chatbot";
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
  const [appsLoading, setAppsLoading] = useState(true);

  const dialogRef = useRef(null);
  const inputRef = useRef(null);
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
    const fetchUserApps = async () => {
      if (!user?.uid || !auth.currentUser) {
        if (alive) setAppsLoading(false);
        return;
      }
      try {
        const appsRef = collection(db, "users", user.uid, "applications");
        const snapshot = await getDocs(appsRef);
        const apps = [];
        snapshot.forEach((d) => apps.push({ id: d.id, ...d.data() }));
        if (alive) setUserApplications(apps);
      } catch (err) {
        console.error("Failed to load user applications for askPRAAMAN:", err);
      } finally {
        if (alive) setAppsLoading(false);
      }
    };
    fetchUserApps();
    return () => {
      alive = false;
    };
  }, [user?.uid]);

  const chatContext = useMemo(
    () => ({
      sessionId: `floating-${user?.uid || "guest"}`,
      user,
      applications: userApplications,
    }),
    [user, userApplications],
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

  const sendMessage = useCallback(
    (rawText) => {
      const text = String(rawText ?? input).trim();
      if (!text || loading) return;

      setInput("");
      const timestamp = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      const userMsg = { id: `u-${Date.now()}`, role: "user", text, timestamp };

      setMessages((prev) => [...prev, userMsg]);
      setLoading(true);

      setTimeout(async () => {
        try {
          const reply =
            handleQuickCommand(text, chatContext) ||
            (await handleUserMessageAsync(text, chatContext));

          const aiMsg = {
            id: `a-${Date.now()}`,
            role: "ai",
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
            if (user?.uid && auth.currentUser && backend?.saveChatSession) {
              backend
                .saveChatSession(
                  user.uid,
                  {
                    id: `floating-chat-${user.uid}`,
                    title: `askPRAAMAN: ${text.slice(0, 28)}`,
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
            return nextList;
          });
        } catch (err) {
          console.error("askPRAAMAN reply error:", err);
          setMessages((prev) => [
            ...prev,
            {
              id: `err-${Date.now()}`,
              role: "ai",
              text: "Sorry, something went wrong. Please try again.",
              timestamp: new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
            },
          ]);
        } finally {
          setLoading(false);
        }
      }, 280);
    },
    [input, loading, chatContext, user],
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
        className="floating-chat-panel floating-chat-widget overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-slate-900 shadow-[0_22px_55px_rgba(15,35,88,0.26)] dark:border-white/15 dark:bg-[#0b101d] dark:text-slate-100"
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
            </div>

            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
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
              {user && role === "citizen" && (
                <Link
                  to="/dashboard/ai-assistant"
                  onClick={() => setIsOpen(false)}
                  aria-label="Open full AI Assistant workspace"
                  title="Open full workspace"
                  className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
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
                          {formatMessageParts(msg.text)}
                        </div>
                        {isAi && msg.suggestions && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {msg.suggestions.slice(0, 3).map((chip, cIdx) => (
                              <button
                                key={cIdx}
                                type="button"
                                onClick={() => sendMessage(chip.label)}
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

                {loading && (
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
            <div className="flex items-center gap-2">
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

              <input
                ref={inputRef}
                id="ask-praaman-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  isListening
                    ? "Listening..."
                    : "Try: Find schemes I'm eligible for"
                }
                aria-label="Ask PRAAMAN AI Assistant"
                disabled={loading}
                className="min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-4 py-2.5 sm:py-2 text-[14px] sm:text-[13.5px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 dark:border-white/15 dark:bg-white/5 dark:text-white dark:placeholder:text-slate-500"
              />

              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className={`flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full transition ${
                  input.trim() && !loading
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
