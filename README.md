# 1. PRAAMAN — Public Registry & Authenticated Access Middleware for Automated Navigation

[![Tech Stack](https://img.shields.io/badge/Stack-React%2019%20%7C%20Express%204%20%7C%20PostgreSQL%2016-1d4ed8)](#6-tech-stack)
[![SIH 2026](https://img.shields.io/badge/SIH%202026-PS%20ID%2026129-f97316)](#2-sih-problem-statement)
[![License: MIT](https://img.shields.io/badge/License-MIT-16a34a)](./LICENSE)
[![Status](https://img.shields.io/badge/Status-Active%20Prototype%20(v2.2.0)-0ea5e9)](#18-version-and-changelog)

**One single verified Citizen Master Profile — so citizens never fill the same government form twice, while DPDP-scoped middleware syncs their consented records across portals in real time.**

### Prototype Preview

![PRAAMAN Prototype](./src/assets/SIH-CODEWAKS.webp)

---

## Table of Contents

1. [Title and Tagline](#1-praaman--public-registry--authenticated-access-middleware-for-automated-navigation)
2. [SIH Problem Statement](#2-sih-problem-statement)
3. [Our Solution](#3-our-solution)
4. [Feature List](#4-feature-list)
5. [System Architecture](#5-system-architecture)
6. [Tech Stack](#6-tech-stack)
7. [Project Structure](#7-project-structure)
8. [How We Built It (Implementation Details)](#8-how-we-built-it-implementation-details)
9. [Complete API Reference](#9-complete-api-reference)
10. [Environment Variables and API Keys](#10-environment-variables-and-api-keys)
11. [Installation and Setup](#11-installation-and-setup)
12. [Deployment](#12-deployment)
13. [How to Use / Demo Walkthrough](#13-how-to-use--demo-walkthrough)
14. [Testing](#14-testing)
15. [Security, Privacy and Compliance](#15-security-privacy-and-compliance)
16. [Limitations and Known Issues](#16-limitations-and-known-issues)
17. [Future Roadmap](#17-future-roadmap)
18. [Version and Changelog](#18-version-and-changelog)
19. [Team, Acknowledgements, License](#19-team-acknowledgements-license)

---

## 2. SIH Problem Statement

| Field | Details |
|---|---|
| **Event** | Smart India Hackathon (SIH) 2026 (`src/pages/About.jsx`) |
| **Problem Statement ID** | **26129** (`backend/package.json`, `backend/src/server.js`) |
| **Problem Title** | System integration and interoperability among government digital platforms, resulting in fragmented service delivery |
| **Organization** | `TODO: confirm` — paste official organization from SIH portal |
| **Department** | `TODO: confirm` — paste official department from SIH portal |
| **Category** | `TODO: confirm` — paste Software / Hardware category from SIH portal |
| **Theme** | `TODO: confirm` — paste official SIH theme from SIH portal |
| **Team & Institution** | **Team CodeHawks**, Alard College of Engineering (`src/pages/About.jsx`, team roster: `TODO: confirm` members and roles) |

### Official Problem Description

- **Problem Description:** Government departments operate multiple portals, mobile applications, registries, workflow systems and databases that have often been developed independently. Differences in data formats, identifiers, authentication methods, APIs, process definitions and ownership structures can prevent seamless information exchange. Citizens and businesses may be required to submit the same information repeatedly, track applications across different portals, or visit multiple offices. Officials may lack a consolidated view of beneficiaries, applications, approvals, grievances and service outcomes. The challenge is to enable secure, standards-based interoperability without requiring complete replacement of existing systems.
- **Expected Solution / Outcome:** An interoperability framework, middleware layer or federated service delivery architecture that supports API based exchange, common data standards, master-data management, consent-based data sharing, single sign on or federated identity, event-driven notifications, unified application tracking and configurable workflow orchestration. The solution should provide reusable connectors for legacy and modern systems, audit logs, role-based access, data-quality checks, exception handling and monitoring dashboards. Expected outcomes include fewer duplicate submissions, reduced processing time, consistent records, improved citizen experience, better cross-department coordination, and measurable improvement in service-level compliance.

### The Real-World Problem in Plain Words

Today, government portals (scholarships, health insurance, revenue/income certificates, agriculture subsidies, utility boards) act like **disconnected islands**:

1. **Repeated Form Filling:** A student or farmer applying for three welfare schemes must re-enter their name, Aadhaar, address, family income, and bank IFSC on three separate websites and upload the same documents over and over.
2. **No Standard Data Contract:** One portal stores `fullName` + `pincode`, while a legacy municipality system expects flat CSV columns like `full_name` + `highest_qualification`. Because schemas don't match, records fail silently or require manual data entry by clerks.
3. **Blind Data Exposure Risk:** Sharing raw documents without scope control exposes sensitive Aadhaar, PAN, and bank numbers across systems, making it hard to enforce the **Digital Personal Data Protection (DPDP) Act** (purpose limitation and explicit consent).
4. **Confused Citizens:** Citizens rarely know which of dozens of schemes they qualify for, why an application stalled, or how to fix data mismatches without visiting physical centers.

---

## 3. Our Solution

**PRAAMAN** acts as a **Single-Source Citizen Vault + DPDP Consent Middleware + Agentic AI Copilot**:

- Instead of filling 10 different forms, citizens maintain **one AES-256-GCM encrypted 10-Step Citizen Master Profile** (plus a PostgreSQL BYTEA Document Vault).
- Any linked department portal (demonstrated via Mock Sites B, C, D, and E) connects through PRAAMAN's **canonical `praaman.citizen.v1` schema**, **CSV/KV legacy adapters**, and **DPDP consent-enforced REST/SSE endpoints** — never accessing fields the citizen did not consent to share.
- An integrated **`askPRAAMAN` AI reasoning agent** reads uploaded documents (PDF, DOCX, images via Tesseract OCR, JSON, CSV), respects typed chat corrections, fills forms, applies for schemes, and transfers data in real time without leaking raw PII to external models.

### Mapping SIH Problem Requirements to Code

| Requirement | PRAAMAN Feature | Verified Code Location |
|---|---|---|
| Eliminate duplicate citizen data entry | Single 10-Step Citizen Master Profile + 1-click scheme pre-fill | `src/pages/Dashboard/CitizenProfile.jsx`, `src/pages/Dashboard/SchemeApplication.jsx`, `backend/src/routes/citizenVault.js` |
| Standardize disparate schemas | Canonical `praaman.citizen.v1` + `praaman.exchange.v1` normalizer & data quality check | `backend/src/interoperability.js` (`normalizeToCanonicalCitizen`, `runDataQualityChecks`) |
| Bridge legacy portals | Bidirectional CSV & `KEY=VALUE` legacy adapter | `backend/src/interoperability.js` (`toLegacyCsvRow`, `fromLegacyCsvOrKv`), `backend/src/routes/middlewareAndConnectors.js` |
| Push + Pull inter-department exchange | Event-driven Push + SSE broadcast (`Site B`) & API-key Pull (`Site C`) | `backend/src/routes/middlewareAndConnectors.js`, `src/pages/Dashboard/DataTransfer.jsx` |
| Explicit DPDP consent & minimization | Scope projection (`extractScopedPayload`), Aadhaar/bank masking, consent grant/revoke | `backend/src/interoperability.js`, `backend/src/routes/citizenVault.js` |
| Federated SSO & Smart Form Clone | OIDC/Firebase JWT SSO (`Site D`) + Doc intake sync/clone draft modal (`Site E`) | `src/pages/Demo/ExternalMockRedirect.jsx`, `backend/src/routes/middlewareAndConnectors.js`, `CitizenProfile.jsx` |
| Tamper-evident governance & failures | Hash-chained audit log, transfer exception retry queue, SLA workflows, grievances | `backend/src/interoperability.js` (`appendAuditLog`), `backend/src/routes/applicationsAndWorkflows.js` |
| Assisted Citizen Help | Zero-key AI reasoning chain + offline fallback + PII Shield + OCR autofill | `backend/src/routes/aiAssistant.js`, `backend/src/aiToolExecutor.js`, `backend/src/documentExtractor.js` |

### User Roles & Permissions

1. **Citizen (`role: "citizen"`):** Owns their encrypted 10-step profile & Document Vault (`/dashboard/*`), grants/revokes DPDP department consents, applies for schemes with 1-click autofill, downloads QR Virtual ID Card, raises grievances, exports or erases data (DPDP rights), and uses `askPRAAMAN`.
2. **Department Officer (`role: "officer"`):** Reviews submitted applications across stages (`/officer/applications`, `/officer/verification`), resolves grievances (`/officer/grievances`), inspects citizens, triggers middleware views, and monitors transfer exceptions.
3. **Root Administrator (`role: "admin"`):** Full control plane (`/admin/*`): promotes/suspends officers & admins, configures department workflows/SLAs, issues/revokes scoped `prm_gw_` gateway API keys, edits connector policies, and verifies PostgreSQL health.

---

## 4. Feature List

| Feature | Status | Description & Notes |
|---|---|---|
| **10-Step Citizen Master Profile** | **Done** | Personal, Identity (Aadhaar Verhoeff checksum), Address, Family, Education, Employment, Bank (IFSC validation), Documents, Emergency Contact, Review & Consent (`CitizenProfile.jsx`). |
| **PostgreSQL + Client AES-256-GCM Citizen Vault** | **Done** | Client encrypts sensitive fields (`enc.v1:...`) via PBKDF2 + WebCrypto AES-GCM before storage; backend stores normalized JSONB sections + BYTEA files + signed URLs (`citizenVault.js`, `secureVault.js`). |
| **Document Upload & Binary Vault** | **Done** | Upload/preview/download/delete PDFs, images, and profile avatars stored as PostgreSQL `BYTEA` with SHA-256 checksums and 2-hour HMAC-signed download URLs. |
| **Scheme Discovery, Eligibility & Apply** | **Done** | Catalog of 10 welfare schemes (`SCH-001`..`SCH-010`) with multi-factor readiness scoring, eligibility gaps, 6-step application flow, and instant profile autofill. |
| **Live SLA Workflow & Tracking** | **Done** | Multi-stage workflows (`Submitted` -> `Document Verification` -> `Field Review` -> `Final Approval`) configurable per department, with live SSE updates and SLA hours. |
| **DPDP Consent & Right to Export / Erasure** | **Done** | Citizens grant/revoke department-scoped access (`/api/citizen/consents`), export full JSON (`GET /api/citizen/export`), or erase PostgreSQL records (`DELETE /api/citizen/me`). |
| **Middleware Data Transfer (`Site A` <-> Consumers)** | **Done** | Scoped push/pull transfers signed with SHA-256, department API keys (`prm_gw_*`), exception retry queue, hash-chained audit logs, and CSV/KV legacy connector endpoints. |
| **Officer & Admin Portals** | **Done** | Separate role-protected workspaces (`/officer/*`, `/admin/*`) with India State Map, bar/area/radar/sparkline analytics, user onboarding approval, API key manager, and audit viewer. |
| **External Mock Portals (Sites B, C, D, E)** | **Partial** | Backend API endpoints (`/api/middleware/inbox`, `/api/middleware/citizens`, `/api/citizen/me`, `/api/middleware/site-e/*`) and launcher page (`ExternalMockRedirect.jsx` at `/mock-b`..`/mock-e`) are implemented. Standalone consumer apps themselves run externally on `VITE_MOCK_SITE_[B-E]_URL` (`localhost:5174`–`5177` by default) and are **not** bundled inside this repository. |
| **`askPRAAMAN` AI Assistant (Provider Chain + WebGPU)** | **Done** | Chains `Local Ollama -> Groq Free -> Gemini Free -> Offline Rule Engine Fallback`, plus optional in-browser `@mlc-ai/web-llm` WebGPU engine and live SSE streaming. |
| **AI Tool-Calling & Document/OCR Extraction** | **Done** | Server-validated `update_profile`, `fill_form`, `apply_scheme`, `transfer_data`, `ask_clarification` tools; extracts JSON/CSV/TXT in browser and PDF/DOCX/image (Tesseract OCR) on server; typed overrides beat documents. |
| **AI Self-Learning Memory & Feedback** | **Partial** | Stores `preferred_approach`, `simplification_level`, `learned_facts`, `topics_asked`, `feedback_signals` in `ai_learning_memory` (`👍`/`👎` buttons + adaptive approach rotation). Dedicated UI panel to inspect/delete memory (`DELETE /ai/memory`) and AI Undo button are **Planned**. |
| **Privacy Shield (Zero-Leakage Gate)** | **Done** | `redactClientProfileForAi`, `sanitizeCitizenContextForAi`, and `redactRawPiiString` mask Aadhaar, PAN, bank account numbers, and ciphertext blobs across prompts, tool traces, logs, and learning memory. |
| **PWA Offline Support & Multilingual TTS** | **Done** | `vite-plugin-pwa` (Workbox service worker, 8 MB precache limit), offline banner, and English/Hindi/Marathi voice & page translation (`tts.js`, `pageTranslator.js`). |
| **True Multi-Department Gateway Rate Limiting** | **Planned** | `rate_limit_per_min` is stored in `department_api_keys` and `department_connectors` policies (`120` default), but Express does not yet enforce per-key runtime throttling. |

---

## 5. System Architecture

### High-Level Platform Architecture

```mermaid
flowchart TB
  subgraph Client["Browser Client (React 19 + Vite + PWA)"]
    UI["Citizen / Officer / Admin UI"]
    Vault["WebCrypto AES-256-GCM (secureVault.js)"]
    AIUI["askPRAAMAN Drawer & Page + CitizenProfileModal"]
    WebGPU["Optional WebGPU LLM (@mlc-ai/web-llm)"]
    DocClient["Client Parser (.json / .txt / .csv)"]
    UI --> Vault
    AIUI --> DocClient
    AIUI --> WebGPU
  end

  Auth["Firebase Authentication (JWT RS256)"]
  Client -- "Sign In / ID Token" --> Auth

  subgraph Backend["PRAAMAN Backend (Node.js + Express on Docker / Railway)"]
    JWKS["firebaseAuth.js (JWKS + API Key Auth)"]
    Routes["REST + SSE Routers (/api/*)"]
    OCR["documentExtractor.js (PDF / DOCX / Tesseract OCR)"]
    Shield["Privacy Shield (PII Masking & Sanitization)"]
    Tools["aiToolExecutor.js (Verhoeff / PAN / IFSC / DPDP Validators)"]
    Interop["interoperability.js (praaman.citizen.v1, CSV/KV, Hash Audit)"]
    LLMChain["llmProviders.js (Ollama -> Groq -> Gemini -> Offline Engine)"]

    Routes --> JWKS
    Routes --> OCR
    Routes --> Shield
    Shield --> LLMChain
    LLMChain --> Tools
    Tools --> Interop
  end

  PG[("PostgreSQL 16 (20 Tables + BYTEA Vault)")]
  Backend <--> PG

  subgraph MockSites["External Consumer Portals (Configured via VITE_MOCK_SITE_*_URL)"]
    SiteB["Mock Site B: Event Push Inbox (/api/middleware/inbox & /events/stream)"]
    SiteC["Mock Site C: API-Key Pull Lookup (/api/middleware/citizens)"]
    SiteD["Mock Site D: Federated SSO Consumer (/api/citizen/me)"]
    SiteE["Mock Site E: Smart Doc Intake & Cloud Clone (/api/middleware/site-e/*)"]
  end

  Client -- "HTTPS + Bearer JWT + X-Praaman-Api-Key" --> Backend
  Backend <-- "REST JSON / SSE / CSV" --> MockSites
```

### Data Flow Diagrams

#### (a) Citizen Applies for a Welfare Scheme

```mermaid
sequenceDiagram
  actor C as Citizen
  participant App as SchemeApplication UI / AI
  participant API as Express (/api/applications)
  participant DB as PostgreSQL

  C->>App: Select scheme (e.g. SCH-003) & click Autofill (or ask AI)
  App->>API: GET /api/citizen/me (Bearer JWT)
  API->>DB: Query citizen_profiles + documents + workflows
  DB-->>API: Normalized bundle
  API-->>App: Hydrated profile (zero re-entry)
  C->>App: Submit application
  App->>API: POST /api/applications
  API->>DB: Insert applications + citizen_schemes + citizen_events + audit_logs
  API-->>App: 201 Created + SSE "application-updated"
  App-->>C: Dispatch "praaman:applications-updated" (UI updates live)
```

#### (b) Middleware Transfers Data from Site A to Site B

```mermaid
sequenceDiagram
  actor C as Citizen (Site A)
  participant MW as Middleware (/api/middleware/transfer)
  participant Interop as interoperability.js
  participant DB as PostgreSQL
  participant SiteB as Mock Site B Consumer

  C->>MW: Push to Scholarship Dept (scopes: basic, education, bank)
  MW->>DB: Validate X-Praaman-Api-Key + department_connectors
  MW->>Interop: runDataQualityChecks() & extractScopedPayload(allowedScopes)
  Note over Interop: Masks Aadhaar/account digits, blocks non-consented scopes
  Interop->>DB: SHA-256 signature + save department_transfers & hash audit_logs
  MW-->>SiteB: Broadcast SSE "transfer" event + persist in /api/middleware/inbox
  MW-->>C: Return transferId, allowedFields, blockedFields, signature
```

#### (c) AI Reads an Uploaded Document & Updates Profile

```mermaid
sequenceDiagram
  actor C as Citizen
  participant AIUI as askPRAAMAN
  participant Doc as /api/ai/parse-document
  participant Chat as /api/ai/chat (SSE)
  participant LLM as Ollama / Groq / Gemini / Offline
  participant Exec as aiToolExecutor.js
  participant DB as PostgreSQL

  C->>AIUI: Attach PDF/DOCX/Image + type "my name :- graul, fill form"
  AIUI->>Doc: Upload file + inlineText
  Doc-->>AIUI: rawText (Tesseract OCR / ZIP XML / PDF stream) + pre-hint
  AIUI->>Chat: POST /api/ai/chat (redacted clientProfile + documentsText)
  Chat->>Chat: redactRawPiiString + sanitizeCitizenContextForAi
  Chat->>LLM: Phase A JSON Planner (temp 0.1)
  LLM-->>Chat: tool_calls: [update_profile(fields)]
  Chat->>Exec: Apply typed overrides ("graul" beats doc) & validate formats
  Exec->>DB: Upsert users + citizen_profiles + audit_logs
  Chat-->>AIUI: SSE "tool_result" + streamed Phase B tokens
  AIUI->>AIUI: Save encrypted enc.v1 cache & fire "praaman:profile-updated"
```

---

## 6. Tech Stack

Versions below are verified directly from [`package.json`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/package.json), [`backend/package.json`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/backend/package.json), [`backend/Dockerfile`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/backend/Dockerfile), and [`docker-compose.yml`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/docker-compose.yml).

### Frontend

| Technology | Version | Purpose & Why Chosen |
|---|---|---|
| React | `^19.2.8` | Component-based SPA for Citizen, Officer, and Admin workspaces |
| Vite | `^8.2.2` | Sub-second bundling (`vite.config.js`), code splitting, and ES module dev server |
| React Router DOM | `^7.18.2` | Role-gated routing across public, `/dashboard`, `/officer`, `/admin`, and `/mock-*` |
| Tailwind CSS + `@tailwindcss/vite` | `^4.3.3` | Zero-runtime utility CSS and dark/light responsive design tokens |
| `firebase` | `^12.18.0` | Firebase Authentication (Google OAuth, email/password, phone/session persistence) |
| `@mlc-ai/web-llm` | `^0.2.89` | Optional browser-side WebGPU LLM (`Qwen2.5-1.5B` / `Llama-3.2-3B`) with zero API keys |
| `@visx/responsive` & `d3-shape` | `^4.0.0` / `^3.2.0` | Custom composable Area, Bar, Radar, and Sparkline charts |
| `@svg-maps/india` | `^2.0.0` | Interactive India state heatmaps for Officer/Admin analytics |
| `lucide-react` | `^1.34.0` | Crisp tree-shaken UI icon set |
| `@emailjs/browser` | `^4.4.1` | Zero-backend email OTP sending for Aadhaar/PAN KYC verification flows |
| `page-mascot` | `^0.1.0` | Cursor-tracking askPRAAMAN mascot medallion on desktop/mobile launcher |
| `vite-plugin-pwa` | `^1.3.0` | Workbox service worker caching for offline resilience |
| `oxlint` & `prettier` | `^1.79.0` / `^3.9.6` | Fast Rust-based linter (0 warnings) and consistent formatting |

### Backend, AI, Database & Infra

| Technology | Version | Purpose & Why Chosen |
|---|---|---|
| Node.js | `22-alpine` (`Dockerfile`) | Native `crypto`, `zlib`, `node --test`, fast non-blocking SSE streams |
| Express | `^4.21.2` | Modular REST API + Server-Sent Events (SSE) routers |
| PostgreSQL | `16-alpine` (`docker-compose.yml`) | Relational MDM schema (`JSONB` + `BYTEA` binary vault + indexed queries) |
| `pg` | `^8.13.1` | Connection pooling with parameterized queries (SQL injection safe) |
| `jose` | `^5.9.6` | RS256 JWT verification against Google Firebase X.509 JWKS certs |
| `multer` | `^1.4.5-lts.1` | In-memory multipart uploads (up to 15 MB) for vault files and AI OCR |
| `cors` | `^2.8.5` | Cross-origin support for local dev, `.vercel.app`, and `.web.app` |
| Tesseract OCR | Alpine `tesseract-ocr` | Zero-key offline text extraction from PNG/JPG/WEBP document uploads |
| Ollama (`ollama/ollama:latest`) | Docker `ai` profile | Sovereign local LLM execution (`qwen2.5:7b` default) keeping data on-premise |
| Groq / Gemini Free Fallback | `llama-3.3-70b-versatile` / `gemini-2.5-flash` | Zero-cost cloud LLM fallback when env vars are set |
| Offline Rule Engine Fallback | Built-in (`praaman-offline-rules`) | Deterministic DB-backed fallback (`buildLiveDbReasoning`) when no LLM is reachable |
| Deployment | Vercel + Railway + Docker + Render Blueprint | Static SPA on Vercel/Firebase Hosting; containerized Express + Postgres on Railway (`backend/railway.toml`) |

---

## 7. Project Structure

```text
SIH-CODEHAWKS/
├── backend/                          # Dockerized Express + PostgreSQL 16 API
│   ├── src/
│   │   ├── routes/
│   │   │   ├── aiAssistant.js        # /api/ai/* SSE agent, offline fallback, learning memory
│   │   │   ├── applicationsAndWorkflows.js # /api/applications, /workflows, /grievances
│   │   │   ├── authAndUsers.js       # /api/auth/me, officer onboarding, /admin directory & status
│   │   │   ├── citizenVault.js       # /api/citizen/* vault CRUD, BYTEA docs, consents, chats, DPDP export/delete
│   │   │   └── middlewareAndConnectors.js # /api/middleware/* push/pull, keys, legacy CSV, /events/stream, site-e
│   │   ├── aiToolExecutor.js         # 10 schemes catalog + Zod-free strict validators + tool executors
│   │   ├── config.js                 # Environment variable loader (Postgres, Firebase, LLM chain, CORS)
│   │   ├── db.js                     # Pool setup, 20 PostgreSQL CREATE TABLE statements, seeds
│   │   ├── documentExtractor.js      # Pure-Node ZIP/DOCX XML, PDF stream, Tesseract OCR, field extractor
│   │   ├── events.js                 # Citizen bundle aggregator + in-memory SSE client registry
│   │   ├── firebaseAuth.js           # Google cert RS256 verification, authoritative DB role, API key auth
│   │   ├── interoperability.js       # praaman.citizen.v1, Verhoeff Aadhaar, data quality, DPDP projection, audit hash
│   │   ├── llmProviders.js           # Ollama -> Groq -> Gemini JSON & streaming client + capability probe
│   │   └── server.js                 # Express initialization, CORS, healthcheck, schema boot, graceful shutdown
│   ├── test/
│   │   ├── ai.test.js                # 8 Node tests covering PII Shield, OCR/DOCX, provider chain & tools
│   │   └── interop.test.js           # 5 Node tests covering canonical model, Verhoeff, DPDP scope & CSV
│   ├── .dockerignore                 # Excludes node_modules, .env, .git, and test/ from production image
│   ├── Dockerfile                    # Node 22 Alpine + Tesseract OCR production image
│   ├── package.json                  # Backend dependencies & start/test scripts
│   └── railway.toml                  # Railway Dockerfile build + /health deploy config
├── public/                           # Copied verbatim to dist/
│   ├── _headers                      # Static security headers (Cloudflare/Netlify compatibility)
│   ├── favicon.svg                   # Browser favicon
│   ├── mascots/                      # WebP sprite sheets for interactive cursor-tracking mascot
│   └── theme-init.js                 # Pre-paint dark/light mode script preventing flash
├── src/
│   ├── assets/                       # Logos, Indian emblem, assistant artwork & hero banners
│   ├── components/
│   │   ├── ui/charts/                # Visx/D3 Bar, Area, Radar, Sparkline, Legend, IndiaStateMap
│   │   ├── AccessibilityMenu.jsx     # Font scale, contrast, TTS toggles & theme menu (+ CSS)
│   │   ├── AnimatedThemeToggler.jsx  # Animated view-transition dark/light toggle button
│   │   ├── AuditLogModal.jsx         # Citizen quick modal inspecting DPDP consent/profile logs (+ CSS)
│   │   ├── AuditToast.jsx            # Floating real-time audit/consent notification toast (+ CSS)
│   │   ├── CitizenProfileModal.jsx   # Shared inline modal displaying CitizenProfile from AI chat
│   │   ├── CustomSelect.jsx          # Accessible custom dropdown component
│   │   ├── ErrorBoundary.jsx         # Global React crash fallback UI
│   │   ├── FloatingAIAssistant.jsx   # Bottom-right expandable/fullscreen askPRAAMAN chat widget
│   │   ├── Footer.jsx                # Public & dashboard footer (+ CSS)
│   │   ├── MainLayout.jsx            # Shared public/dashboard wrapper with Navbar, Footer & AI widget
│   │   ├── Navbar.jsx                # Top navigation bar with role switcher & avatar
│   │   ├── PageHead.jsx              # Standard dashboard page breadcrumb & title header
│   │   ├── ProtectedRoute.jsx        # Enforces Firebase login + authoritative role matching
│   │   ├── RecaptchaWidget.jsx       # Google reCAPTCHA v2 checkbox wrapper
│   │   ├── Shell.jsx                 # Authenticated Citizen dashboard sidebar shell
│   │   ├── TopBar.jsx                # Accessibility, language switcher & utility bar (+ CSS)
│   │   ├── icons.jsx                 # Inline SVG icon registry
│   │   └── ui.jsx                    # Shared StatusPill, IconTile, Btn, Card, FontProvider
│   ├── context/
│   │   ├── AuthContext.jsx           # Firebase session, authoritative PostgreSQL role sync & SSE events
│   │   ├── BCAuthContext.jsx         # Dashboard bridge exposing notify(), confirmAction() & backend
│   │   └── PortalOpsContext.jsx      # Officer/Admin shared operational state synced to Postgres & Firestore
│   ├── pages/
│   │   ├── Admin/                    # AdminShell.jsx (Root Custodian shell)
│   │   ├── Dashboard/                # BcDashboard, CitizenProfile (10-Step), Profile, Applications,
│   │   │                             # SchemeApplication, Schemes, Benefits, DataTransfer, VirtualIdCard,
│   │   │                             # AIAssistant, AuditLogs, Notifications, Faq (+ page CSS files)
│   │   ├── Demo/                     # ExternalMockRedirect.jsx (launcher for external Sites B–E)
│   │   ├── Officer/                  # OfficerShell.jsx & OfficerGrievances.jsx
│   │   ├── PortalModules/            # MinistryPortalShell + 12 shared Admin/Officer operational views
│   │   ├── About.jsx, Home.jsx, Login.jsx, Schemes.jsx, SchemeDetails.jsx, Services.jsx,
│   │   │   PrivacyPolicy.jsx, TermsOfService.jsx
│   ├── services/
│   │   ├── aiActions.js              # Document pre-extraction & client-side syncToolResultToClient + events
│   │   ├── bharatBackend.js          # Unified citizen API client (Vault, apps, consents, chats) + Verhoeff/IFSC
│   │   ├── chatbot.js                # AI capability fetch, PII redactor, SSE chat streamer & legacy quick cmds
│   │   ├── dockerApi.js              # Backend URL resolver (local vs Railway fallback) & apiFetch wrapper
│   │   ├── firestoreDatabase.js      # Privileged PostgreSQL directory/admin helpers
│   │   ├── middlewareApi.js          # API keys, scoped transfer execution, workflows, exceptions & CSV I/O
│   │   ├── portalOpsStore.js         # FNV-1a audit hash helper, file download & default portal state
│   │   └── webLlmClient.js           # Client-side @mlc-ai/web-llm WebGPU runner
│   ├── utils/
│   │   ├── auditMeta.js              # Event icon/color metadata & timestamp formatter
│   │   ├── botSecurity.js            # Auth lockout, password strength, OTP throttle & honeypot helpers
│   │   ├── fileUpload.js             # Image compression, upload to BYTEA Vault & signed preview opener
│   │   ├── pageTranslator.js         # Google Translate / language DOM adapter (en/hi/mr)
│   │   ├── secureVault.js            # PBKDF2 + AES-GCM 256 per-UID encryptProfile/decryptProfile & attestation
│   │   ├── tts.js                    # Multilingual speech synthesis (MyMemory translation + Web Speech)
│   │   └── userAvatar.jsx            # Reusable UserAvatar component with initials fallback
│   ├── App.jsx                       # Route definitions (lazy-loaded workspaces + role guards)
│   ├── data.js                       # Public scheme catalog, tabs, benefits & middleware options
│   ├── firebase.js                   # Firebase Web SDK initialization
│   ├── index.css                     # Tailwind CSS v4 entry + theme tokens + portal styles
│   └── main.jsx                      # React root mount + PWA registration
├── .env.example                      # Safe template of all frontend & backend env vars
├── .gitignore                        # Excludes node_modules, dist, .env*, .vercel, .freebuff
├── docker-compose.yml                # Postgres 16 + API + optional `ai` Ollama service
├── firebase.json                     # Firebase Hosting headers (CSP/HSTS) + Firestore/Storage refs
├── firestore.rules                   # Firestore security rules (must use firestore-rules-author to edit)
├── index.html                        # App HTML shell, CSP-safe fonts & pre-paint theme script
├── LICENSE                           # MIT License (Copyright 2026 Skyie@)
├── package.json                      # Frontend scripts & dependencies
├── render.yaml                       # Render Blueprint (optional Docker API + Postgres deploy)
├── storage.rules                     # Firebase Storage rules
├── vercel.json                       # Vercel CSP, security headers & SPA rewrites
└── vite.config.js                    # Vite build + Tailwind + Workbox PWA plugin config
```

---

## 8. How We Built It (Implementation Details)

### Authentication and Authoritative Roles

1. **Frontend Login ([`src/pages/Login.jsx`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/src/pages/Login.jsx), [`src/context/AuthContext.jsx`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/src/context/AuthContext.jsx)):**
   - Supports Firebase Email/Password, Google Sign-In, plus Aadhaar Verhoeff + OTP/e-Sign flows protected by reCAPTCHA v2 (`RecaptchaWidget.jsx`) and client brute-force rate-limiting/lockout checks (`utils/botSecurity.js`).
2. **Backend Verification ([`backend/src/firebaseAuth.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/backend/src/firebaseAuth.js)):**
   - `verifyFirebaseIdToken` fetches Google's official X.509 certificates, caches by HTTP `Cache-Control`, and verifies `RS256` signatures via `jose` against `issuer: https://securetoken.google.com/<FIREBASE_PROJECT_ID>` and `audience`.
   - `resolveAuthoritativeRole` prevents client-side privilege escalation: it resolves role server-side in strict priority order: Firebase Custom Claims -> verified Root Admin email (`config.verifiedAdminEmails`) -> `admins` table -> `officers` table -> `users.role`, checking `account_status !== 'Suspended'`.
   - `capSelectedRole` (`AuthContext.jsx`) guarantees a citizen cannot switch portal view into Officer or Admin unless their PostgreSQL authoritative role permits it.

### Citizen Vault and PostgreSQL Schema

[`backend/src/db.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/backend/src/db.js) automatically creates **20 PostgreSQL tables** on server startup (`ensureSchema()`) and seeds 2 default root custodians, 6 department connectors, and 4 configurable SLA workflows.

| Table | Purpose | Key Columns |
|---|---|---|
| `users` | Auth identity & active account profile metadata | `uid` (PK), `email`, `name`, `role`, `account_status`, `photo_url`, `user_meta` (JSONB) |
| `admins` | Root Custodian directory & permissions | `id` (PK), `uid`, `email`, `badge_id`, `designation`, `permissions` |
| `officers` | Approved department officers & assignments | `id` (PK), `uid`, `officer_id`, `department`, `jurisdiction`, `assignments` |
| `officer_onboarding` | Pending officer access requests for admin approval | `id` (PK), `email`, `role_requested`, `status`, `history` |
| `citizen_profiles` | Canonical Citizen Vault MDM record | `uid` (PK), `full_name`, `personal_details`, `contact_details`, `identity_details`, `education_employment`, `bank_details`, `family_details`, `raw_profile`, `quality_score`, `quality_issues`, `aadhaar_mask`, `digilocker_linked`, `is_profile_locked` |
| `citizen_documents` | Binary Document Vault (`BYTEA`) | `id` (PK), `uid`, `label`, `file_name`, `mime_type`, `size_bytes`, `file_bytes`, `sha256`, `verified`, `status` |
| `citizen_schemes` | Enrolled welfare scheme mirror per citizen | `(uid, id)` (PK), `scheme_name`, `department`, `status`, `benefit`, `reference_id` |
| `applications` | Submitted scheme workflows + step tracking | `app_id` (PK), `citizen_uid`, `scheme_id`, `status`, `current_step`, `total_steps`, `steps`, `review_history`, `dpdp_scope`, `payload`, `sla_hours` |
| `workflow_definitions` | Admin-configurable multi-stage workflow templates | `department_id` (PK), `stages` (JSONB), `sla_hours`, `required_scopes`, `auto_prefill` |
| `citizen_consents` | DPDP consent grants & revocations | `id` (PK), `uid`, `dept`, `purpose`, `fields`, `duration_days`, `status`, `granted_at`, `revoked_at` |
| `department_connectors` | Connected government portal adapters | `id` (PK), `code`, `name`, `connector_type`, `protocol`, `endpoint`, `default_scopes`, `access_policies` |
| `department_api_keys` | Scoped `prm_gw_*` gateway keys (SHA-256 hashed) | `id` (PK), `department_id`, `key_prefix`, `key_hash` (UNIQUE), `scopes`, `allowed_directions`, `rate_limit_per_min`, `status`, `usage_count`, `saved_secret` |
| `department_transfers` | Interoperability transfer ledger (`Site A -> Site B/C`) | `transfer_id` (PK), `citizen_uid`, `target_department_id`, `consent_token`, `allowed_fields`, `blocked_fields`, `payload_preview`, `signature`, `direction`, `latency_ms` |
| `transfer_exceptions` | Failed transfers queued for retry/resolve | `id` (PK), `transfer_id`, `department_id`, `error_code`, `error_message`, `retry_count`, `status` |
| `grievances` | Citizen interoperability grievances & officer notes | `id` (PK), `citizen_uid`, `category`, `priority`, `subject`, `status`, `sla`, `officer_note` |
| `citizen_events` | Citizen timeline events (profile saves, OTPs, transfers) | `id` (PK), `uid`, `type`, `title`, `body`, `department_id`, `read` |
| `citizen_notifications` | In-app notifications pushed by backend workflows | `id` (PK), `uid`, `type`, `title`, `message`, `read` |
| `ai_chat_sessions` | Multi-session encrypted-safe AI chat logs | `(uid, session_id)` (PK), `title`, `messages` (JSONB), `is_active` |
| `ai_learning_memory` | Per-user non-PII AI adaptation & feedback memory | `uid` (PK), `preferred_approach`, `simplification_level`, `learned_facts`, `topics_asked`, `feedback_signals`, `recent_approaches`, `interaction_count` |
| `audit_logs` | Immutable hash-chained governance ledger | `id` (PK), `actor_uid`, `action`, `target`, `severity`, `prev_hash`, `hash`, `timestamp` |
| `portal_settings` | Admin key/value configuration store | `key` (PK), `value` (JSONB) |
| `site_e_submissions` | Temporary staged records synced from Mock Site E | `sync_code` (PK), `target_uid`, `target_email`, `profile_data`, `source_files`, `status` |

```mermaid
erDiagram
  USERS ||--|| CITIZEN_PROFILES : "uid"
  USERS ||--o{ CITIZEN_DOCUMENTS : "uid"
  USERS ||--o{ CITIZEN_CONSENTS : "uid"
  USERS ||--o{ CITIZEN_SCHEMES : "uid"
  USERS ||--o{ APPLICATIONS : "citizen_uid"
  USERS ||--o{ GRIEVANCES : "citizen_uid"
  USERS ||--o{ AI_CHAT_SESSIONS : "uid"
  USERS ||--o| AI_LEARNING_MEMORY : "uid"
  DEPARTMENT_CONNECTORS ||--o{ DEPARTMENT_API_KEYS : "department_id"
  DEPARTMENT_CONNECTORS ||--o{ DEPARTMENT_TRANSFERS : "target_department_id"
  DEPARTMENT_TRANSFERS ||--o{ TRANSFER_EXCEPTIONS : "transfer_id"
  WORKFLOW_DEFINITIONS ||--o{ APPLICATIONS : "department"
```

### Interoperability Middleware

1. **Canonical Contract (`backend/src/interoperability.js`):**
   - `normalizeToCanonicalCitizen` maps disparate nested or flat objects into `praaman.citizen.v1` (`basic`, `identity`, `address`, `education`, `employment`, `bank`, `family`, `land`).
   - `runDataQualityChecks` computes a `0–100` readiness score weighted across Name (15), Email (10), Mobile (10), DOB (10), Verhoeff Aadhaar (20), PAN (5), State+PIN (15), and Bank/IFSC (15).
2. **Transfer Pipeline (`executeTransferPipeline` in `backend/src/routes/middlewareAndConnectors.js`):**
   - Accepts either Citizen Firebase Bearer token OR Department `X-Praaman-Api-Key`.
   - Verifies direction (`push` / `pull`) and intersects `requestedScopes` with key & connector permissions. On mismatch or invalid key, writes a `transfer_exceptions` row (`ERR_API_KEY_INVALID` / `ERR_SCOPE_MISMATCH`) and throws HTTP `403` with `exceptionId`.
   - Calls `extractScopedPayload(baseProfile, effectiveScopes)` which builds `praaman.exchange.v1`, drops non-consented scopes into `blocked`, masks bank account digits (`••••1234`), and strips raw biometric data (`biometricRaw`).
   - Signs payload with SHA-256 (`signature`), records in `department_transfers` + `citizen_events` + hash-chained `audit_logs`, and broadcasts `"transfer"` via SSE to live subscribers (like Site B).
3. **Legacy System Adapters:** `GET /api/connectors/legacy-export` outputs RFC-4180 CSV; `POST /api/connectors/legacy-import` parses both CSV and `KEY=VALUE` text lines (`fromLegacyCsvOrKv`) into `praaman.citizen.v1`.

### Scheme Catalog and Eligibility Rules

Defined in [`backend/src/aiToolExecutor.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/backend/src/aiToolExecutor.js) (`SCHEMES_CATALOG`) and [`src/data.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/src/data.js):
10 welfare schemes (`SCH-001` PM-KISAN, `SCH-002` Ayushman Bharat PM-JAY, `SCH-003` Stand Up India, `SCH-004` PMAY, `SCH-005` Atal Pension Yojana, `SCH-006` Sukanya Samriddhi Yojana, `SCH-007` PM Shram Yogi Maandhan, `SCH-008` Kisan Credit Card, `SCH-009` Digital India Internship, `SCH-010` Soil Health Card). `evaluateCitizenSchemeMatch` (`aiAssistant.js`) scores citizen profile readiness (`0–100`) against age bounds (`minAge`, `maxAge`), `maxIncome`, `occupationKeywords`, Aadhaar e-KYC, PAN, land holding, family registry, and Bank DBT status, returning explicit `gaps` to guide the user.

### Document Intake Pipeline

1. **Client Pre-Read ([`src/services/aiActions.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/src/services/aiActions.js)):** `.json`, `.txt`, and `.csv` attachments are read directly in the browser via `file.text()` + regex pre-hint extraction (`parseTextFieldOverrides`), never uploading raw files unless needed.
2. **Server Binary Intake ([`backend/src/documentExtractor.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/backend/src/documentExtractor.js)):** `.pdf`, `.docx`, and images (`PNG/JPG/WEBP/BMP`) post via multipart `POST /api/ai/parse-document`:
   - **DOCX:** Pure Node.js ZIP End-of-Central-Directory parser inflates `word/document.xml` via `zlib.inflateRawSync` and strips XML tags cleanly.
   - **PDF:** Pure Node.js stream parser inflates `FlateDecode` streams and extracts `Tj`/`TJ` text operators cleanly.
   - **Images:** Invokes local binary `tesseract <tmpFile> stdout -l eng --psm 6` (installed in Docker/Railway), cleaning temp files in `finally`, with graceful fallback when `tesseract` is missing locally.
   - **Override Resolution:** `deepMergeProfilePatch(docPatch, inlineParsed.patch)` guarantees user chat text (`"my name :- graul"` or `"change my name to graul"`) **always overrides** document values.

### `askPRAAMAN` AI Assistant

- **Zero-Key Provider Chain ([`backend/src/llmProviders.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/backend/src/llmProviders.js)):** Tries providers in `AI_PROVIDER_ORDER` (`ollama,groq,gemini`): probes `OLLAMA_URL/api/tags` (`qwen2.5:7b` default), then `GROQ_API_KEY`, then `GEMINI_API_KEY`, falling back cleanly to `buildLiveDbReasoning` (labeled `"Offline mode, limited answers"`). On the client, users can optionally enable `@mlc-ai/web-llm` **WebGPU** in browser.
- **Two-Phase Tool Execution ([`backend/src/routes/aiAssistant.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/backend/src/routes/aiAssistant.js)):**
  - *Phase A (Planner, `temperature: 0.1`, JSON mode):* Receives sanitized user context, schemes catalog, `APP_KNOWLEDGE`, extracted document text, and regex pre-hints; outputs `thinking` and `tool_calls`.
  - *Server Validation ([`backend/src/aiToolExecutor.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/backend/src/aiToolExecutor.js)):* Validates tool whitelist (`update_profile`, `fill_form`, `apply_scheme`, `transfer_data`, `ask_clarification`), forces explicit typed overrides on top, validates Verhoeff 12-digit Aadhaar, `ABCDE1234F` PAN, 6-digit PIN, `^[A-Z]{4}0[A-Z0-9]{6}$` IFSC, Indian mobile `6–9` prefix, and DPDP scopes, then writes immediately to PostgreSQL.
  - *Phase B (Responder, `temperature: 0.7`, streamed tokens):* Streams tokens grounded strictly in actual executed `toolResults` (never inventing success on error).
- **Offline Rule Fallback & Self-Learning:** `pickAdaptiveApproach` rotates between 5 styles (`conversational`, `checklist`, `quick_card`, `guided_walkthrough`, `simple_eli5`), switches to `simple_eli5` if confusion is detected, detects `fetch_data` / `apply_scheme` / `update_profile` / `transfer_data` intents offline, and saves non-PII signals (`simplification_level`, `learned_facts`, `topics_asked`) in `ai_learning_memory`.

### Privacy and Security

- **Privacy Shield (`backend/src/routes/aiAssistant.js`, `src/services/chatbot.js`):**
  - `redactRawPiiString` strips `enc.v1:...` ciphertexts, masks 12-digit Aadhaar to `XXXX XXXX 1234`, replaces PAN with `[REDACTED-PAN]`, and redacts 9–18 digit bank numbers (`XXXXX1234`).
  - `redactClientProfileForAi` strips raw Aadhaar, PAN, DOB, mobile, email, address line1, and bank account numbers *before* `/api/ai/chat` network calls.
  - `sanitizeCitizenContextForAi` produces an analytics-only summary (`firstName`, computed `age`, 3-char `pincodePrefix`, masked Aadhaar/IFSC, numeric income, boolean flags).
- **Client-Side Field Encryption ([`src/utils/secureVault.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/src/utils/secureVault.js)):** Derives per-UID AES-256-GCM keys via `PBKDF2` (`100,000` SHA-256 iterations) in browser SubtleCrypto so raw Aadhaar, DOB, phone, PAN, and bank numbers stored in `userMeta` are encrypted as `enc.v1:<iv>:<ciphertext>`.
- **Audit Integrity:** Every log row in `audit_logs` stores `prev_hash` and `hash = sha256(prevHash|actorUid|action|target|timestamp)`.

### Real-Time Updates and Events

1. **AI -> UI Custom Events ([`src/services/aiActions.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/src/services/aiActions.js)):** When an AI tool succeeds, `syncToolResultToClient` saves client cache and dispatches browser `CustomEvent`s (`praaman:profile-updated`, `praaman:applications-updated`, `praaman:transfer-complete`). [`Profile.jsx`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/src/pages/Dashboard/Profile.jsx), [`BcDashboard.jsx`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/src/pages/Dashboard/BcDashboard.jsx), and [`FloatingAIAssistant.jsx`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/src/components/FloatingAIAssistant.jsx) listen directly and refresh without reloading.
2. **Backend SSE Streams (`events.js`):** `/api/events/stream` pushes `snapshot`, `transfer`, `citizen-event`, `profile-updated`, and `application-updated` events live to connected dashboards and Mock Site B.

---

## 9. Complete API Reference

All routes below are mounted under `/api` in [`backend/src/server.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/backend/src/server.js) except `/` and `/health`. Replace `http://localhost:5050` with your deployed Railway URL in production.

### Core Health

| Method | Path | Auth | Request Body / Query | Response |
|---|---|---|---|---|
| `GET` | `/` | None | — | Service metadata (`problemStatement: "SIH 26129"`, auth & DB type) |
| `GET` | `/health` | None | — | `{ ok, service, database, dbLatencyMs, firebaseProjectId, timestamp }` |

### Auth & User Administration (`backend/src/routes/authAndUsers.js`)

| Method | Path | Auth | Request Body | Response |
|---|---|---|---|---|
| `GET` | `/api/auth/me` | Firebase JWT | — | Upserts user row; returns `{ uid, email, name, role, userMeta, adminRecord, officerRecord }` |
| `PATCH` | `/api/auth/me` | Firebase JWT | `{ name?, displayName?, photoURL?, authMethod?, userMeta?, citizenProfile?, ... }` | `{ ok: true, uid, userMeta }` |
| `POST` | `/api/auth/officer-onboarding` | Firebase JWT | `{ officerId?, name, email, mobile?, department?, jurisdiction?, roleRequested? }` | `201 { ok: true, id, status: "Pending Verification" }` |
| `GET` | `/api/admin/directory` | Privileged JWT | — | `{ admins, officers, onboardingRequests, users, settings, counts }` |
| `POST` | `/api/admin/admins` | Admin JWT | `{ id?, uid?, name, email, badgeId?, designation?, department?, permissions? }` | `201 { ok: true, id }` |
| `POST` | `/api/admin/officers` | Admin JWT | `{ id?, officerId?, name, email, mobile?, department?, jurisdiction?, assignments? }` | `201 { ok: true, id }` |
| `POST` | `/api/admin/onboarding/:id/decision` | Admin JWT | `{ decision: "Approved"\|"Rejected", remarks?, roleRequested? }` | `{ ok: true, id, status }` |
| `PATCH` | `/api/admin/users/:uid/status` | Admin JWT | `{ status: "Active"\|"Suspended" }` | `{ ok: true, uid, status }` |
| `PUT` | `/api/admin/settings` | Admin JWT | Key/value JSON map | `{ ok: true }` |
| `POST` | `/api/admin/initialize` | Admin JWT | `{}` | `{ ok: true, counts, syncedAt }` |

### Citizen Vault, Documents, Consents & Chats (`backend/src/routes/citizenVault.js`)

| Method | Path | Auth | Request Body / Params | Response |
|---|---|---|---|---|
| `GET` | `/api/citizen/me` | Firebase JWT | — | Full CitizenBundle (`personalDetails`, `contactDetails`, `documents`, `consents`, `applications`, `transfers`, `events`, `notifications`) |
| `PUT` | `/api/citizen/me` | Firebase JWT | `{ personalDetails?, contactDetails?, identityDetails?, educationEmployment?, bankDetails?, familyDetails?, rawProfile?, citizenProfile?, digilockerLinked?, isProfileLocked? }` | `{ ok: true, quality, ...bundle }` + SSE `profile-updated` |
| `GET` | `/api/citizen/documents` | Firebase JWT | — | `{ documents: [{ id, name, docType, mimeType, size, url, sha256, verified, storage }] }` |
| `POST` | `/api/citizen/documents` | Firebase JWT | Multipart `file` OR `{ url, name, docType, docNumber?, sha256? }` | `201 { ok: true, document }` (stored in `BYTEA` with HMAC signed URL) |
| `DELETE` | `/api/citizen/documents/:docId` | Firebase JWT | — | `{ ok: true, deletedId }` |
| `GET` | `/api/documents/:docId/download` | Signed `?exp&sig` OR API key OR JWT | Query `exp`, `sig` | Binary file stream (`Content-Type` from DB) |
| `POST` | `/api/citizen/avatar` | Firebase JWT | Multipart image `file` OR `{ url, mimeType }` (max 5 MB) | `201 { ok: true, url: "/api/avatars/:uid" }` |
| `GET` | `/api/avatars/:uid` | None | — | Binary avatar image (`Cache-Control: public, max-age=3600`) |
| `GET` | `/api/citizen/consents` | Firebase JWT | — | `{ consents: [...] }` |
| `POST` | `/api/citizen/consents` | Firebase JWT | `{ dept, fields[], purpose?, durationDays? }` | `201 { ok: true, id, dept, fields, status: "Active" }` |
| `POST` | `/api/citizen/consents/:id/revoke` | Firebase JWT | `{ deptName? }` | `{ ok: true, id, status: "Revoked" }` |
| `GET` | `/api/citizen/events` | Firebase JWT | — | `{ events: [...] }` (last 60) |
| `POST` | `/api/citizen/events` | Firebase JWT | `{ type, title, body, tone?, department?, status? }` | `201 event` + SSE `citizen-event` |
| `PATCH` | `/api/citizen/events/:id/read` | Firebase JWT | `{ read?: boolean }` | `{ ok: true }` |
| `POST` | `/api/citizen/events/read-all` | Firebase JWT | `{}` | `{ ok: true }` |
| `GET` | `/api/citizen/notifications` | Firebase JWT | — | `{ notifications: [...] }` |
| `POST` | `/api/citizen/notifications` | Firebase JWT | `{ type, title, message }` | `201 { ok: true, id }` |
| `PATCH` | `/api/citizen/notifications/read-all` | Firebase JWT | `{}` | `{ ok: true }` |
| `GET` | `/api/citizen/chats` | Firebase JWT | — | `{ sessions, activeSessionId }` |
| `GET` | `/api/citizen/chats/:sessionId` | Firebase JWT | — | `{ id, title, messages, updatedAt }` or `null` |
| `PUT` | `/api/citizen/chats/:sessionId` | Firebase JWT | `{ title, messages }` | `{ ok: true }` |
| `DELETE` | `/api/citizen/chats/:sessionId` | Firebase JWT | — | `{ ok: true }` |
| `DELETE` | `/api/citizen/chats` | Firebase JWT | — | `{ ok: true }` |
| `PUT` | `/api/citizen/chats-active` | Firebase JWT | `{ sessionId }` | `{ ok: true }` |
| `GET` | `/api/citizen/export` | Firebase JWT | — | Full DPDP portability JSON export |
| `DELETE` | `/api/citizen/me` | Firebase JWT | — | `{ ok: true, deletedUid }` (DPDP Right to Erasure) |

### Applications, Workflows & Grievances (`backend/src/routes/applicationsAndWorkflows.js`)

| Method | Path | Auth | Request Body | Response |
|---|---|---|---|---|
| `GET` | `/api/applications` | Firebase JWT | Optional `?scope=self` | `{ applications: [...] }` (own for citizen, all 300 for officer/admin) |
| `POST` | `/api/applications` | Firebase JWT | `{ schemeId, schemeName, department, amount?, citizenName?, aadhaarMask?, district?, dpdpScope?, steps? }` | `201 { ok: true, application }` + mirrors `citizen_schemes` |
| `PATCH` | `/api/applications/:appId/status` | Privileged JWT | `{ status, remarks? }` | `{ ok: true, application }` + notifications + audit log |
| `DELETE` | `/api/applications/:appId` | Firebase JWT | — | `{ ok: true, deletedId }` |
| `GET` | `/api/workflows` | Firebase JWT | — | `{ workflows: [...] }` |
| `PUT` | `/api/workflows/:departmentId` | Admin JWT | `{ departmentName, stages[], slaHours, requiredScopes[], autoPrefill }` | `{ ok: true, departmentId }` |
| `GET` | `/api/grievances` | Firebase JWT | — | `{ grievances: [...] }` |
| `POST` | `/api/grievances` | Firebase JWT | `{ category?, priority?, subject, description?, sla? }` | `201 { ok: true, id }` |
| `PATCH` | `/api/grievances/:id` | Privileged JWT | `{ status, officerNote }` | `{ ok: true, id, status }` |

### Middleware, Legacy Connectors, Mock Sites & Monitoring (`backend/src/routes/middlewareAndConnectors.js`)

| Method | Path | Auth | Request Body / Params | Response |
|---|---|---|---|---|
| `GET` | `/api/middleware/departments` | None | — | `{ departments: [...] }` |
| `PUT` | `/api/middleware/departments/:id` | Admin JWT | `{ code, name, ministry, endpoint, defaultScopes, accessPolicies, status }` | `{ ok: true, id }` |
| `GET` | `/api/middleware/keys` | None | — | `{ keys: [...] }` (returns `keyPrefix` + `keyHash`, not raw secret) |
| `POST` | `/api/middleware/keys` | Admin JWT | `{ name, departmentId, departmentName, scopes[], allowedDirections[], rateLimitPerMin?, ttlDays? }` | `201 { ok: true, keyRecord, rawSecret }` |
| `PATCH` | `/api/middleware/keys/:id/status` | Admin JWT | `{ status: "Active"\|"Revoked" }` | `{ ok: true, id, status }` |
| `DELETE` | `/api/middleware/keys/:id` | Admin JWT | — | `{ ok: true, deletedId }` |
| `POST` | `/api/middleware/keys/verify` | None | Header `X-Praaman-Api-Key` or `{ apiKey, departmentId?, requiredDirection? }` | `{ valid, reason?, keyRecord? }` |
| `GET` | `/api/middleware/saved-keys` | None | Optional `?departmentId=` | `{ keys: [...] }` (persisted mock portal key sync) |
| `PUT` | `/api/middleware/saved-keys` | None | `{ departmentId, departmentName?, apiKey?, scopes?, allowedDirections? }` | `{ ok: true, rawSecret, keyRecord }` |
| `GET` | `/api/middleware/citizens` | Dept Key OR JWT | Optional `?q=` search (UID/email/name) | `{ source: "docker-postgresql", citizens: [...] }` |
| `GET` | `/api/middleware/citizens/:uid` | Dept Key OR Owner/Priv JWT | — | `{ source: "docker-postgresql", citizen }` |
| `POST` | `/api/middleware/transfer` | Dept Key OR JWT | `{ citizenUid, departmentId, requestedScopes[], direction?: "push"\|"pull" }` | `201 { ok: true, transfer }` + SSE `transfer` |
| `POST` | `/api/middleware/pull` | Dept Key OR JWT | `{ citizenUid, departmentId, requestedScopes[] }` | `{ ok: true, transfer }` |
| `GET` | `/api/middleware/transfers` | Dept Key OR JWT | — | `{ transfers: [...] }` |
| `GET` | `/api/middleware/inbox` | None | — | Array of last 50 push transfers (`Site B` inbox) |
| `GET` | `/api/events/stream` | None | Optional `?uid=` | SSE stream (`snapshot`, `transfer`, `citizen-event`, `profile-updated`, `application-updated`) |
| `GET` | `/api/connectors/legacy-export` | Dept Key OR JWT | Optional `?uid=` | `text/csv` legacy citizen row |
| `POST` | `/api/connectors/legacy-import` | Firebase JWT | `{ rawText }` (CSV or `KEY=VALUE`) | `{ ok: true, canonical, quality }` |
| `POST` | `/api/data-quality/validate` | Firebase JWT | Profile JSON | `{ canonical, quality }` |
| `GET` | `/api/exceptions` | Privileged JWT | — | `{ exceptions: [...] }` |
| `POST` | `/api/exceptions/:id/retry` | Privileged JWT | — | `{ ok: true, id, status: "Retried" }` |
| `PATCH` | `/api/exceptions/:id/resolve` | Privileged JWT | — | `{ ok: true, id, status: "Resolved" }` |
| `GET` | `/api/audit-logs` | Privileged JWT | — | `{ auditLogs: [...] }` |
| `POST` | `/api/audit-logs` | Firebase JWT | `{ action, target, whatChanged?, changes?, severity? }` | `201 { ok: true, entry }` |
| `GET` | `/api/monitoring/metrics` | Privileged JWT | — | `{ ok: true, dbHealth, metrics, byDepartment, timestamp }` |
| `POST` | `/api/middleware/site-e/sync` | Optional Bearer JWT | `{ syncCode?, profileData, sourceFiles? }` | `201 { ok: true, syncCode, fullName, status: "Staged" }` |
| `GET` | `/api/middleware/site-e/submissions` | None | Optional `?syncCode=` or `?email=` | `{ submissions: [...] }` |
| `POST` | `/api/middleware/site-e/clone` | Firebase JWT | `{ syncCode? }` | `{ ok: true, syncCode, fullName, sourceFiles, profileData }` |

### `askPRAAMAN` AI Endpoints (`backend/src/routes/aiAssistant.js`)

| Method | Path | Auth | Request Body | Response |
|---|---|---|---|---|
| `GET` | `/api/ai/capabilities` | None | — | `{ zeroKey, noPaidKey, piiShield, activeProvider, activeModel, engineDisplay, providerOrder, tools, appVersion }` |
| `POST` | `/api/ai/parse-document` | None | Multipart `file` or `{ base64Data, fileName?, mimeType?, inlineText? }` | `{ ok: true, sourceKind, rawText, docPreHint, inlineOverrides, patch, updatedKeys }` |
| `POST` | `/api/ai/execute-tool` | Firebase JWT | `{ toolCalls: [{ name, arguments }], message? }` | `{ ok: true, toolResults }` |
| `POST` | `/api/ai/extract-text-fields` | None | `{ text }` | `{ ok: true, patch, updatedKeys }` |
| `GET` | `/api/ai/memory` | Firebase JWT | — | `{ memory: { preferredApproach, simplificationLevel, learnedFacts, topicsAsked, interactionCount } }` |
| `POST` | `/api/ai/feedback` | Firebase JWT | `{ mode, topic, note? }` | `{ ok: true, memory }` |
| `POST` | `/api/ai/chat` | Optional JWT | `{ message, history[], documentsText[], clientProfile?, clientApplications[], attachments[], lang?, noDelay? }` | `text/event-stream` emitting `thinking`, `tool_start`, `tool_result`, `token`, `done`, `error` |

#### Example `curl` Commands

```bash
# Check health
curl -s http://localhost:5050/health

# Check active AI engine (Ollama / Groq / Gemini / Offline fallback)
curl -s http://localhost:5050/api/ai/capabilities

# List linked department connectors
curl -s http://localhost:5050/api/middleware/departments

# Stream AI chat response (guest mode or pass -H "Authorization: Bearer <FIREBASE_ID_TOKEN>")
curl -N -X POST http://localhost:5050/api/ai/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"Which schemes apply to a farmer in Maharashtra?","noDelay":true}'
```

---

## 10. Environment Variables and API Keys

### Frontend Variables (`.env`)

| Variable | Required? | Purpose | Example Value | Where to Get It |
|---|---|---|---|---|
| `VITE_FIREBASE_API_KEY` | **Required** | Firebase Web SDK API key | `your_firebase_web_api_key` | Firebase Console -> Project Settings -> General -> Your apps |
| `VITE_FIREBASE_AUTH_DOMAIN` | **Required** | Firebase OAuth popup domain | `your-project.firebaseapp.com` | Same as above |
| `VITE_FIREBASE_PROJECT_ID` | **Required** | Firebase Project ID (must match backend!) | `your-project-id` | Same as above |
| `VITE_FIREBASE_STORAGE_BUCKET` | **Required** | Firebase Storage bucket | `your-project.firebasestorage.app` | Same as above |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | **Required** | Firebase sender ID | `000000000000` | Same as above |
| `VITE_FIREBASE_APP_ID` | **Required** | Firebase Web App ID | `1:000000000000:web:xxxxxxxx` | Same as above |
| `VITE_FIREBASE_MEASUREMENT_ID` | Optional | Google Analytics measurement ID | `G-XXXXXXXXXX` | Same as above |
| `VITE_API_BASE_URL` | Required locally (auto-falls back in prod) | Express backend URL (`http://localhost:5050` locally, or Railway HTTPS URL on Vercel) | `https://praaman-api-production.up.railway.app` | Local Docker port or Railway Service Domain |
| `VITE_RECAPTCHA_V2_SITE_KEY` | Optional | Google reCAPTCHA v2 checkbox widget on Login | `your_recaptcha_v2_site_key` | [Google reCAPTCHA Admin](https://www.google.com/recaptcha/admin/create) (choose reCAPTCHA v2 Checkbox) |
| `VITE_EMAILJS_SERVICE_ID` | Optional | EmailJS Service ID for demo KYC OTP delivery | `your_emailjs_service_id` | [EmailJS Dashboard](https://dashboard.emailjs.com/admin) -> Email Services |
| `VITE_EMAILJS_TEMPLATE_ID` | Optional | EmailJS Template ID | `your_emailjs_template_id` | EmailJS Dashboard -> Email Templates |
| `VITE_EMAILJS_PUBLIC_KEY` | Optional | EmailJS Public Key | `your_emailjs_public_key` | EmailJS Dashboard -> Account -> Public Key |
| `VITE_MOCK_SITE_B_URL` .. `_E_URL` | Optional | Deployed URLs of Mock Sites B, C, D, E (defaults to `http://localhost:5174`–`5177`) | `https://mock-site-e.vercel.app` | External Mock Site Vercel URLs |

### Backend Variables (`docker-compose.yml` / `backend/.env` / Railway)

| Variable | Required? | Purpose | Example Value | Where to Get It |
|---|---|---|---|---|
| `PORT` | Optional | HTTP listen port (default `5050`) | `5050` | Railway sets dynamically or uses `5050` |
| `DATABASE_URL` | Prod Required | Full Postgres connection string (overrides `PG*` vars) | `postgresql://user:pass@host:5432/db` | Railway Postgres plugin -> Connect tab |
| `DATABASE_SSL` | Optional | Force TLS DB connections (`"true"`) | `true` | Needed on Render / managed Postgres |
| `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` | Local Docker | Split Postgres settings when `DATABASE_URL` is unset | `postgres` / `5432` / `praaman` / `change_me_pg_password` / `praaman_interop` | Set strong `PGPASSWORD` in `.env` / shell |
| `FIREBASE_PROJECT_ID` | **Required** | Firebase project ID for JWT `aud` & `iss` check | `your-project-id` | Must equal `VITE_FIREBASE_PROJECT_ID` |
| `VAULT_SIGNING_SECRET` | **Required in Prod** | HMAC secret signing 2-hour `/documents/:id/download` links | `change_me_random_64_char_hex` | Generate via `openssl rand -hex 32` |
| `CORS_ORIGINS` | Optional | Comma-separated allowed origins (defaults `*`, also auto-allows localhost, `.vercel.app`, `.web.app`) | `https://your-app.vercel.app` | Your deployed frontend URL |
| `PUBLIC_API_URL` | Optional | External origin used when signing document download URLs behind proxies | `https://your-api.up.railway.app` | Railway public domain |
| `OLLAMA_URL` | Optional | Local Ollama URL (`http://ollama:11434` inside Docker Compose, or `http://host.docker.internal:11434`) | `http://ollama:11434` | 100% local, zero key (`docker compose --profile ai up -d`) |
| `OLLAMA_MODEL` | Optional | Ollama model tag (`qwen2.5:7b` default) | `qwen2.5:7b` | Pull via `ollama pull qwen2.5:7b` |
| `OLLAMA_TIMEOUT_MS` | Optional | Planner request timeout ms (`8000` default) | `8000` | Custom tuning |
| `GROQ_API_KEY` | Optional | Free-tier hosted LLM key (second in provider chain) | `your_groq_api_key` | Free account at [console.groq.com](https://console.groq.com/keys) |
| `GROQ_MODEL` | Optional | Groq model (`llama-3.3-70b-versatile` default) | `llama-3.3-70b-versatile` | Groq Models list |
| `GEMINI_API_KEY` | Optional | Free-tier hosted Gemini key (third in provider chain) | `your_gemini_api_key` | Free key from [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| `GEMINI_MODEL` | Optional | Gemini model (`gemini-2.5-flash` default) | `gemini-2.5-flash` | Google AI Studio |
| `AI_PROVIDER_ORDER` | Optional | Fallback order (`ollama,groq,gemini` default) | `ollama,groq,gemini` | `config.js` |

### Full `.env.example` Template

```env
# Firebase Authentication (Firebase Console > Project settings > Your apps)
VITE_FIREBASE_API_KEY=your_firebase_web_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=000000000000
VITE_FIREBASE_APP_ID=1:000000000000:web:xxxxxxxx
VITE_FIREBASE_MEASUREMENT_ID=G-XXXXXXXXXX

# Backend URL (http://localhost:5050 locally or your deployed Railway HTTPS URL)
VITE_API_BASE_URL=http://localhost:5050

# Optional UI helpers
VITE_RECAPTCHA_V2_SITE_KEY=your_recaptcha_site_key
VITE_EMAILJS_SERVICE_ID=your_emailjs_service_id
VITE_EMAILJS_TEMPLATE_ID=your_emailjs_template_id
VITE_EMAILJS_PUBLIC_KEY=your_emailjs_public_key

# Optional deployed Mock Department Site URLs
VITE_MOCK_SITE_B_URL=http://localhost:5174
VITE_MOCK_SITE_C_URL=http://localhost:5175
VITE_MOCK_SITE_D_URL=http://localhost:5176
VITE_MOCK_SITE_E_URL=http://localhost:5177

# Backend Zero-Key AI Provider Chain (in docker-compose env / Railway variables)
OLLAMA_URL=
OLLAMA_MODEL=qwen2.5:7b
GROQ_API_KEY=
GROQ_MODEL=llama-3.3-70b-versatile
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
AI_PROVIDER_ORDER=ollama,groq,gemini
```

### How to Get Free Zero-Cost AI Keys (Optional)

- **Local Ollama (Zero Key, 100% Private):** Install nothing extra — use `docker compose --profile ai up -d` and pull `qwen2.5:7b` (no external account needed).
- **Groq Free Tier:** Sign in at [console.groq.com](https://console.groq.com/keys) -> **API Keys** -> **Create API Key** -> set `GROQ_API_KEY` on your backend container/Railway.
- **Google Gemini Free Tier:** Sign in at [aistudio.google.com/apikey](https://aistudio.google.com/apikey) -> **Create API Key** -> set `GEMINI_API_KEY` on your backend container/Railway.

---

## 11. Installation and Setup

### Prerequisites

- **Node.js `>= 20`** (`backend/Dockerfile` uses Node 22; tested cleanly on Node 24) and **npm**
- **Docker & Docker Compose** (runs PostgreSQL 16 + API + optional Ollama + Tesseract OCR)
- A Google **Firebase project** with Authentication (`Email/Password` and/or `Google`) enabled

### Option A: Recommended Full-Stack Setup (Docker Backend + Local Vite Frontend)

```bash
# 1. Clone and enter project
git clone https://github.com/skyiekoltepatil/SIH-CODEHAWKS.git
cd SIH-CODEHAWKS

# 2. Configure environment variables
cp .env.example .env
# Edit .env with your Firebase keys and VITE_API_BASE_URL=http://localhost:5050

# 3. Start PostgreSQL 16 + Express API (auto-creates schema & seed connectors/workflows)
PGPASSWORD=change_me_strong_db_pw VAULT_SIGNING_SECRET=$(openssl rand -hex 32) docker compose up -d --build

# 4. Verify backend is healthy
curl -s http://localhost:5050/health

# 5. Install frontend packages and start Vite dev server
npm install
npm run dev
```

Visit **`http://localhost:5173`**.

### Enable Local Ollama AI (`ai` Profile — Zero API Key)

```bash
# Start Ollama alongside Postgres & API
OLLAMA_URL=http://ollama:11434 docker compose --profile ai up -d --build

# Pull recommended 7B reasoning model (~4.7 GB)
docker exec -it praaman-ollama ollama pull qwen2.5:7b

# Verify backend switched from "Offline mode, limited answers" to "Local Ollama (qwen2.5:7b)"
curl -s http://localhost:5050/api/ai/capabilities
```

### Option B: Run Backend Directly Without Docker

Requires local PostgreSQL 16 (with a `praaman_interop` database) and optional `tesseract-ocr`:

```bash
cd backend
npm install
DATABASE_URL="postgresql://praaman:your_pw@127.0.0.1:5433/praaman_interop" \
FIREBASE_PROJECT_ID="your-project-id" \
VAULT_SIGNING_SECRET="change_me_random_secret" \
npm start
```

### Demo Accounts / Role Access

- **Citizens:** Register any new account on `/login` (Google Sign-In or Email/Password). There are no pre-seeded citizen passwords in git.
- **Root Admins & Officers:** Seeded custodian emails in `backend/src/config.js` (`verifiedAdminEmails`) or `admins` / `officers` rows are granted Admin/Officer portals **only after real Firebase Authentication** on those Google/email accounts (no demo passwords are stored in code). Test officers can apply via **Officer Onboarding** (`POST /api/auth/officer-onboarding`) and be approved by an Admin in `/admin/users`.

### Common Errors and Fixes

| Error | Cause | Fix |
|---|---|---|
| `Offline mode, limited answers` badge in AI | No Ollama running and `GROQ_API_KEY`/`GEMINI_API_KEY` unset | Start `docker compose --profile ai up -d` + pull `qwen2.5:7b`, set a free Groq/Gemini key, or enable **Browser WebGPU AI** in chat header |
| `401 Invalid Firebase ID token` | Mismatched `VITE_FIREBASE_PROJECT_ID` vs `FIREBASE_PROJECT_ID`, or clock skew | Ensure `.env` and backend env share the exact same Firebase project ID |
| `VITE_API_BASE_URL is not configured` | Missing env var in deployed static build | Add `VITE_API_BASE_URL=https://<your-railway-domain>.up.railway.app` on Vercel (code also defaults non-local builds to Railway fallback) |
| Firebase Google Login blocked on live URL | Vercel / Hosting domain not authorized | Add your domain in Firebase Console -> **Authentication > Settings > Authorized domains** |
| Mock Site `/mock-b`..`/mock-e` refuses connection | External consumer apps aren't started on `5174–5177` | Start external mock sites on their configured ports or set `VITE_MOCK_SITE_*_URL` |

---

## 12. Deployment

### 1. Deploy Backend & PostgreSQL to Railway

1. Create a Railway project with a **PostgreSQL** service and a backend service pointing to **`backend/`** (`backend/railway.toml` uses `backend/Dockerfile` and `/health` healthcheck).
2. Configure Railway environment variables on the backend service:
   - `DATABASE_URL` (linked to Railway Postgres)
   - `FIREBASE_PROJECT_ID` (`your-firebase-project-id`)
   - `VAULT_SIGNING_SECRET` (random 32+ byte hex)
   - `CORS_ORIGINS` (`https://your-vercel-app.vercel.app`)
   - Optional: `GROQ_API_KEY` or `GEMINI_API_KEY`
3. Deploy via Railway CLI:
   ```bash
   cd backend && railway up --detach
   ```
4. Verify live health endpoint:
   ```bash
   curl -s https://<your-backend>.up.railway.app/health
   ```
   *(A [`render.yaml`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/render.yaml) blueprint is also included for Render deployments.)*

### 2. Deploy Frontend to Vercel

1. Set environment variables in Vercel Project Settings:
   - All `VITE_FIREBASE_*` variables
   - `VITE_API_BASE_URL=https://<your-backend>.up.railway.app`
   - Optional `VITE_RECAPTCHA_V2_SITE_KEY`, `VITE_EMAILJS_*`, `VITE_MOCK_SITE_*_URL`
2. Build command: `npm run build` | Output directory: `dist` | [`vercel.json`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/vercel.json) configures CSP headers (including Railway, HuggingFace/WebGPU CDNs, and Firebase domains) and SPA rewrites.
3. Deploy:
   ```bash
   npx vercel --prod
   ```
4. Whitelist the `.vercel.app` domain in **Firebase Console -> Authentication -> Settings -> Authorized domains**.

---

## 13. How to Use / Demo Walkthrough

> *Screenshot Placeholders:* Add judge walkthrough captures inside `docs/screenshots/` (`TODO: confirm`).

1. **Public Portal & Scheme Discovery (`/`, `/schemes`):** Browse supported welfare schemes, open any scheme detail page (`/schemes/SCH-001`), and inspect required docs and eligibility criteria. *(Screenshot placeholder: `home-schemes.png`)*
2. **Sign In (`/login`):** Sign in with Google or register a new Citizen account with email + password (or Aadhaar Verhoeff check). *(Screenshot placeholder: `login-portal.png`)*
3. **10-Step Citizen Master Profile (`/dashboard/citizen-profile`):** Complete Personal -> Identity -> Address -> Family -> Education -> Employment -> Bank -> Documents -> Emergency -> Review & Consent, or upload a JSON/document to auto-fill. *(Screenshot placeholder: `ten-step-profile.png`)*
4. **AI Copilot Document Autofill & Override (`askPRAAMAN` floating widget or `/dashboard/ai-assistant`):**
   - Attach a PDF/DOCX/image or JSON file and send: **`Read this document and fill my profile`**
   - Test typed override priority: **`my name :- graul`** (overrides document name, saves to PostgreSQL, updates UI in real time without page reload via `praaman:profile-updated`, and lets you click **`Review Live 10-Step Profile`** to open the modal directly inside AI)
   - Fetch saved live profile: **`fetch my data`**
   - Multi-line chat prompt: press **`Shift+Enter`** for a newline, **`Enter`** to send. *(Screenshot placeholder: `ai-tool-calling.png`)*
5. **1-Click Scheme Application via AI or Form:**
   - Send in AI chat: **`apply for SCH-003`** (or use `/dashboard/apply/SCH-003` -> **1-Click Autofill**). Verify the new application appears in `/dashboard/applications` with 4-stage SLA tracker. *(Screenshot placeholder: `scheme-apply.png`)*
6. **DPDP Consent & Interoperability Data Transfer (`/dashboard/data-transfer` or via AI):**
   - Send in AI chat: **`transfer my data to Site B`** (or open `/dashboard/data-transfer`, toggle allowed scopes, and click **Transfer**). Check hashed signature, blocked sensitive fields, and consent ledger. Revoke consent anytime and confirm future transfers block unconsented scopes. *(Screenshot placeholder: `data-transfer.png`)*
7. **Officer & Admin Workspaces (`/officer`, `/admin`):** Sign in with an Officer/Admin account to review pending applications, generate/revoke `prm_gw_` API keys, retry failed transfer exceptions, inspect hash-chained audit logs, and view India State Map analytics. *(Screenshot placeholder: `admin-analytics.png`)*

---

## 14. Testing

### Automated Backend Test Suite (`node --test`)

Run inside the API container (since backend `node_modules` live inside Docker):

```bash
docker cp backend/test praaman-api:/app/test && docker exec praaman-api npm test
```

**What is covered (13/13 tests passing):**
- [`backend/test/ai.test.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/backend/test/ai.test.js) (8 tests): `redactRawPiiString`, `sanitizeCitizenContextForAi`, `buildLiveDbReasoning` eligibility & history follow-up, `/ai/capabilities` & SSE streaming + invalid token rejection, DOCX/PDF/text parsing, adaptive style rotation, Ollama -> Groq -> Gemini fallback chain, strict tool validators (Verhoeff Aadhaar, PAN, IFSC, overrides beating docs).
- [`backend/test/interop.test.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/backend/test/interop.test.js) (5 tests): `normalizeToCanonicalCitizen`, Verhoeff checksum acceptance/rejection, `runDataQualityChecks`, `extractScopedPayload` DPDP minimization, `toLegacyCsvRow` / `fromLegacyCsvOrKv` round-trip.

### Frontend Build & Linting

```bash
npm run lint          # oxlint across src/ and backend/src/ (0 errors, 0 warnings)
npm run format:check  # Prettier formatting check
npm run build         # Vite production bundle + Workbox PWA manifest
```

### Manual E2E Judge Checklist

- [ ] Upload PDF/DOCX/image to `askPRAAMAN` -> send `"fill my profile"` -> verify fields populate & persist after refresh
- [ ] Upload document with one name + type `"my name :- graul"` -> confirm `"graul"` wins over document text
- [ ] Ask `"fetch my data"` -> confirm live sanitized profile, KYC status & applications appear
- [ ] Send `"apply for SCH-003"` -> confirm application created in `/dashboard/applications`
- [ ] Send `"transfer my data to Site B"` -> confirm scoped payload delivered to `/api/middleware/inbox` with SHA-256 signature
- [ ] Click `Review Live 10-Step Profile` -> confirm 10-step modal opens inside AI without losing chat context
- [ ] Press `Shift+Enter` -> inserts newline; press `Enter` -> sends message
- [ ] Revoke consent in Data Transfer -> confirm status changes to `Revoked` & audit entry logs
- [ ] Check `/api/citizen/export` returns full DPDP JSON export

---

## 15. Security, Privacy and Compliance

- **DPDP Act Alignment:**
  - **Consent & Purpose Limitation:** Every department transfer checks active consent and department scopes before projecting fields.
  - **Data Minimization:** `extractScopedPayload` delivers only approved sections (`allowed_fields`) and explicitly logs withheld fields (`blocked_fields`), masking bank numbers (`••••1234`) and Aadhaar (`XXXX XXXX 1234`).
  - **Citizen Rights:** Full data portability (`GET /api/citizen/export`) and Right to Erasure (`DELETE /api/citizen/me` deletes applications, consents, documents, schemes, events, notifications, chats, profile, and user row).
- **Zero-Leakage PII Shield:** Client redacts sensitive fields before AI calls (`redactClientProfileForAi`); backend strips PII before prompts and scrubs model thoughts/responses (`sanitizeCitizenContextForAi`, `redactRawPiiString`).
- **Encryption & Integrity:** Per-UID client AES-256-GCM encryption (`enc.v1:...`) via PBKDF2 (`100,000` iterations); HMAC-SHA256 signed document links (`2h` expiry); timing-safe HMAC verification; `bcrypt`/`scrypt` unnecessary since auth delegates to RS256 Firebase JWTs verified via Google JWKS; SHA-256 hash-chained `audit_logs`.
- **What is NEVER sent to external LLMs:** Unmasked Aadhaar numbers, PAN cards, raw bank account numbers, `enc.v1:` ciphertexts, or raw stored passwords (PRAAMAN does not store citizen passwords locally).

---

## 16. Limitations and Known Issues

1. **Mock Consumer Portals (Sites B–E) Are External:** This repository provides all backend interoperability endpoints and the `/mock-b`..`/mock-e` launcher page ([`ExternalMockRedirect.jsx`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/src/pages/Demo/ExternalMockRedirect.jsx)), while the four standalone demo consumer apps run separately on configured URLs (`localhost:5174`–`5177` locally unless hosted separately).
2. **Government Integrations Are Simulated:** Aadhaar OTP, DigiLocker linking, EmailJS OTP verification, and department scheme submissions are prototype simulations rather than live UIDAI/NSP/NPCI production APIs.
3. **Middleware Rate Limiting Metadata Only:** `rate_limit_per_min` (`120`) is stored in `department_api_keys` and `department_connectors` policies, not enforced at runtime by Express middleware yet.
4. **AI Features Marked Partial / Planned:** Full 20-turn memory summarization, user-editable Style Preferences reset UI, AI action **Undo** button, memory viewer/delete endpoint (`DELETE /ai/memory`), and automatic source-built `APP_KNOWLEDGE` indexing are not yet completed; local host without Ollama/Groq/Gemini runs on the built-in offline rule fallback (`"Offline mode, limited answers"`).
5. **Firebase Functions Emulator Hook:** [`src/firebase.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/src/firebase.js#L35-L37) connects to `localhost:5001` on local dev even though all backend endpoints now run on the Express server (`localhost:5050`); there is no `functions/` folder in this repo.
6. **PWA Manifest Icon Path:** [`vite.config.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/vite.config.js#L25-L35) specifies `"/vite.svg"`, whereas `public/` uses `"/favicon.svg"`.

---

## 17. Future Roadmap

- Connect real API Setu / DigiLocker OAuth2 / UIDAI e-KYC & PFMS webhooks instead of demo mock endpoints.
- Enforce per-key sliding-window rate limits (`rate_limit_per_min`) via Redis/PostgreSQL in `firebaseAuth.js`.
- Complete AI conversation memory management (`DELETE /api/ai/memory`, 20-turn summarization, per-action **Undo**, and automated source-derived RAG knowledge index).
- Expand OCR & regional voice accuracy for Marathi/Hindi scanned documents (`tesseract-ocr-hin`, `tesseract-ocr-mar`).
- Package native Capacitor/Android TWA build using existing PWA support.

---

## 18. Version and Changelog

- **Current Version:** **`2.2.0`** (verified in [`backend/src/routes/aiAssistant.js`](file:///Users/anakolte/Documents/GitHub/SIH-CODEHAWKS/backend/src/routes/aiAssistant.js#L31); backend package `2.0.0`, last updated **`2026-12-10`**).

### Verified Release & Commit History (`git log` & `APP_KNOWLEDGE`)

- **v2.2.0 (`2026-12-10`):**
  - Zero-key AI provider chain (`Ollama -> Groq -> Gemini -> Offline` + WebGPU), server-validated tool-calling (`update_profile`, `fill_form`, `apply_scheme`, `transfer_data`, `ask_clarification`), PDF/DOCX/Tesseract OCR extractor, real-time `praaman:profile-updated` UI sync, in-AI 10-step `CitizenProfileModal`, and `Shift+Enter` multiline chat.
  - Mock Site E smart document intake & cloud clone (`/api/middleware/site-e/*`) + Railway cloud fallback in `dockerApi.js`.
  - Codebase cleanup (`cleanup/remove-unused`): removed duplicate `bharatData.js`, unused Visx charts & packages, dead exports, and resolved all `oxlint` warnings (`0 warnings, 0 errors`).
- **v2.1.0 (`2026-12-09`):**
  - Migrated Citizen Vault, DataTransfer, SchemeApplication, AIAssistant chats, AuditLogModal, AuditToast, FloatingAIAssistant, and PortalOpsContext from legacy Firestore stores to Docker PostgreSQL REST + SSE endpoints (`c3cb271`..`1566bb9`).
  - Added monitoring metrics, configurable department workflows, legacy CSV/KV adapter, and cross-account lookup support for Mock Site C (`e77212a`).

---

## 19. Team, Acknowledgements, License

- **Team:** **CodeHawks**, Alard College of Engineering (`TODO: confirm` individual member names, roles, and faculty mentor/guide details).
- **Acknowledgements:** React, Vite, Express, PostgreSQL, Firebase Auth, Ollama, Tesseract OCR, Visx, Lucide, `@mlc-ai/web-llm`, and `@svg-maps/india`.
- **License:** Open source under the **[MIT License](./LICENSE)** (Copyright (c) 2026 Skyie@).
