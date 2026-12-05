import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";

/**
 * Renders Google reCAPTCHA v2 ("I'm not a robot") when VITE_RECAPTCHA_V2_SITE_KEY
 * is configured, or an interactive human verification checkbox matching reCAPTCHA v2
 * alongside an invisible honeypot field to block automated login/signup bots.
 */
export default function RecaptchaWidget({
  action = "login",
  onToken,
  honeypotValue = "",
  onHoneypotChange,
  resetKey = 0,
}) {
  const siteKey = String(
    import.meta.env.VITE_RECAPTCHA_V2_SITE_KEY || "",
  ).trim();
  const checkboxId = useId();
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const [widgetError, setWidgetError] = useState(false);
  const [localState, setLocalState] = useState("idle"); // 'idle' | 'verifying' | 'verified'

  // Mount Google reCAPTCHA v2 explicit widget when siteKey is configured
  useEffect(() => {
    const containerEl = containerRef.current;
    if (!siteKey || typeof window === "undefined" || !containerEl)
      return undefined;
    let active = true;

    const renderWidget = () => {
      if (!active || !window.grecaptcha?.render || !containerEl) return;
      if (widgetIdRef.current !== null) return;
      try {
        containerEl.innerHTML = "";
        setWidgetError(false);
        widgetIdRef.current = window.grecaptcha.render(containerEl, {
          sitekey: siteKey,
          theme: "light",
          callback: (token) => {
            setWidgetError(false);
            onToken?.(token);
          },
          "expired-callback": () => onToken?.(""),
          "error-callback": () => {
            setWidgetError(true);
            onToken?.("");
          },
        });
      } catch {
        setWidgetError(true);
      }
    };

    if (window.grecaptcha?.render) {
      renderWidget();
    } else {
      window.__praamanOnRecaptchaLoad = renderWidget;
      const existing = document.querySelector(
        'script[data-praaman-recaptcha="1"]',
      );
      if (!existing) {
        const s = document.createElement("script");
        s.src =
          "https://www.google.com/recaptcha/api.js?onload=__praamanOnRecaptchaLoad&render=explicit";
        s.async = true;
        s.defer = true;
        s.dataset.praamanRecaptcha = "1";
        s.onerror = () => setWidgetError(true);
        document.head.appendChild(s);
      }
    }

    return () => {
      active = false;
      if (widgetIdRef.current !== null && window.grecaptcha?.reset) {
        try {
          window.grecaptcha.reset(widgetIdRef.current);
        } catch {}
        widgetIdRef.current = null;
      }
      if (containerEl) {
        containerEl.innerHTML = "";
      }
    };
  }, [siteKey, onToken]);

  // Reset verification state when parent triggers resetKey (e.g. failed login / tab switch)
  useEffect(() => {
    if (resetKey === 0) return;
    if (siteKey && widgetIdRef.current !== null && window.grecaptcha?.reset) {
      try {
        window.grecaptcha.reset(widgetIdRef.current);
      } catch {}
    } else {
      setLocalState("idle");
    }
    onToken?.("");
  }, [resetKey, siteKey, onToken]);

  const handleCheckboxChange = (e) => {
    const checked = e.target.checked;
    if (!checked) {
      setLocalState("idle");
      onToken?.("");
      return;
    }
    // Require a browser-trusted interaction event
    if (e.nativeEvent && e.nativeEvent.isTrusted === false) {
      setLocalState("idle");
      onToken?.("");
      return;
    }

    setLocalState("verifying");
    setTimeout(() => {
      const nonce =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      setLocalState("verified");
      onToken?.(`local-human-${nonce}`);
    }, 320);
  };

  return (
    <div className="space-y-1.5">
      {/* Invisible Honeypot Trap hidden from keyboard & assistive tech */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor={`hp-${action}`}>Leave this field blank</label>
        <input
          id={`hp-${action}`}
          name="company_website_url"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypotValue}
          onChange={(e) => onHoneypotChange?.(e.target.value)}
        />
      </div>

      {siteKey ? (
        <div className="pt-1">
          <div ref={containerRef} />
          {widgetError && (
            <p className="mt-1 text-[11.5px] text-amber-600 dark:text-amber-400">
              reCAPTCHA failed to load. Check network or browser extensions and
              refresh.
            </p>
          )}
        </div>
      ) : (
        <div className="flex w-full max-w-[304px] items-center justify-between rounded-[3px] border border-[#d3d3d3] bg-[#f9f9f9] px-3 py-2 text-[#222222] shadow-[0_0_4px_1px_rgba(0,0,0,0.08)] dark:border-white/20 dark:bg-[#161e2e] dark:text-slate-100">
          <label
            htmlFor={checkboxId}
            className="flex min-h-[44px] flex-1 cursor-pointer items-center gap-3 select-none"
          >
            <span className="relative flex h-[28px] w-[28px] shrink-0 items-center justify-center">
              <input
                id={checkboxId}
                type="checkbox"
                checked={localState === "verified"}
                disabled={localState === "verifying"}
                onChange={handleCheckboxChange}
                className="peer sr-only"
              />
              {localState === "idle" && (
                <span className="h-[26px] w-[26px] rounded-[2px] border-2 border-[#c1c1c1] bg-white transition-colors hover:border-[#b2b2b2] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#1a73e8] dark:border-slate-500 dark:bg-[#0f1624]" />
              )}
              {localState === "verifying" && (
                <span className="h-[24px] w-[24px] animate-spin rounded-full border-[3px] border-[#4d90fe] border-t-transparent" />
              )}
              {localState === "verified" && (
                <span className="flex h-[26px] w-[26px] items-center justify-center rounded-[2px] text-[#009e55] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#1a73e8]">
                  <Check className="h-6 w-6 stroke-[3]" />
                </span>
              )}
            </span>
            <span className="text-[14px] font-normal tracking-normal">
              I&apos;m not a robot
            </span>
          </label>

          <div className="flex shrink-0 flex-col items-center pl-2 text-center">
            <svg
              viewBox="0 0 36 36"
              className="h-8 w-8"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M18 5a13 13 0 0 1 11.4 6.7l2.1-2.1v8.2h-8.2l3.1-3.1A8.8 8.8 0 0 0 18 9.2c-1.8 0-3.5.5-5 1.5l-3.1-3.1A12.9 12.9 0 0 1 18 5Z"
                fill="#1c3aa9"
              />
              <path
                d="M5 18c0-3.9 1.7-7.4 4.4-9.8l3.1 3.1A8.8 8.8 0 0 0 9.2 18c0 1.8.6 3.5 1.5 4.9L7.6 26A12.9 12.9 0 0 1 5 18Z"
                fill="#4285f4"
              />
              <path
                d="M18 31a13 13 0 0 1-9.6-4.2l3.1-3.1a8.8 8.8 0 0 0 13.7-1.6l3.7 2.1A13 13 0 0 1 18 31Z"
                fill="#ababab"
              />
            </svg>
            <span className="mt-0.5 text-[10px] leading-none text-[#555555] dark:text-slate-400">
              reCAPTCHA
            </span>
            <div className="mt-0.5 flex items-center gap-1 text-[8px] leading-none text-[#555555] dark:text-slate-400">
              <Link to="/privacy-policy" className="hover:underline">
                Privacy
              </Link>
              <span>-</span>
              <Link to="/terms-of-service" className="hover:underline">
                Terms
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
