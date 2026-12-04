import React, { useEffect, useRef, useState } from 'react';
import './TopBar.css';
import AccessibilityMenu from './AccessibilityMenu';
import { AnimatedThemeToggler } from './AnimatedThemeToggler';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ' },
  { code: 'gu', label: 'ગુજરાતી' },
  { code: 'mr', label: 'मराठी' },
];

export default function TopBar() {
  const [lang, setLang] = useState(() => localStorage.getItem('site_language') || 'en');
  const [isA11yOpen, setIsA11yOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const langMenuRef = useRef(null);

  useEffect(() => {
    const handleOpenA11y = () => setIsA11yOpen(true);
    window.addEventListener('open-a11y-menu', handleOpenA11y);
    return () => window.removeEventListener('open-a11y-menu', handleOpenA11y);
  }, []);

  useEffect(() => {
    if (!langOpen) return;
    const onPointerDown = (e) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target)) {
        setLangOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLangOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [langOpen]);

  useEffect(() => {
    // Check if script is already added to prevent duplicates during HMR
    if (!document.getElementById('google-translate-script')) {
      const addScript = document.createElement('script');
      addScript.id = 'google-translate-script';
      addScript.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      addScript.async = true;
      document.body.appendChild(addScript);

      window.googleTranslateElementInit = () => {
        new window.google.translate.TranslateElement(
          { pageLanguage: 'en', includedLanguages: 'en,hi,ta,te,pa,gu,mr', autoDisplay: false },
          'google_translate_element'
        );

        // Restore language on reload after initialization by polling until the select element is ready
        let attempts = 0;
        const interval = setInterval(() => {
          attempts++;
          const select = document.querySelector('.goog-te-combo');
          if (select) {
            clearInterval(interval);
            const savedLang = localStorage.getItem('site_language');
            if (savedLang && savedLang !== 'en') {
              const optionExists = Array.from(select.options).some(opt => opt.value === savedLang);
              select.value = optionExists ? savedLang : (savedLang === 'en' ? 'en' : '');
              select.dispatchEvent(new Event('change', { bubbles: true }));
            }
          }
          if (attempts > 20) {
            clearInterval(interval);
          }
        }, 500);
      };
    }
  }, []);

  const handleLanguageChange = (selectedLang) => {
    setLang(selectedLang);
    setLangOpen(false);
    localStorage.setItem('site_language', selectedLang);
    
    // Dispatch custom event and storage event so all components and TTS know immediately
    window.dispatchEvent(new CustomEvent('siteLanguageChange', { detail: { lang: selectedLang } }));
    window.dispatchEvent(new Event('storage'));

    // Trigger the hidden Google Translate dropdown safely
    const select = document.querySelector('.goog-te-combo');
    if (select) {
      // Google Translate sometimes uses '' to revert to original language if 'en' is not present
      const optionExists = Array.from(select.options).some(opt => opt.value === selectedLang);
      select.value = optionExists ? selectedLang : (selectedLang === 'en' ? 'en' : '');
      select.dispatchEvent(new Event('change', { bubbles: true }));
      
      // Secondary fallback trigger just in case
      setTimeout(() => {
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }, 100);
    }
  };

  return (
    <div className="topbar">
      <div className="topbar-left">
        <div className="topbar-item">
          <img src="https://upload.wikimedia.org/wikipedia/commons/5/55/Emblem_of_India.svg" alt="Emblem" className="emblem-logo" />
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
        <AnimatedThemeToggler className="topbar-icon-btn" title="Dark Mode" variant="circle">
          {(isDark) => <i className={isDark ? "fa-solid fa-sun" : "fa-solid fa-moon"} aria-hidden="true"></i>}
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
            <span>{(LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0]).label}</span>
            <i className={`fa-solid fa-chevron-down language-chevron ${langOpen ? 'open' : ''}`} aria-hidden="true"></i>
          </button>
          {langOpen && (
            <ul role="listbox" aria-label="Language options" className="language-menu">
              {LANGUAGES.map((item) => {
                const active = lang === item.code;
                return (
                  <li key={item.code} role="option" aria-selected={active}>
                    <button
                      type="button"
                      className={`language-option ${active ? 'active' : ''}`}
                      onClick={() => handleLanguageChange(item.code)}
                    >
                      <span className="language-check" aria-hidden="true">
                        {active ? '✓' : ''}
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
      {/* Hidden element for Google Translate to mount its select box */}
      <div
        id="google_translate_element"
        style={{ width: 0, height: 0, overflow: 'hidden', position: 'absolute', top: 0, left: 0, opacity: 0, pointerEvents: 'none' }}
      ></div>
      <style>{`
        /* Aggressive Google Translate UI Hiding */
        .goog-te-banner-frame { display: none !important; }
        .skiptranslate > iframe.goog-te-banner-frame { display: none !important; }
        .VIpgJd-ZVi9od-ORHb-OEVmcd { display: none !important; }
        .VIpgJd-ZVi9od-aZ2wEe-wOHMyf { display: none !important; }
        .VIpgJd-ZVi9od-aZ2wEe-OiiCO { display: none !important; }
        body { top: 0 !important; position: static !important; margin-top: 0 !important; }
        #goog-gt-tt, .goog-te-balloon-frame { display: none !important; }
        .goog-text-highlight { background: none !important; box-shadow: none !important; }
      `}</style>
      
      <AccessibilityMenu isOpen={isA11yOpen} onClose={() => setIsA11yOpen(false)} />
    </div>
  );
}
