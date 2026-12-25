/**
 * Unified PRAAMAN Backend Service
 * - Identity Provider: Firebase Authentication
 * - Operational Database: Docker PostgreSQL via dockerApi.js
 * - Security: AES-256-GCM encryption for citizen PII + Firebase JWT Bearer Auth
 */

import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  sendPasswordResetEmail,
  updateProfile,
} from "firebase/auth";
import { auth as fbAuth } from "../firebase.js";
import {
  apiFetch,
  getBackendBaseUrl,
  getFirebaseBearerToken,
  subscribeDockerEvents,
} from "./dockerApi.js";
import { executeMiddlewareTransfer } from "./middlewareApi.js";
import {
  encryptProfile,
  decryptProfile,
  decryptApplication,
  sha256Hex,
} from "../utils/secureVault.js";

export const ENGINE = "firebase";
export const isDemoMode = false;

export const nowIso = () => new Date().toISOString();
export const tsToMs = (ts) =>
  ts?.toMillis?.() ??
  (ts?.seconds ? ts.seconds * 1000 : ts ? new Date(ts).getTime() : 0);

export const fmtDateTime = (ts) => {
  const ms = tsToMs(ts);
  if (!ms) return "—";
  return new Date(ms).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export function maskAadhaar(n) {
  if (!n) return "—";
  const c = String(n).replace(/\D/g, "");
  return c.length <= 4 ? "•".repeat(c.length) : "XXXX XXXX " + c.slice(-4);
}

export function maskAccount(n) {
  if (!n) return "—";
  const c = String(n).replace(/\s/g, "");
  return c.length <= 4
    ? "•".repeat(c.length)
    : "•".repeat(Math.max(c.length - 4, 4)) + c.slice(-4);
}

export function validateAadhaar(aadhaar) {
  if (!/^\d{12}$/.test(aadhaar)) return false;
  const d = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
    [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
    [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
    [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
    [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
    [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
    [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
    [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
    [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
  ];
  const p = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
    [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
    [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
    [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
    [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
    [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
    [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
  ];
  let c = 0;
  const inv = aadhaar.split("").reverse().map(Number);
  for (let i = 0; i < inv.length; i++) c = d[c][p[i % 8][inv[i]]];
  return c === 0;
}

export const validateIfsc = (v) =>
  /^[A-Z]{4}0[A-Z0-9]{6}$/.test((v || "").toUpperCase());
export const validatePin = (v) => /^\d{6}$/.test(v || "");
export const validatePhone = (v) => /^\d{10}$/.test(v || "");
export const validateEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v || "");

const hasLiveFirebaseUser = () => Boolean(fbAuth?.currentUser);

export const backend = {
  engine: ENGINE,
  isDemoMode,

  /* ---------------- AUTH (Firebase Authentication) ---------------- */

  onAuth(cb) {
    return onAuthStateChanged(fbAuth, (u) =>
      cb(
        u
          ? {
              uid: u.uid,
              email: u.email,
              name: u.displayName || u.email?.split("@")[0] || "User",
            }
          : null,
      ),
    );
  },

  async signUp(name, email, password) {
    const cred = await createUserWithEmailAndPassword(fbAuth, email, password);
    await updateProfile(cred.user, { displayName: name });
    await apiFetch("/api/auth/me", {
      method: "PATCH",
      body: { name, displayName: name },
    }).catch(() => {});
    return { uid: cred.user.uid, email, name };
  },

  async signIn(email, password) {
    const cred = await signInWithEmailAndPassword(fbAuth, email, password);
    await backend
      .logEvent(cred.user.uid, {
        type: "device-login",
        title: "Device Login",
        body: "Authenticated via Firebase and connected to Docker PostgreSQL.",
        tone: "blue",
      })
      .catch(() => {});
    return {
      uid: cred.user.uid,
      email: cred.user.email,
      name: cred.user.displayName || email.split("@")[0],
    };
  },

  async signOut() {
    return fbSignOut(fbAuth);
  },

  async sendReset(email) {
    return sendPasswordResetEmail(fbAuth, email);
  },

  async changePassword(currentPw, newPw) {
    const { EmailAuthProvider, reauthenticateWithCredential, updatePassword } =
      await import("firebase/auth");
    const cu = fbAuth.currentUser;
    if (!cu) throw new Error("Not signed in");
    await reauthenticateWithCredential(
      cu,
      EmailAuthProvider.credential(cu.email, currentPw),
    );
    await updatePassword(cu, newPw);
    return { ok: true };
  },

  /* ---------------- USER & PROFILE DOC (Docker PostgreSQL) ---------------- */

  async getUserDoc(uid) {
    if (!uid || !hasLiveFirebaseUser()) return null;
    try {
      const bundle = await apiFetch("/api/citizen/me");
      if (!bundle?.exists && !bundle?.uid) return null;
      return {
        ...bundle,
        ...(bundle.userMeta || {}),
        personalDetails:
          bundle.personalDetails || bundle.userMeta?.personalDetails || {},
        contactDetails:
          bundle.contactDetails || bundle.userMeta?.contactDetails || {},
        identityDetails:
          bundle.identityDetails || bundle.userMeta?.identityDetails || {},
        educationDetails:
          bundle.educationEmployment || bundle.userMeta?.educationDetails || {},
        documents: {
          ...(bundle.userMeta?.documents || {}),
        },
        citizenProfile:
          bundle.userMeta?.citizenProfile ||
          bundle.citizenProfile ||
          bundle.rawProfile ||
          null,
      };
    } catch {
      return null;
    }
  },

  async updateUserDoc(_uid, patch) {
    if (!hasLiveFirebaseUser()) return;
    await apiFetch("/api/auth/me", {
      method: "PATCH",
      body: patch || {},
    });
  },

  subscribeUserDoc(uid, cb) {
    if (!uid || !hasLiveFirebaseUser()) {
      cb(null);
      return () => {};
    }
    let alive = true;
    const refresh = async () => {
      const docData = await backend.getUserDoc(uid);
      if (alive && docData) cb(docData);
    };
    refresh();
    const unsub = subscribeDockerEvents({
      uid,
      onEvent: (eventName) => {
        if (eventName === "profile-updated") refresh();
      },
    });
    return () => {
      alive = false;
      unsub();
    };
  },

  async loadProfile(uid) {
    if (!uid || !hasLiveFirebaseUser()) return null;
    try {
      const bundle = await apiFetch("/api/citizen/me");
      const rawCp = bundle?.userMeta?.citizenProfile || bundle?.citizenProfile;
      if (rawCp && Object.keys(rawCp).length > 0) {
        const decrypted = await decryptProfile(rawCp, uid);
        const aiPatchAt = Number(bundle?.userMeta?.lastAiProfilePatchAt || 0);
        const savedAtMs = Date.parse(rawCp.savedAt || "") || 0;
        if (aiPatchAt > savedAtMs && bundle?.personalDetails) {
          return {
            ...decrypted,
            basic: {
              ...(decrypted.basic || {}),
              fullName:
                bundle.personalDetails.fullName ||
                decrypted.basic?.fullName ||
                "",
              dob: bundle.personalDetails.dob || decrypted.basic?.dob || "",
              gender:
                bundle.personalDetails.gender || decrypted.basic?.gender || "",
              mobile:
                bundle.contactDetails?.phoneNumber ||
                bundle.personalDetails.mobile ||
                decrypted.basic?.mobile ||
                "",
              email:
                bundle.personalDetails.officialEmail ||
                bundle.email ||
                decrypted.basic?.email ||
                "",
            },
            identity: {
              ...(decrypted.identity || {}),
              ...(bundle.identityDetails || {}),
            },
            address: {
              ...(decrypted.address || {}),
              ...(bundle.contactDetails || {}),
              current: {
                ...(decrypted.address?.current || {}),
                ...(bundle.contactDetails || {}),
              },
            },
            education: {
              ...(decrypted.education || {}),
              ...(bundle.educationEmployment || {}),
            },
            employment: {
              ...(decrypted.employment || {}),
              ...(bundle.educationEmployment || {}),
            },
            bank: { ...(decrypted.bank || {}), ...(bundle.bankDetails || {}) },
            family: {
              ...(decrypted.family || {}),
              ...(bundle.familyDetails || {}),
            },
          };
        }
        return decrypted;
      }
      if (bundle?.exists && bundle.personalDetails) {
        return {
          basic: {
            fullName: bundle.personalDetails.fullName || bundle.fullName || "",
            dob: bundle.personalDetails.dob || "",
            gender: bundle.personalDetails.gender || "",
            mobile:
              bundle.contactDetails?.phoneNumber ||
              bundle.personalDetails.mobile ||
              "",
            email: bundle.personalDetails.officialEmail || bundle.email || "",
          },
          identity: {
            docType: bundle.identityDetails?.docType || "Aadhaar",
            docNumber:
              bundle.identityDetails?.aadhaarNumber ||
              bundle.identityDetails?.docNumber ||
              "",
            verified: Boolean(bundle.identityDetails?.aadhaarVerified),
          },
          address: {
            line1:
              bundle.contactDetails?.address ||
              bundle.contactDetails?.line1 ||
              "",
            district: bundle.contactDetails?.district || "",
            state: bundle.contactDetails?.state || "",
            pincode: bundle.contactDetails?.pincode || "",
          },
          education: bundle.educationEmployment || {},
          bank: bundle.bankDetails || {},
          family: bundle.familyDetails || {},
          savedAt: bundle.updatedAt || nowIso(),
        };
      }
      return null;
    } catch {
      return null;
    }
  },

  async saveProfile(uid, profile, extraPatch = {}) {
    if (!uid || !hasLiveFirebaseUser()) {
      throw new Error("Sign in with Firebase before saving to PostgreSQL.");
    }
    const encryptedCp = await encryptProfile(profile, uid);
    const citizenProfilePayload = {
      ...encryptedCp,
      savedAt: nowIso(),
      ...(extraPatch?.lastStep !== undefined
        ? { lastStep: extraPatch.lastStep }
        : {}),
    };

    const basic = profile?.basic || {};
    const identity = profile?.identity || {};
    const address = profile?.address?.current || profile?.address || {};
    const education = profile?.education || {};
    const employment = profile?.employment || {};
    const bank = profile?.bank || {};
    const family = profile?.family || {};

    return apiFetch("/api/citizen/me", {
      method: "PUT",
      body: {
        email: basic.email || fbAuth.currentUser?.email || "",
        personalDetails: {
          fullName: basic.fullName || "",
          dob: basic.dob || "",
          gender: basic.gender || "",
          officialEmail: basic.email || "",
          mobile: basic.mobile || "",
          nationality: basic.nationality || "Indian",
          domicile: basic.domicile || address.state || "",
          preferredLanguage: basic.preferredLanguage || "English",
        },
        contactDetails: {
          phoneNumber: basic.mobile || "",
          address: address.line1 || "",
          line1: address.line1 || "",
          district: address.district || "",
          state: address.state || "",
          pincode: address.pincode || "",
        },
        identityDetails: {
          docType: identity.docType || "Aadhaar",
          aadhaarNumber: identity.docNumber || "",
          docNumber: identity.docNumber || "",
          panNumber: identity.panNumber || "",
          aadhaarVerified: Boolean(identity.verified),
        },
        educationEmployment: {
          level: education.level || "",
          highestQualification:
            education.level || education.highestQualification || "",
          institution: education.institution || "",
          passingYear: education.passingYear || "",
          occupation: employment.jobRole || education.occupation || "",
          employmentStatus: employment.status || "",
          employer: employment.organization || "",
        },
        bankDetails: bank,
        familyDetails: family,
        citizenProfile: citizenProfilePayload,
        rawProfile: citizenProfilePayload,
        aadhaarMask: extraPatch?.aadhaarMask || maskAadhaar(identity.docNumber),
        digilockerLinked: Boolean(extraPatch?.digilockerLinked),
        eSign: extraPatch?.eSign || null,
        isProfileLocked: Boolean(extraPatch?.isProfileLocked),
      },
    });
  },

  /* ---------------- APPLICATIONS ---------------- */

  async listApplications(uid) {
    if (!uid || !hasLiveFirebaseUser()) return [];
    const data = await apiFetch("/api/applications?scope=self");
    const rows = data?.applications || [];
    return Promise.all(
      rows.map(async (app) => {
        try {
          return await decryptApplication(app, uid);
        } catch {
          return app;
        }
      }),
    );
  },

  async createApplication(uid, payload) {
    const res = await apiFetch("/api/applications", {
      method: "POST",
      body: { citizenUid: uid, ...(payload || {}) },
    });
    return res.application;
  },

  async withdrawApplication(_uid, appId) {
    await apiFetch(`/api/applications/${encodeURIComponent(appId)}`, {
      method: "DELETE",
    });
  },

  /* ---------------- CONSENTS & DATA TRANSFERS ---------------- */

  async listConsents(uid) {
    if (!uid || !hasLiveFirebaseUser()) return [];
    const data = await apiFetch("/api/citizen/consents");
    return data?.consents || [];
  },

  async grantConsent(_uid, dept, fields) {
    return apiFetch("/api/citizen/consents", {
      method: "POST",
      body: {
        dept: dept?.name || dept,
        purpose: dept?.purpose || "Scheme service delivery",
        fields,
      },
    });
  },

  async revokeConsent(_uid, consentId, deptName) {
    await apiFetch(
      `/api/citizen/consents/${encodeURIComponent(consentId)}/revoke`,
      {
        method: "POST",
        body: { deptName },
      },
    );
  },

  async transferData(uid, { department, fields = [], snapshot }) {
    const scopeMap = {
      personal: ["basic"],
      contact: ["basic"],
      aadhaar: ["identity"],
      address: ["address"],
      education: ["education", "employment"],
      income: ["bank", "employment"],
      bank: ["bank"],
      family: ["family"],
      docs: ["documents"],
      documents: ["documents"],
      schemes: ["schemes"],
    };
    const requestedScopes = Array.from(
      new Set(fields.flatMap((f) => scopeMap[f] || [f])),
    );

    const record = await executeMiddlewareTransfer({
      citizenUid: uid,
      departmentId: department.id,
      requestedScopes,
      direction: "push",
      citizenProfile: { citizenProfile: snapshot || {} },
    });

    return {
      id: record.transferId,
      ref: record.transferId,
      transferId: record.transferId,
      allowedFields: record.allowedFields,
      updatedAt: record.updatedAt || nowIso(),
      departmentId: department.id,
      departmentName: department.name,
      fields,
      snapshot: record.payloadPreview || snapshot,
      status: "Transferred",
    };
  },

  async listTransfers(uid) {
    if (!uid || !hasLiveFirebaseUser()) return [];
    const bundle = await apiFetch("/api/citizen/me").catch(() => null);
    return bundle?.transfers || [];
  },

  /* ---------------- DOCUMENT VAULT (Docker PostgreSQL BYTEA) ---------------- */

  async listVaultDocuments(uid) {
    if (!uid || !hasLiveFirebaseUser()) return [];
    const data = await apiFetch("/api/citizen/documents");
    return data?.documents || [];
  },

  async saveVaultDocument(
    uid,
    { name, url, size, file = null, docType = "Identity", sha256 = null },
  ) {
    if (!uid || !hasLiveFirebaseUser()) {
      throw new Error("Sign in before uploading documents.");
    }
    if (file instanceof File || file instanceof Blob) {
      const formData = new FormData();
      formData.append("file", file, name || file.name || "document");
      formData.append("label", docType);
      formData.append("name", name || file.name || "document");
      const baseUrl = getBackendBaseUrl();
      const token = await getFirebaseBearerToken();
      const res = await fetch(`${baseUrl}/api/citizen/documents`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || `Upload failed (${res.status})`);
      }
      const data = await res.json();
      return data.document;
    }

    const res = await apiFetch("/api/citizen/documents", {
      method: "POST",
      body: { name, url, size, docType, sha256 },
    });
    return res.document;
  },

  async deleteVaultDocument(_uid, docId) {
    await apiFetch(`/api/citizen/documents/${encodeURIComponent(docId)}`, {
      method: "DELETE",
    });
    return { deleted: true };
  },

  /* ---------------- AUDIT EVENTS & NOTIFICATIONS ---------------- */

  async logEvent(_uid, event) {
    if (!hasLiveFirebaseUser()) return null;
    return apiFetch("/api/citizen/events", {
      method: "POST",
      body: event || {},
    }).catch(() => null);
  },

  async listEvents(uid) {
    if (!uid || !hasLiveFirebaseUser()) return [];
    const data = await apiFetch("/api/citizen/events").catch(() => null);
    return data?.events || [];
  },

  subscribeEvents(uid, cb) {
    if (!uid || !hasLiveFirebaseUser()) {
      cb([]);
      return () => {};
    }
    let alive = true;
    const refresh = async () => {
      const rows = await backend.listEvents(uid);
      if (alive) cb(rows);
    };
    refresh();
    const unsub = subscribeDockerEvents({
      uid,
      onEvent: (eventName) => {
        if (eventName === "citizen-event") refresh();
      },
    });
    return () => {
      alive = false;
      unsub();
    };
  },

  async markEventRead(_uid, eventId, read = true) {
    await apiFetch(`/api/citizen/events/${encodeURIComponent(eventId)}/read`, {
      method: "PATCH",
      body: { read },
    });
  },

  async markAllEventsRead() {
    await apiFetch("/api/citizen/events/read-all", {
      method: "POST",
      body: {},
    });
  },

  async listNotifications(uid) {
    if (!uid || !hasLiveFirebaseUser()) return [];
    const data = await apiFetch("/api/citizen/notifications").catch(() => null);
    return data?.notifications || [];
  },

  async addNotification(_uid, payload) {
    if (!hasLiveFirebaseUser()) return null;
    return apiFetch("/api/citizen/notifications", {
      method: "POST",
      body: payload || {},
    }).catch(() => null);
  },

  async markAllNotificationsRead() {
    if (!hasLiveFirebaseUser()) return;
    await apiFetch("/api/citizen/notifications/read-all", {
      method: "PATCH",
      body: {},
    }).catch(() => {});
  },

  subscribeNotifications(uid, cb) {
    if (!uid || !hasLiveFirebaseUser()) {
      cb([]);
      return () => {};
    }
    let alive = true;
    const refresh = async () => {
      const rows = await backend.listNotifications(uid);
      if (alive) cb(rows);
    };
    refresh();
    const unsub = subscribeDockerEvents({
      uid,
      onEvent: (eventName) => {
        if (
          eventName === "notification" ||
          eventName === "application-updated"
        ) {
          refresh();
        }
      },
    });
    return () => {
      alive = false;
      unsub();
    };
  },

  async sendOtp(uid, channel, options = {}) {
    const toEmail = String(
      options.toEmail ||
        (validateEmail(channel) ? channel : fbAuth?.currentUser?.email || ""),
    )
      .trim()
      .toLowerCase();
    const serviceId = String(import.meta.env.VITE_EMAILJS_SERVICE_ID || "").trim();
    const templateId = String(
      import.meta.env.VITE_EMAILJS_TEMPLATE_ID || "",
    ).trim();
    const publicKey = String(import.meta.env.VITE_EMAILJS_PUBLIC_KEY || "").trim();

    if (!validateEmail(toEmail)) {
      throw new Error("Enter a valid email address to receive the OTP.");
    }
    if (!serviceId || !templateId || !publicKey) {
      throw new Error("EmailJS is not configured in environment variables.");
    }

    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const otp = String(100000 + (arr[0] % 900000));
    const type = options.type || "Account Verification";
    const { default: emailjs } = await import("@emailjs/browser");
    try {
      await emailjs.send(
        serviceId,
        templateId,
        {
          to_name:
            options.toName || fbAuth?.currentUser?.displayName || "Citizen",
          to_email: toEmail,
          reply_to: toEmail,
          otp,
          type,
          verification_type: type,
          doc_type: type,
          message: `Your PRAAMAN Portal OTP for ${type} is ${otp}. Valid for 5 minutes.`,
        },
        publicKey,
      );
    } catch (err) {
      throw new Error(
        `Failed to send OTP email: ${err?.text || err?.message || "EmailJS error"}`,
      );
    }

    await backend.logEvent(uid, {
      type: "otp-sent",
      title: "OTP sent",
      body: `A 6-digit OTP was emailed to ${toEmail} for ${type}.`,
      tone: "blue",
    });
    return { otp, deliveredTo: toEmail };
  },

  /* ---------------- AI CHAT SESSIONS ---------------- */

  async listChatSessions(uid) {
    if (!uid || !hasLiveFirebaseUser()) return [];
    const data = await apiFetch("/api/citizen/chats").catch(() => null);
    return data?.sessions || [];
  },

  async getChatSession(uid, sessionId) {
    if (!uid || !sessionId || !hasLiveFirebaseUser()) return null;
    return apiFetch(
      `/api/citizen/chats/${encodeURIComponent(sessionId)}`,
    ).catch(() => null);
  },

  async saveChatSession(uid, session) {
    if (!uid || !session?.id || !hasLiveFirebaseUser()) return null;
    await apiFetch(`/api/citizen/chats/${encodeURIComponent(session.id)}`, {
      method: "PUT",
      body: {
        title: session.title || "New Conversation",
        messages: session.messages || [],
      },
    });
    return session;
  },

  async deleteChatSession(uid, sessionId) {
    if (!uid || !sessionId || !hasLiveFirebaseUser()) return;
    await apiFetch(`/api/citizen/chats/${encodeURIComponent(sessionId)}`, {
      method: "DELETE",
    });
  },

  async clearAllChatSessions(uid) {
    if (!uid || !hasLiveFirebaseUser()) return;
    await apiFetch("/api/citizen/chats", { method: "DELETE" });
  },

  subscribeChatSessions(uid, cb) {
    if (!uid || !hasLiveFirebaseUser()) {
      cb([]);
      return () => {};
    }
    let alive = true;
    backend.listChatSessions(uid).then((rows) => {
      if (alive) cb(rows);
    });
    return () => {
      alive = false;
    };
  },

  async getActiveChatSessionId(uid) {
    const rows = await backend.listChatSessions(uid);
    return rows.find((r) => r.isActive)?.id || rows[0]?.id || null;
  },

  async setActiveChatSessionId(uid, sessionId) {
    if (!uid || !hasLiveFirebaseUser()) return;
    await apiFetch("/api/citizen/chats-active", {
      method: "PUT",
      body: { sessionId },
    }).catch(() => {});
  },

  /* ---------------- ADMIN & OFFICER CITIZEN AGGREGATION ---------------- */

  async listAllCitizensData() {
    if (!hasLiveFirebaseUser()) return [];
    try {
      const data = await apiFetch("/api/middleware/citizens");
      const bundles = data?.citizens || [];
      return Promise.all(
        bundles.map(async (b) => {
          const uid = b.uid;
          let decryptedProfile = null;
          const rawCp = b.userMeta?.citizenProfile || b.citizenProfile;
          if (rawCp) {
            try {
              decryptedProfile = await decryptProfile(rawCp, uid);
            } catch {
              decryptedProfile = rawCp;
            }
          }
          const decryptedApps = await Promise.all(
            (b.applications || []).map(async (a) => {
              try {
                return await decryptApplication(a, uid);
              } catch {
                return a;
              }
            }),
          );
          const basic = decryptedProfile?.basic || b.personalDetails || {};
          const identity =
            decryptedProfile?.identity || b.identityDetails || {};
          const address =
            decryptedProfile?.address?.current ||
            decryptedProfile?.address ||
            b.contactDetails ||
            {};
          const fullName =
            basic.fullName ||
            `${basic.firstName || ""} ${basic.lastName || ""}`.trim() ||
            b.fullName ||
            b.name ||
            "Citizen";
          const dobStr = basic.dob || "";
          let computedAge = "—";
          if (dobStr) {
            const year = new Date(dobStr).getFullYear();
            if (!Number.isNaN(year) && year > 1900) {
              computedAge = Math.max(1, new Date().getFullYear() - year);
            }
          }
          return {
            id: uid,
            uid,
            name: fullName,
            email: basic.email || b.email || "—",
            mobile: basic.mobile || b.contactDetails?.phoneNumber || "—",
            aadhaarMask: maskAadhaar(
              identity.docNumber || identity.aadhaarNumber || b.aadhaarMask,
            ),
            age: computedAge,
            district:
              [address.district, address.state].filter(Boolean).join(", ") ||
              "Registered Citizen",
            status:
              identity.verified || b.digilockerLinked ? "Verified" : "Pending",
            lifeCert: `Quality ${b.qualityScore ?? 100}% · PostgreSQL`,
            authMethod: b.authMethod || "Firebase Auth",
            qualityScore: b.qualityScore ?? 100,
            qualityIssues: b.qualityIssues || [],
            source: "docker-postgresql",
            userDoc: b,
            citizenProfile: decryptedProfile,
            applications: decryptedApps,
            consents: b.consents || [],
            transfers: b.transfers || [],
            documents: b.documents || [],
            auditEvents: b.events || [],
            hashDigest: await sha256Hex(`${uid}|${fullName}`),
          };
        }),
      );
    } catch {
      return [];
    }
  },

  async updateCitizenApplicationStatus(_uid, appId, status, remarks) {
    if (!appId || !hasLiveFirebaseUser()) return;
    await apiFetch(`/api/applications/${encodeURIComponent(appId)}/status`, {
      method: "PATCH",
      body: { status, remarks },
    });
  },

  /* ---------------- DPDP EXPORT / DELETE ---------------- */

  async exportMyData(uid) {
    const data = await apiFetch("/api/citizen/export");
    if (data?.profile?.citizenProfile) {
      data.profile.citizenProfile = await decryptProfile(
        data.profile.citizenProfile,
        uid,
      ).catch(() => data.profile.citizenProfile);
    }
    return data;
  },

  async deleteMyData() {
    await apiFetch("/api/citizen/me", { method: "DELETE" });
  },
};

export default backend;
