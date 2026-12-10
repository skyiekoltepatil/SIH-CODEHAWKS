import React from "react";

const DEFAULT_URLS = {
  b: import.meta.env.VITE_MOCK_SITE_B_URL || "http://localhost:5174",
  c: import.meta.env.VITE_MOCK_SITE_C_URL || "http://localhost:5175",
  d: import.meta.env.VITE_MOCK_SITE_D_URL || "http://localhost:5176",
  e: import.meta.env.VITE_MOCK_SITE_E_URL || "http://localhost:5177",
};

const SITE_META = {
  b: {
    title: "Mock Site B — Event-Driven Push Receiver",
    approach: "Approach 1 · Push Transfer (Site A → Site B)",
    accent: "#2563eb",
    soft: "#eff6ff",
  },
  c: {
    title: "Mock Site C — On-Demand API Lookup Portal",
    approach: "Approach 2 · API-Key Pull Lookup",
    accent: "#059669",
    soft: "#ecfdf5",
  },
  d: {
    title: "Mock Site D — Federated Single Sign-On Portal",
    approach: "Approach 3 · PRAAMAN Federated SSO",
    accent: "#7c3aed",
    soft: "#f5f3ff",
  },
  e: {
    title: "Mock Site E — Smart Document Intake & Clone Portal",
    approach: "Approach 4 · Document Auto-Fill → Main PRAAMAN Clone",
    accent: "#4f46e5",
    soft: "#eef2ff",
  },
};

export default function ExternalMockRedirect({ siteKey = "b" }) {
  const targetUrl = DEFAULT_URLS[siteKey] || DEFAULT_URLS.b;
  const meta = SITE_META[siteKey] || SITE_META.b;

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12 bg-slate-50">
      <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
        <span
          className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-3"
          style={{ background: meta.soft, color: meta.accent }}
        >
          {meta.approach}
        </span>
        <h1 className="text-xl font-bold text-slate-900 mb-2">{meta.title}</h1>
        <p className="text-sm text-slate-600 mb-6">
          Mock websites run as standalone external applications separate from
          the main PRAAMAN portal. Launch the independent consumer site below.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <a
            href={targetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition"
            style={{ background: meta.accent }}
          >
            Open {targetUrl}
          </a>
          <a
            href="/"
            className="inline-flex items-center px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200"
          >
            Back to PRAAMAN Portal
          </a>
        </div>
      </div>
    </div>
  );
}
