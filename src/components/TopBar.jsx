import React, { useEffect, useRef, useState } from "react";
import "./TopBar.css";
import AccessibilityMenu from "./AccessibilityMenu";
import { AnimatedThemeToggler } from "./AnimatedThemeToggler";
import { translatePageTo } from "../utils/pageTranslator";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी" },
  { code: "ta", label: "தமிழ்" },
  { code: "te", label: "తెలుగు" },
  { code: "pa", label: "ਪੰਜਾਬੀ" },
  { code: "gu", label: "ગુજરાતી" },
  { code: "mr", label: "मराठी" },
];

export default function TopBar() {
  const [lang, setLang] = useState(
    () => localStorage.getItem("site_language") || "en",
  );
  const [isA11yOpen, setIsA11yOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const langMenuRef = useRef(null);

  useEffect(() => {
    const handleOpenA11y = () => setIsA11yOpen(true);
    window.addEventListener("open-a11y-menu", handleOpenA11y);
    return () => window.removeEventListener("open-a11y-menu", handleOpenA11y);
  }, []);

  useEffect(() => {
    if (!langOpen) return;
    const onPointerDown = (e) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target)) {
        setLangOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setLangOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [langOpen]);

  useEffect(() => {
    const savedLang = localStorage.getItem("site_language") || "en";
    if (savedLang && savedLang !== "en") {
      translatePageTo(savedLang).catch(() => {});
    }
  }, []);

  const handleLanguageChange = (selectedLang) => {
    setLang(selectedLang);
    setLangOpen(false);
    localStorage.setItem("site_language", selectedLang);

    // Dispatch custom event and storage event so all components and TTS know immediately
    window.dispatchEvent(
      new CustomEvent("siteLanguageChange", { detail: { lang: selectedLang } }),
    );
    window.dispatchEvent(new Event("storage"));

    translatePageTo(selectedLang).catch(() => {});
  };

  return (
    <div className="topbar">
      <div className="topbar-left">
        <div className="topbar-item">
          <img
            src="https://upload.wikimedia.org/wikipedia/commons/5/55/Emblem_of_India.svg"
            alt="Emblem"
            className="emblem-logo"
          />
          <div className="gov-text">
            <span>Ministry of Electronics and</span>
            <span>Information Technology</span>
          </div>
        </div>
      </div>

      <div className="topbar-right">
        <button
          type="button"
          className="topbar-icon-btn"
          title="Accessibility"
          aria-label="Open accessibility options"
          onClick={() => setIsA11yOpen(true)}
        >
          <i className="fa-solid fa-universal-access" aria-hidden="true"></i>
        </button>
        <AnimatedThemeToggler
          className="topbar-icon-btn"
          title="Dark Mode"
          variant="circle"
        >
          {(isDark) => (
            <i
              className={isDark ? "fa-solid fa-sun" : "fa-solid fa-moon"}
              aria-hidden="true"
            ></i>
          )}
        </AnimatedThemeToggler>
        <div className="language-selector notranslate" ref={langMenuRef}>
          <button
            type="button"
            className="language-trigger"
            aria-haspopup="listbox"
            aria-expanded={langOpen}
            aria-label="Select language"
            onClick={() => setLangOpen((o) => !o)}
          >
            <span>
              {(LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0]).label}
            </span>
            <i
              className={`fa-solid fa-chevron-down language-chevron ${langOpen ? "open" : ""}`}
              aria-hidden="true"
            ></i>
          </button>
          {langOpen && (
            <ul
              role="listbox"
              aria-label="Language options"
              className="language-menu"
            >
              {LANGUAGES.map((item) => {
                const active = lang === item.code;
                return (
                  <li key={item.code} role="option" aria-selected={active}>
                    <button
                      type="button"
                      className={`language-option ${active ? "active" : ""}`}
                      onClick={() => handleLanguageChange(item.code)}
                    >
                      <span className="language-check" aria-hidden="true">
                        {active ? "✓" : ""}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
      <AccessibilityMenu
        isOpen={isA11yOpen}
        onClose={() => setIsA11yOpen(false)}
      />
    </div>
  );
}
