/* ============================================================================
   backend.js — Unified backend for Bharat Connect
   ----------------------------------------------------------------------------
   Integrates the PRAAMAN-PORTAL backend model (Firebase Auth + Firestore,
   encrypted-at-rest profiles, consent ledger, audit trail, document vault)
   with a ZERO-KEY guarantee:

   - If Firebase env vars (VITE_FIREBASE_*) are configured → real Firebase.
   - Otherwise → a complete local engine (IndexedDB via localStorage) that
     implements the SAME interface, so every button works without any API key.
   - emailjs / reCAPTCHA / Cloudinary are NOT required anywhere.
   ============================================================================ */

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  sendPasswordResetEmail,
  updateProfile,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  collectionGroup,
  addDoc,
  getDocs,
  deleteDoc,
  serverTimestamp,
  onSnapshot,
} from "firebase/firestore";
import {
  encryptProfile,
  decryptProfile,
  decryptApplication,
  sha256Hex,
} from "../utils/secureVault.js";
import {
  upsertTopApplication,
  appendAuditLogRecord,
} from "./firestoreDatabase.js";
import {
  fetchMySqlUserProfile,
  upsertSqlUserProfile,
  syncSqlCitizenApplication,
  fetchSqlUserDocuments,
  syncSqlUserDocument,
  deleteSqlUserDocument,
} from "./cloudflareSqlApi.js";

const ALLOWED_USER_TOP_KEYS = new Set([
  "name",
  "displayName",
  "email",
  "photoURL",
  "profile",
  "profileSavedAt",
  "authMethod",
  "aadhaarMask",
  "isProfileLocked",
  "documents",
]);

function filterAllowedUserPatch(patch = {}) {
  const out = {};
  for (const [key, val] of Object.entries(patch || {})) {
    if (ALLOWED_USER_TOP_KEYS.has(key) && val !== undefined) {
      out[key] = val;
    }
  }
  return out;
}

function normalizeLegacyUserDoc(d = {}) {
  if (!d || typeof d !== "object") return null;
  if (d.profile && typeof d.profile === "object") return d.profile;
  const hasLegacy =
    d.personalDetails ||
    d.contactDetails ||
    d.identityDetails ||
    d.educationDetails ||
    d.familyDetails ||
    d.bankDetails;
  if (!hasLegacy) return null;

  const p = d.personalDetails || {};
  const c = d.contactDetails || {};
  const id = d.identityDetails || {};
  const edu = d.educationDetails || {};
  const fam = d.familyDetails || {};
  const bank = d.bankDetails || {};
  const fullName =
    [p.firstName, p.lastName].filter(Boolean).join(" ").trim() ||
    d.name ||
    d.displayName ||
    "";

  return {
    basic: {
      fullName,
      nameAsPerId: fullName,
      dob: p.dob || "",
      gender: p.gender || "",
      mobile: c.phoneNumber || "",
      email: p.officialEmail || d.email || "",
      photoURL: d.photoURL || "",
    },
    identity: {
      docType: "Aadhaar",
      docNumber: id.aadhaarNumber || "",
    },
    address: {
      line1: c.address || "",
      village: c.village || "",
      district: c.district || "",
      state: c.state || "",
      pincode: c.pincode || "",
      current: {
        line1: c.address || "",
        village: c.village || "",
        district: c.district || "",
        state: c.state || "",
        pincode: c.pincode || "",
      },
    },
    education: {
      level: edu.courseName || "",
      institution: edu.collegeName || "",
      passingYear: edu.currentYear || "",
      enrollmentNumber: edu.enrollmentNumber || "",
      prevMarks: edu.previousMarks || "",
      entries: [
        {
          level: edu.courseName || "",
          institution: edu.collegeName || "",
          passingYear: edu.currentYear || "",
          board: "",
          course: edu.courseName || "",
          rollNumber: edu.enrollmentNumber || "",
        },
      ],
    },
    family: {
      fatherName: fam.fatherOccupation || "",
      motherName: fam.motherOccupation || "",
      annualIncome: fam.familyIncome || "",
    },
    bank: {
      accountHolder: bank.accountHolderName || fullName,
      bankName: bank.bankName || "",
      accountNumber: bank.accountNumber || "",
      ifsc: bank.ifscCode || "",
    },
    documents: d.documents || {},
  };
}

const rescuedUids = new Set();

function readAndClearLegacyLocalUserData(uid) {
  if (ENGINE !== "firebase" || !uid || rescuedUids.has(uid)) return null;
  rescuedUids.add(uid);
  try {
    const raw = localStorage.getItem("bc-db:db");
    if (!raw) return null;
    const store = JSON.parse(raw);
    const userRecord = store[`users/${uid}`] || null;
    const appsPrefix = `users/${uid}/applications/`;
    const docsPrefix = `users/${uid}/documents/`;
    const applications = Object.entries(store)
      .filter(([k]) => k.startsWith(appsPrefix))
      .map(([k, v]) => ({ id: k.slice(appsPrefix.length), ...v }));
    const documents = Object.entries(store)
      .filter(([k]) => k.startsWith(docsPrefix))
      .map(([k, v]) => ({ id: k.slice(docsPrefix.length), ...v }));
    localStorage.removeItem("bc-db:db");
    if (!userRecord && !applications.length && !documents.length) return null;
    return { userRecord, applications, documents };
  } catch {
    try {
      localStorage.removeItem("bc-db:db");
    } catch {}
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Engine selection                                                    */
/* ------------------------------------------------------------------ */

const env = import.meta.env || {};
const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export const ENGINE =
  firebaseConfig.apiKey && firebaseConfig.projectId ? "firebase" : "local";
export const isDemoMode = ENGINE === "local";

/* ------------------------------------------------------------------ */
/* Local engine storage (localStorage-backed, same doc/collection API) */
/* ------------------------------------------------------------------ */

const LS_PREFIX = "bc-db:";
const readStore = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_PREFIX + "db") || "{}");
  } catch {
    return {};
  }
};
const writeStore = (db) => {
  try {
    localStorage.setItem(LS_PREFIX + "db", JSON.stringify(db));
  } catch (e) {
    console.error("Local storage full — document vault may exceed quota", e);
    throw e;
  }
};

function lsGetDoc(path) {
  const db = readStore();
  return db[path] ?? null;
}
function lsSetDoc(path, data) {
  const db = readStore();
  db[path] = { ...(db[path] || {}), ...data };
  writeStore(db);
  emit(path);
}
function lsDelete(path) {
  const db = readStore();
  delete db[path];
  writeStore(db);
  emit(path);
}
function lsCollection(pathPrefix) {
  const db = readStore();
  return Object.entries(db)
    .filter(([k]) => k.startsWith(pathPrefix + "/"))
    .map(([k, v]) => ({ id: k.slice(pathPrefix.length + 1), ...v }));
}
function lsAddDoc(pathPrefix, data) {
  const id = `l${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  lsSetDoc(`${pathPrefix}/${id}`, {
    ...data,
    createdAt: new Date().toISOString(),
  });
  return id;
}

/* Live-update bus for the local engine (mirrors onSnapshot) */
const listeners = new Map();
function emit(changedPath) {
  listeners.forEach((cbs, prefix) => {
    if (changedPath.startsWith(prefix)) cbs.forEach((cb) => cb());
  });
}
function onLocalChange(prefix, cb) {
  if (!listeners.has(prefix)) listeners.set(prefix, new Set());
  listeners.get(prefix).add(cb);
  return () => listeners.get(prefix).delete(cb);
}

/* ------------------------------------------------------------------ */
/* Local auth                                                          */
/* ------------------------------------------------------------------ */

const LS_USER = "bc-session";
const localUsersKey = "bc-users";
const readLocalUsers = () => {
  try {
    return JSON.parse(localStorage.getItem(localUsersKey) || "{}");
  } catch {
    return {};
  }
};
const writeLocalUsers = (u) =>
  localStorage.setItem(localUsersKey, JSON.stringify(u));

const localAuthListeners = new Set();
let currentLocalUser = (() => {
  try {
    return JSON.parse(localStorage.getItem(LS_USER) || "null");
  } catch {
    return null;
  }
})();

function notifyAuth() {
  localAuthListeners.forEach((cb) => cb(currentLocalUser));
}

function legacyHashPassword(pw) {
  let h = 5381;
  for (let i = 0; i < pw.length; i++) h = (h * 33) ^ pw.charCodeAt(i);
  return `d${(h >>> 0).toString(36)}`;
}

async function hashPasswordSecure(pw, saltHex = null) {
  const bytes = new Uint8Array(12);
  if (!saltHex) crypto.getRandomValues(bytes);
  const salt =
    saltHex ||
    Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const baseKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(pw)),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: new TextEncoder().encode(salt),
      iterations: 60000,
      hash: "SHA-256",
    },
    baseKey,
    256,
  );
  const hashHex = Array.from(new Uint8Array(derived), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return `pbkdf2.v1:${salt}:${hashHex}`;
}

async function verifyPasswordHash(pw, stored) {
  if (!stored) return false;
  if (stored.startsWith("pbkdf2.v1:")) {
    const [, salt] = stored.split(":");
    const computed = await hashPasswordSecure(pw, salt);
    return computed === stored;
  }
  return legacyHashPassword(pw) === stored;
}

/** Purge any legacy offline demo account records from local storage. */
function purgeLegacyDemoAccount() {
  const users = readLocalUsers();
  if (users["demo@bharat.in"]) {
    delete users["demo@bharat.in"];
    writeLocalUsers(users);
  }
}

purgeLegacyDemoAccount();

/* ------------------------------------------------------------------ */
/* Firestore-style document API (works on BOTH engines)                */
/* ------------------------------------------------------------------ */

const hasLiveFirebaseUser = () =>
  ENGINE === "firebase" && Boolean(getFbAuth()?.currentUser);

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

async function getDocument(path) {
  if (ENGINE === "firebase") {
    if (!hasLiveFirebaseUser()) return null;
    const snap = await getDoc(doc(getDb(), path));
    return snap.exists() ? snap.data() : null;
  }
  return lsGetDoc(path);
}

async function setDocument(path, data) {
  if (ENGINE === "firebase") {
    if (!hasLiveFirebaseUser()) {
      throw new Error("Please sign in again to save cloud data.");
    }
    await setDoc(doc(getDb(), path), data, { merge: true });
    return;
  }
  lsSetDoc(path, data);
}

async function deleteDocument(path) {
  if (ENGINE === "firebase") {
    if (!hasLiveFirebaseUser()) {
      throw new Error("Please sign in again to update cloud data.");
    }
    await deleteDoc(doc(getDb(), path));
    return;
  }
  lsDelete(path);
}

async function addDocument(pathPrefix, data) {
  if (ENGINE === "firebase") {
    if (!hasLiveFirebaseUser()) {
      throw new Error("Please sign in again to save cloud data.");
    }
    const ref = await addDoc(collection(getDb(), pathPrefix), {
      ...data,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  }
  return lsAddDoc(pathPrefix, data);
}

async function listDocuments(pathPrefix) {
  if (ENGINE === "firebase") {
    if (!hasLiveFirebaseUser()) return [];
    const snap = await getDocs(collection(getDb(), pathPrefix));
    const out = [];
    snap.forEach((d) => out.push({ id: d.id, ...d.data() }));
    return out;
  }
  return lsCollection(pathPrefix);
}

function subscribeCollection(pathPrefix, cb) {
  if (ENGINE === "firebase") {
    if (!hasLiveFirebaseUser()) {
      cb([]);
      return () => {};
    }
    return onSnapshot(
      collection(getDb(), pathPrefix),
      (snap) => {
        const out = [];
        snap.forEach((d) => out.push({ id: d.id, ...d.data() }));
        cb(out);
      },
      (err) => {
        console.warn(`Firestore subscription notice for ${pathPrefix}:`, err);
        cb([]);
      },
    );
  }
  cb(lsCollection(pathPrefix));
  return onLocalChange(pathPrefix, () => cb(lsCollection(pathPrefix)));
}

/* ------------------------------------------------------------------ */
/* Firebase singletons (shared with src/firebase.js)                   */
/* ------------------------------------------------------------------ */

/* PRAAMAN-PORTAL integration: reuse the app's single Firebase app, auth and
   Firestore instances instead of creating a second parallel initialization. */
import { auth as fbAuth, db as fdb } from "../firebase.js";

const getDb = () => fdb;
const getFbAuth = () => fbAuth;

/* ------------------------------------------------------------------ */
/* Time / id helpers                                                   */
/* ------------------------------------------------------------------ */

export const nowIso = () => new Date().toISOString();
export const tsToMs = (ts) =>
  ts?.toMillis?.() ??
  (ts?.seconds ? ts.seconds * 1000 : ts ? new Date(ts).getTime() : 0);

export const fmtDate = (ts) => {
  const ms = tsToMs(ts);
  if (!ms) return "—";
  return new Date(ms).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};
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

/* Aadhaar Verhoeff checksum (from PRAAMAN-PORTAL) */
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
export const validatePan = (v) =>
  /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test((v || "").toUpperCase());
export const validateIfsc = (v) =>
  /^[A-Z]{4}0[A-Z0-9]{6}$/.test((v || "").toUpperCase());
export const validatePin = (v) => /^\d{6}$/.test(v || "");
export const validatePhone = (v) => /^\d{10}$/.test(v || "");
export const validateEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v || "");

/* ------------------------------------------------------------------ */
/* Public backend API                                                  */
/* ------------------------------------------------------------------ */

export const backend = {
  engine: ENGINE,
  isDemoMode,

  /* ---------------- AUTH ---------------- */

  onAuth(cb) {
    if (ENGINE === "firebase") {
      return onAuthStateChanged(getFbAuth(), (u) =>
        cb(
          u
            ? {
                uid: u.uid,
                email: u.email,
                name: u.displayName || u.email.split("@")[0],
              }
            : null,
        ),
      );
    }
    localAuthListeners.add(cb);
    // emit current value asynchronously for React state init
    setTimeout(() => cb(currentLocalUser), 0);
    return () => localAuthListeners.delete(cb);
  },

  async signUp(name, email, password) {
    if (ENGINE === "firebase") {
      const cred = await createUserWithEmailAndPassword(
        getFbAuth(),
        email,
        password,
      );
      await updateProfile(cred.user, { displayName: name });
      return { uid: cred.user.uid, email, name };
    }
    const users = readLocalUsers();
    const key = email.toLowerCase();
    if (users[key])
      throw new Error("An account with this email already exists.");
    if (password.length < 6)
      throw new Error("Password must be at least 6 characters.");
    const uid = `u${Date.now().toString(36)}`;
    const pass = await hashPasswordSecure(password);
    users[key] = { uid, email, pass, name, createdAt: nowIso() };
    writeLocalUsers(users);
    currentLocalUser = { uid, email, name };
    localStorage.setItem(LS_USER, JSON.stringify(currentLocalUser));
    notifyAuth();
    return currentLocalUser;
  },

  async signIn(email, password) {
    if (ENGINE === "firebase") {
      const cred = await signInWithEmailAndPassword(
        getFbAuth(),
        email,
        password,
      );
      await backend.logEvent(cred.user.uid, {
        type: "device-login",
        title: "Device Login",
        body: "Successfully logged in to Bharat Connect.",
        tone: "blue",
      });
      return {
        uid: cred.user.uid,
        email: cred.user.email,
        name: cred.user.displayName || email.split("@")[0],
      };
    }
    const users = readLocalUsers();
    const rec = users[email.toLowerCase()];
    if (!rec || !(await verifyPasswordHash(password, rec.pass))) {
      throw new Error("Invalid email or password.");
    }
    currentLocalUser = { uid: rec.uid, email: rec.email, name: rec.name };
    localStorage.setItem(LS_USER, JSON.stringify(currentLocalUser));
    notifyAuth();
    await backend.logEvent(rec.uid, {
      type: "device-login",
      title: "Device Login",
      body: "Successfully logged in from a new session.",
      tone: "blue",
    });
    return currentLocalUser;
  },

  async signOut() {
    if (ENGINE === "firebase") return fbSignOut(getFbAuth());
    currentLocalUser = null;
    localStorage.removeItem(LS_USER);
    notifyAuth();
  },

  async sendReset(email) {
    if (ENGINE === "firebase")
      return sendPasswordResetEmail(getFbAuth(), email);
    // Local engine: simulate a reset (no email service, no key required)
    await new Promise((r) => setTimeout(r, 600));
    return { simulated: true, email };
  },

  async changePassword(currentPw, newPw) {
    if (ENGINE === "firebase") {
      const {
        EmailAuthProvider,
        reauthenticateWithCredential,
        updatePassword,
      } = await import("firebase/auth");
      const cu = getFbAuth().currentUser;
      if (!cu) throw new Error("Not signed in");
      await reauthenticateWithCredential(
        cu,
        EmailAuthProvider.credential(cu.email, currentPw),
      );
      await updatePassword(cu, newPw);
      return { ok: true };
    }
    const users = readLocalUsers();
    const key = currentLocalUser?.email?.toLowerCase();
    if (!key || !users[key]) throw new Error("Not signed in");
    if (!(await verifyPasswordHash(currentPw, users[key].pass)))
      throw new Error("Current password is incorrect.");
    if (newPw.length < 6)
      throw new Error("New password must be at least 6 characters.");
    users[key].pass = await hashPasswordSecure(newPw);
    writeLocalUsers(users);
    return { ok: true };
  },

  /* ---------------- USER DOC ---------------- */

  /** Full user document: { profile: {...}, citizenProfile: {...}, documents: {...}, isProfileLocked, ... } */
  async getUserDoc(uid) {
    return (await getDocument(`users/${uid}`)) || null;
  },

  async updateUserDoc(uid, patch) {
    await setDocument(`users/${uid}`, patch);
  },

  /** Loads the citizen profile, decrypting sensitive fields, with Cloudflare D1 + legacy fallbacks. */
  async loadProfile(uid) {
    if (!uid) return null;
    const rescued =
      ENGINE === "firebase" ? readAndClearLegacyLocalUserData(uid) : null;
    // Firestore is the primary source and the Cloudflare D1 copy is the fallback.
    // Kick the fallback request off in parallel, but never wait for it when
    // Firestore already has the profile — a slow Worker cannot delay the page.
    const sqlPromise = hasLiveFirebaseUser()
      ? fetchMySqlUserProfile().catch(() => null)
      : Promise.resolve(null);
    const d = await getDocument(`users/${uid}`);

    if (d?.citizenProfile) {
      return decryptProfile(d.citizenProfile, uid);
    }

    if (hasLiveFirebaseUser()) {
      const sqlRes = await withTimeout(sqlPromise, 4000);
      const sqlProfileRaw = sqlRes?.profile?.encrypted_profile_json;
      if (sqlProfileRaw) {
        try {
          const parsedSqlProfile =
            typeof sqlProfileRaw === "string"
              ? JSON.parse(sqlProfileRaw)
              : sqlProfileRaw;
          if (parsedSqlProfile && Object.keys(parsedSqlProfile).length > 0) {
            const decryptedSql = await decryptProfile(parsedSqlProfile, uid);
            if (
              !d?.citizenProfile &&
              decryptedSql &&
              Object.keys(decryptedSql).length > 0
            ) {
              backend.saveProfile(uid, decryptedSql).catch(() => {});
            }
            return decryptedSql;
          }
        } catch (err) {
          console.warn("Cloudflare profile parse note:", err);
        }
      }
    }

    const legacy = normalizeLegacyUserDoc(d);
    if (legacy) {
      const decryptedLegacy = await decryptProfile(legacy, uid);
      if (hasLiveFirebaseUser()) {
        backend.saveProfile(uid, decryptedLegacy).catch(() => {});
      }
      return decryptedLegacy;
    }

    if (rescued?.userRecord?.citizenProfile) {
      const restored = await decryptProfile(
        rescued.userRecord.citizenProfile,
        uid,
      );
      if (hasLiveFirebaseUser()) {
        backend.saveProfile(uid, restored).catch(() => {});
      }
      return restored;
    }

    return null;
  },

  /** Saves the citizen profile across Firestore + Cloudflare D1 (AES-256-GCM). */
  async saveProfile(uid, profile, extraPatch = {}) {
    if (!uid) throw new Error("User UID is required to save profile.");
    const encrypted = await encryptProfile(profile, uid);
    const resolvedName = profile?.basic?.fullName || extraPatch.name || "";
    const resolvedEmail = profile?.basic?.email || extraPatch.email || "";
    const resolvedAadhaarMask = profile?.identity?.docNumber
      ? maskAadhaar(profile.identity.docNumber)
      : extraPatch.aadhaarMask || undefined;
    const safeTopPatch = filterAllowedUserPatch(extraPatch);

    const citizenProfilePayload = {
      ...encrypted,
      savedAt: nowIso(),
      ...(extraPatch?.lastStep !== undefined
        ? { lastStep: extraPatch.lastStep }
        : {}),
    };

    const payload = {
      ...(resolvedName ? { name: resolvedName } : {}),
      ...(resolvedEmail ? { email: resolvedEmail } : {}),
      ...(resolvedAadhaarMask ? { aadhaarMask: resolvedAadhaarMask } : {}),
      citizenProfile: citizenProfilePayload,
      updatedAt: nowIso(),
      ...safeTopPatch,
    };

    if (ENGINE === "firebase") {
      if (!hasLiveFirebaseUser()) {
        throw new Error(
          "Firebase session is not active. Please sign in again.",
        );
      }
      const userRef = doc(getDb(), `users/${uid}`);
      let firestorePayload = payload;
      try {
        const existingSnap = await getDoc(userRef);
        if (!existingSnap.exists()) {
          firestorePayload = {
            uid,
            role: "citizen",
            createdAt: nowIso(),
            ...payload,
          };
        }
      } catch {
        // Proceed with immutable-safe update payload if pre-read fails
      }

      const [fsResult, sqlResult] = await Promise.allSettled([
        setDoc(userRef, firestorePayload, { merge: true }),
        upsertSqlUserProfile({
          email: resolvedEmail,
          fullName: resolvedName,
          encryptedProfile: citizenProfilePayload,
          aadhaarMask: resolvedAadhaarMask || null,
          digilockerLinked: Boolean(extraPatch?.digilockerLinked),
          eSignHash: extraPatch?.eSign?.signature || null,
          isProfileLocked: Boolean(extraPatch?.isProfileLocked),
        }),
      ]);

      if (sqlResult.status === "rejected") {
        console.warn("Cloudflare D1 profile sync warning:", sqlResult.reason);
      }
      if (fsResult.status === "rejected" && sqlResult.status === "rejected") {
        throw fsResult.reason;
      }
      if (fsResult.status === "rejected") {
        console.warn(
          "Firestore profile write warning (synced via Cloudflare D1):",
          fsResult.reason,
        );
      }
    } else {
      lsSetDoc(`users/${uid}`, { uid, role: "citizen", ...payload });
    }
  },

  /* ---------------- APPLICATIONS ---------------- */

  async listApplications(uid) {
    if (!uid) return [];
    const [fsRows, sqlRes] = await Promise.all([
      listDocuments(`users/${uid}/applications`),
      hasLiveFirebaseUser()
        ? fetchMySqlUserProfile().catch(() => null)
        : Promise.resolve(null),
    ]);
    const byAppKey = new Map();
    for (const r of fsRows) {
      byAppKey.set(r.appId || r.id, r);
    }
    const sqlApps = Array.isArray(sqlRes?.applications)
      ? sqlRes.applications
      : [];
    for (const a of sqlApps) {
      const key = a.app_id || a.id;
      if (key && !byAppKey.has(key)) {
        byAppKey.set(key, {
          id: a.id || a.app_id,
          appId: a.app_id,
          schemeId: a.scheme_id,
          schemeName: a.scheme_name,
          department: a.department,
          status: a.status || "Pending",
          desc: a.remarks || "Application synced in Cloudflare D1 registry.",
          timestamp: a.submitted_at || a.updated_at || nowIso(),
          source: "cloudflare-d1",
        });
      }
    }
    return Array.from(byAppKey.values()).sort(
      (a, b) => tsToMs(b.timestamp) - tsToMs(a.timestamp),
    );
  },

  async createApplication(uid, { schemeId, schemeName, department }) {
    const count = (await listDocuments(`users/${uid}/applications`)).length + 1;
    const app = {
      appId: `APP-2026-${String(1000 + count)}`,
      schemeId,
      schemeName,
      department,
      status: "Pending",
      desc: "Application submitted, awaiting document verification.",
      currentStep: 1,
      totalSteps: 4,
      steps: [
        { label: "Submitted", done: true, at: nowIso() },
        { label: "Document Verification", done: false },
        { label: "Field Review", done: false },
        { label: "Final Approval", done: false },
      ],
      timestamp: nowIso(),
    };
    await addDocument(`users/${uid}/applications`, app);
    if (hasLiveFirebaseUser()) {
      syncSqlCitizenApplication({
        appId: app.appId,
        schemeId: app.schemeId,
        schemeName: app.schemeName,
        department: app.department,
        encryptedPayload: app,
      }).catch(() => {});
    }
    upsertTopApplication(app.appId, {
      ...app,
      citizenUid: uid,
      citizenAppPath: `users/${uid}/applications/${app.appId}`,
    }).catch(() => {});
    appendAuditLogRecord({
      actorUid: uid,
      actorRole: "citizen",
      action: `Submitted application ${app.appId} (${schemeName})`,
      target: "Applications",
      whatChanged: `Created application ${app.appId} under ${department}`,
      severity: "Info",
    }).catch(() => {});
    await backend.logEvent(uid, {
      type: "application-submitted",
      title: "Application submitted",
      body: `${schemeName} — ${app.appId}`,
      tone: "blue",
    });
    return app;
  },

  async withdrawApplication(uid, docId) {
    await deleteDocument(`users/${uid}/applications/${docId}`);
    await backend.logEvent(uid, {
      type: "application-withdrawn",
      title: "Application withdrawn",
      body: "You withdrew this application before final approval.",
      tone: "red",
    });
  },

  /* ---------------- DATA TRANSFER / CONSENT ---------------- */

  async listConsents(uid) {
    return listDocuments(`users/${uid}/consents`);
  },

  async grantConsent(uid, dept, fields) {
    const record = {
      departmentId: dept.id,
      departmentName: dept.name,
      purpose: dept.purpose,
      duration: dept.duration,
      fieldsShared: fields,
      fieldLabels: dept.fieldLabels,
      status: "Authorized",
      grantedAt: nowIso(),
    };
    const id = await addDocument(`users/${uid}/consents`, record);
    await backend.logEvent(uid, {
      type: "consent-granted",
      title: "Consent granted",
      body: `${dept.name} — ${fields.map((f) => dept.fieldLabels?.[f] || f).join(", ")}`,
      tone: "green",
      consentId: id,
    });
    return { id, ...record };
  },

  async revokeConsent(uid, consentId, deptName) {
    await setDocument(`users/${uid}/consents/${consentId}`, {
      status: "Revoked",
      revokedAt: nowIso(),
    });
    await backend.logEvent(uid, {
      type: "consent-revoked",
      title: "Consent revoked",
      body: `${deptName} lost access to your data.`,
      tone: "red",
    });
  },

  /** Transfers a selected data snapshot to a department (the Data Transfer wizard). */
  async transferData(uid, { department, fields, snapshot }) {
    const payload = {
      departmentId: department.id,
      departmentName: department.name,
      fields,
      snapshot,
      status: "Transferred",
    };
    const id = await addDocument(`users/${uid}/transfers`, payload);
    await backend.logEvent(uid, {
      type: "data-transferred",
      title: "Data transfer completed",
      body: `${fields.length} field(s) shared with ${department.name}.`,
      tone: "blue",
    });
    return {
      id,
      ref: `DT-2026-${String(84500 + (await listDocuments(`users/${uid}/transfers`)).length)}`,
      ...payload,
    };
  },

  async listTransfers(uid) {
    return listDocuments(`users/${uid}/transfers`);
  },

  /* ---------------- DOCUMENT VAULT (base64 in-DB — zero external keys) ---------------- */

  async listVaultDocuments(uid) {
    if (!uid) return [];
    const [fsDocs, sqlRes] = await Promise.all([
      listDocuments(`users/${uid}/documents`),
      hasLiveFirebaseUser()
        ? fetchSqlUserDocuments(uid).catch(() => null)
        : Promise.resolve(null),
    ]);
    const byKey = new Map();
    for (const docItem of fsDocs) {
      byKey.set(
        docItem.id || `${docItem.name}::${docItem.docType || ""}`,
        docItem,
      );
    }
    const sqlDocs = Array.isArray(sqlRes?.documents) ? sqlRes.documents : [];
    for (const sd of sqlDocs) {
      const resolvedUrl = sd.file_data_url || sd.object_key_or_url || "";
      const key = sd.id || `${sd.name}::${sd.doc_type || ""}`;
      if (!byKey.has(key)) {
        byKey.set(key, {
          id: sd.id,
          name: sd.name,
          docType: sd.doc_type || "Identity",
          url: resolvedUrl,
          size: sd.size_bytes || null,
          sha256: sd.sha256_checksum || null,
          storage: sd.storage_provider || "cloudflare-d1",
          verified: Boolean(sd.verified),
          uploadedAt: sd.uploaded_at || nowIso(),
        });
      }
    }
    return Array.from(byKey.values());
  },

  async saveVaultDocument(
    uid,
    { name, url, size, docType = "Identity", sha256 = null },
  ) {
    // Keep this record limited to the fields firestore.rules allows for
    // users/{uid}/documents — extra keys (e.g. docType) make the write fail.
    const record = {
      name,
      url,
      size: size || null,
      storage: "cloudflare-d1",
      uploadedAt: nowIso(),
    };
    const id = await addDocument(`users/${uid}/documents`, record);
    if (hasLiveFirebaseUser()) {
      await syncSqlUserDocument({
        id,
        name,
        docType,
        storageProvider: url?.startsWith("data:")
          ? "cloudflare-d1-inline"
          : "firebase-storage",
        url,
        fileDataUrl: url?.startsWith("data:") ? url : null,
        sha256,
        sizeBytes: size || null,
        verified: false,
      }).catch((e) => console.warn("Cloudflare D1 document sync warning:", e));
    }
    await backend.logEvent(uid, {
      type: "document-uploaded",
      title: "Document uploaded",
      body: `${name} was added to your secure vault.`,
      tone: "blue",
    });
    return { id, ...record };
  },

  async deleteVaultDocument(uid, docId, name) {
    await deleteDocument(`users/${uid}/documents/${docId}`);
    let sqlDeleted = true;
    if (hasLiveFirebaseUser()) {
      sqlDeleted = await deleteSqlUserDocument(docId)
        .then(() => true)
        .catch((e) => {
          console.warn("Cloudflare D1 document delete warning:", e);
          return false;
        });
    }
    await backend.logEvent(uid, {
      type: "document-deleted",
      title: "Document removed",
      body: `${name} was removed from your vault.`,
      tone: "red",
    });
    return { sqlDeleted };
  },

  /* ---------------- AUDIT / NOTIFICATIONS ---------------- */

  async logEvent(uid, { type, title, body, tone = "blue" }) {
    const entry = {
      type,
      title,
      body,
      tone,
      read: false,
      status: "Completed",
      createdAt: nowIso(),
    };
    addDocument(`users/${uid}/accessHistory`, entry).catch(() => {});
    return addDocument(`users/${uid}/dataAccessHistory`, entry);
  },

  async listEvents(uid) {
    const rows = await listDocuments(`users/${uid}/dataAccessHistory`);
    return rows.sort((a, b) => tsToMs(b.createdAt) - tsToMs(a.createdAt));
  },

  subscribeEvents(uid, cb) {
    return subscribeCollection(`users/${uid}/dataAccessHistory`, (rows) =>
      cb(rows.sort((a, b) => tsToMs(b.createdAt) - tsToMs(a.createdAt))),
    );
  },

  async markEventRead(uid, eventId, read = true) {
    await setDocument(`users/${uid}/dataAccessHistory/${eventId}`, { read });
  },

  async markAllEventsRead(uid) {
    const rows = await listDocuments(`users/${uid}/dataAccessHistory`);
    await Promise.all(
      rows
        .filter((r) => !r.read)
        .map((r) =>
          setDocument(`users/${uid}/dataAccessHistory/${r.id}`, { read: true }),
        ),
    );
  },

  /* ---------------- OTP (zero-key demo delivery) ----------------
     In Firebase mode this still works: OTP is "delivered" in-app.
     No SMS/email provider keys are needed.                        */

  async sendOtp(uid, channel /* e.g. "+91 98xxx / email" */) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const otp = String(100000 + (arr[0] % 900000));
    await backend.logEvent(uid, {
      type: "otp-sent",
      title: "OTP sent",
      body: `A 6-digit OTP was sent to ${channel} for verification.`,
      tone: "blue",
    });
    return { otp, deliveredTo: channel };
  },

  /* ---------------- AI CHAT SESSIONS (Persisted to User Account) ---------------- */

  async listChatSessions(uid) {
    if (!uid) return [];
    const rows = await listDocuments(`users/${uid}/ai_chats`);
    return rows.sort(
      (a, b) =>
        tsToMs(b.updatedAt || b.createdAt) - tsToMs(a.updatedAt || a.createdAt),
    );
  },

  async getChatSession(uid, sessionId) {
    if (!uid || !sessionId) return null;
    return getDocument(`users/${uid}/ai_chats/${sessionId}`);
  },

  async saveChatSession(uid, session, userEmail = "") {
    if (!uid || !session?.id) return;
    const clean = {
      id: session.id,
      userId: uid,
      userEmail: userEmail || "",
      title: session.title || "New Conversation",
      isPinned: Boolean(session.isPinned),
      createdAt: session.createdAt || nowIso(),
      updatedAt: nowIso(),
      messages: Array.isArray(session.messages)
        ? session.messages.map((m) => {
            const out = {
              id: m.id || `msg-${Date.now()}`,
              role: m.role || "user",
              text: m.text || "",
              timestamp: m.timestamp || "",
            };
            if (m.title) out.title = m.title;
            if (m.isProfileGuide) out.isProfileGuide = true;
            if (m.showInlineForm) out.showInlineForm = true;
            if (m.actionBtn) out.actionBtn = m.actionBtn;
            if (Array.isArray(m.suggestions)) out.suggestions = m.suggestions;
            if (Array.isArray(m.attachments)) {
              out.attachments = m.attachments.map((a) => ({
                id: a.id || `att-${Date.now()}`,
                name: a.name || "Attachment",
                size: a.size || "",
                type: a.type || "doc",
              }));
            }
            return out;
          })
        : [],
    };
    await setDocument(`users/${uid}/ai_chats/${session.id}`, clean);
    return clean;
  },

  async deleteChatSession(uid, sessionId) {
    if (!uid || !sessionId) return;
    await deleteDocument(`users/${uid}/ai_chats/${sessionId}`);
  },

  async clearAllChatSessions(uid) {
    if (!uid) return;
    const rows = await listDocuments(`users/${uid}/ai_chats`);
    await Promise.all(
      rows.map((r) => deleteDocument(`users/${uid}/ai_chats/${r.id}`)),
    );
  },

  subscribeChatSessions(uid, cb) {
    if (!uid) {
      cb([]);
      return () => {};
    }
    return subscribeCollection(`users/${uid}/ai_chats`, (rows) => {
      const sorted = (rows || []).sort(
        (a, b) =>
          tsToMs(b.updatedAt || b.createdAt) -
          tsToMs(a.updatedAt || a.createdAt),
      );
      cb(sorted);
    });
  },

  async getActiveChatSessionId(uid) {
    if (!uid) return null;
    const meta = await getDocument(`users/${uid}/ai_meta/activeSession`);
    return meta?.activeSessionId || null;
  },

  async setActiveChatSessionId(uid, sessionId) {
    if (!uid) return;
    await setDocument(`users/${uid}/ai_meta/activeSession`, {
      activeSessionId: sessionId,
      updatedAt: nowIso(),
    });
  },

  /* ---------------- ADMIN & OFFICER FULL CITIZEN AGGREGATION ---------------- */

  /**
   * Aggregates ALL citizen records (decrypted for authorized Admins & Officers)
   * across Firestore and local storage so every user's data is visible.
   */
  async listAllCitizensData() {
    const byUid = new Map();

    const ensureEntry = (uid) => {
      if (!byUid.has(uid)) {
        byUid.set(uid, {
          uid,
          userDoc: null,
          citizenProfile: null,
          applications: [],
          consents: [],
          transfers: [],
          documents: [],
          auditEvents: [],
          source: "local",
        });
      }
      return byUid.get(uid);
    };

    // 1. Collect local store entries (always available, includes Aadhaar/DigiLocker & offline)
    const localDb = readStore();
    for (const [path, val] of Object.entries(localDb)) {
      const parts = path.split("/");
      if (parts[0] !== "users" || !parts[1]) continue;
      const uid = parts[1];
      const entry = ensureEntry(uid);
      if (parts.length === 2) {
        entry.userDoc = { ...(entry.userDoc || {}), ...val };
      } else if (parts.length === 4) {
        const sub = parts[2];
        const docId = parts[3];
        const item = { id: docId, uid, ...val };
        if (sub === "applications") entry.applications.push(item);
        else if (sub === "consents") entry.consents.push(item);
        else if (sub === "transfers") entry.transfers.push(item);
        else if (sub === "documents") entry.documents.push(item);
        else if (sub === "dataAccessHistory" || sub === "accessHistory")
          entry.auditEvents.push(item);
      }
    }

    // Also include local registered accounts without a profile doc yet
    const localUsers = readLocalUsers();
    for (const rec of Object.values(localUsers)) {
      if (!rec?.uid) continue;
      const entry = ensureEntry(rec.uid);
      if (!entry.userDoc) {
        entry.userDoc = {
          uid: rec.uid,
          name: rec.name,
          email: rec.email,
          role: "citizen",
          createdAt: rec.createdAt,
        };
      }
    }

    // 2. Merge live Firestore users & subcollections when authenticated as Admin/Officer
    if (ENGINE === "firebase" && getFbAuth()?.currentUser) {
      try {
        const usersSnap = await getDocs(collection(getDb(), "users"));
        usersSnap.forEach((d) => {
          const data = d.data();
          if (data.role === "admin" || data.role === "officer") return;
          const entry = ensureEntry(d.id);
          entry.userDoc = { ...(entry.userDoc || {}), uid: d.id, ...data };
          entry.source = "firestore";
        });

        const loadGroup = async (groupName, targetProp) => {
          try {
            const snap = await getDocs(collectionGroup(getDb(), groupName));
            snap.forEach((d) => {
              const segments = d.ref.path.split("/");
              const uid = segments[1];
              if (!uid) return;
              const entry = ensureEntry(uid);
              const existingIds = new Set(entry[targetProp].map((x) => x.id));
              if (!existingIds.has(d.id)) {
                entry[targetProp].push({
                  id: d.id,
                  uid,
                  ...d.data(),
                  _firestorePath: d.ref.path,
                });
              }
            });
          } catch {
            // Non-privileged callers won't have collectionGroup read access; ignore cleanly
          }
        };

        await Promise.all([
          loadGroup("applications", "applications"),
          loadGroup("consents", "consents"),
          loadGroup("transfers", "transfers"),
          loadGroup("documents", "documents"),
          loadGroup("dataAccessHistory", "auditEvents"),
          loadGroup("accessHistory", "auditEvents"),
        ]);
      } catch (err) {
        console.warn(
          "Firestore full citizen aggregation notice:",
          err?.message || err,
        );
      }
    }

    // 3. Decrypt profiles and applications for authorized Admin / Officer inspection
    const results = [];
    for (const [uid, entry] of byUid.entries()) {
      const rawDoc = entry.userDoc || {};
      if (rawDoc.role === "admin" || rawDoc.role === "officer") continue;

      let decryptedProfile = null;
      if (rawDoc.citizenProfile) {
        try {
          decryptedProfile = await decryptProfile(rawDoc.citizenProfile, uid);
        } catch {
          decryptedProfile = rawDoc.citizenProfile;
        }
      }

      const decryptedApps = await Promise.all(
        entry.applications.map(async (app) => {
          try {
            return await decryptApplication(app, uid);
          } catch {
            return app;
          }
        }),
      );

      const basic = decryptedProfile?.basic || rawDoc.personalDetails || {};
      const identity =
        decryptedProfile?.identity || rawDoc.identityDetails || {};
      const address =
        decryptedProfile?.address?.current ||
        decryptedProfile?.address ||
        rawDoc.contactDetails ||
        {};

      const fullName =
        basic.fullName ||
        `${basic.firstName || ""} ${basic.lastName || ""}`.trim() ||
        rawDoc.name ||
        rawDoc.displayName ||
        rawDoc.email?.split("@")[0] ||
        "Citizen";

      const dobStr = basic.dob || "";
      let computedAge = "—";
      if (dobStr) {
        const year = new Date(dobStr).getFullYear();
        if (!Number.isNaN(year) && year > 1900) {
          computedAge = Math.max(1, new Date().getFullYear() - year);
        }
      }

      results.push({
        id: uid,
        uid,
        name: fullName,
        email: basic.email || rawDoc.email || "—",
        mobile: basic.mobile || rawDoc.contactDetails?.phoneNumber || "—",
        aadhaarMask: maskAadhaar(
          identity.docNumber || identity.aadhaarNumber || rawDoc.aadhaarMask,
        ),
        age: computedAge,
        district:
          [address.district, address.state].filter(Boolean).join(", ") ||
          "Registered Citizen",
        status:
          identity.verified || rawDoc.authMethod?.includes("OTP")
            ? "Verified"
            : "Pending",
        lifeCert:
          rawDoc.authMethod ||
          (entry.source === "firestore" ? "Cloud Synced" : "Local Registry"),
        authMethod: rawDoc.authMethod || "Email / Password",
        source: entry.source,
        userDoc: rawDoc,
        citizenProfile: decryptedProfile,
        applications: decryptedApps,
        consents: entry.consents,
        transfers: entry.transfers,
        documents: entry.documents,
        auditEvents: entry.auditEvents.sort(
          (a, b) => tsToMs(b.createdAt) - tsToMs(a.createdAt),
        ),
        hashDigest: await sha256Hex(`${uid}|${fullName}`),
      });
    }

    return results;
  },

  async updateCitizenApplicationStatus(uid, docId, status, remarks) {
    if (!uid || !docId) return;
    const patch = {
      status,
      ...(remarks !== undefined ? { desc: remarks, remarks } : {}),
      updatedAt: nowIso(),
    };
    if (ENGINE !== "firebase") {
      lsSetDoc(`users/${uid}/applications/${docId}`, patch);
    }
    if (ENGINE === "firebase" && getFbAuth()?.currentUser) {
      try {
        await setDoc(
          doc(getDb(), `users/${uid}/applications/${docId}`),
          patch,
          { merge: true },
        );
        await upsertTopApplication(docId, {
          citizenUid: uid,
          citizenAppPath: `users/${uid}/applications/${docId}`,
          status,
          remarks,
          updatedAt: patch.updatedAt,
        }).catch(() => {});
      } catch (e) {
        console.warn(
          "Firestore application status update notice:",
          e?.message || e,
        );
      }
    }
  },

  /* ---------------- DATA EXPORT / DELETE (DPDP rights) ---------------- */

  async exportMyData(uid) {
    const [doc, apps, events, consents, transfers, docs, chats] =
      await Promise.all([
        backend.getUserDoc(uid),
        backend.listApplications(uid),
        backend.listEvents(uid),
        backend.listConsents(uid),
        backend.listTransfers(uid),
        backend.listVaultDocuments(uid),
        backend.listChatSessions(uid),
      ]);
    const decryptedDoc = doc?.citizenProfile
      ? {
          ...doc,
          citizenProfile: await decryptProfile(doc.citizenProfile, uid),
        }
      : doc;
    return {
      exportedAt: nowIso(),
      engine: ENGINE,
      profile: decryptedDoc,
      applications: apps,
      auditEvents: events,
      consents,
      transfers,
      documents: docs,
      aiChats: chats,
    };
  },

  async deleteMyData(uid) {
    const prefixes = [
      "applications",
      "dataAccessHistory",
      "consents",
      "transfers",
      "documents",
      "ai_chats",
      "ai_meta",
    ];
    for (const p of prefixes) {
      const rows = await listDocuments(`users/${uid}/${p}`);
      await Promise.all(
        rows.map((r) => deleteDocument(`users/${uid}/${p}/${r.id}`)),
      );
    }
    await deleteDocument(`users/${uid}`);
    if (ENGINE === "local") {
      // also remove the account record
      const users = readLocalUsers();
      const key = currentLocalUser?.email?.toLowerCase();
      if (key) delete users[key];
      writeLocalUsers(users);
      await backend.signOut();
    }
  },
};

export default backend;
