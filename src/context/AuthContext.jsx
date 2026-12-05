import { createContext, useState, useEffect, useCallback, useRef } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from "firebase/auth";
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

export const AuthContext = createContext();

const ROLE_STORAGE_KEY = "praaman_login_role";
const ROLE_CACHE_KEY = "praaman_role_cache_v1";
const ROLE_CACHE_TTL_MS = 5 * 60 * 1000; // stale-while-revalidate window
const ACTIVE_PORTAL_ROLE_KEY = "praaman_active_portal_role_v1";
const VERIFIED_SESSION_KEY = "praaman_verified_session";
const PRIV_MFA_KEY = "praaman_privileged_mfa_v1";
const LAST_ACTIVE_KEY = "praaman_last_active_at";
const REMEMBER_ME_KEY = "praaman_remember_me";

const ROLE_RANK = { citizen: 1, officer: 2, admin: 3 };

export function capSelectedRole(requested, authoritative) {
  const req =
    requested === "admin" || requested === "officer" ? requested : "citizen";
  const authR =
    authoritative === "admin" || authoritative === "officer"
      ? authoritative
      : "citizen";
  return ROLE_RANK[req] <= ROLE_RANK[authR] ? req : authR;
}

const readCachedRole = (uid) => {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(ROLE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.uid !== uid) return null;
    if (Date.now() - parsed.at > ROLE_CACHE_TTL_MS) return null;
    const r = parsed.authoritativeRole;
    return r === "admin" || r === "officer" ? r : "citizen";
  } catch {
    return null;
  }
};

const writeCachedRole = (uid, authoritativeRole) => {
  try {
    if (!uid) return;
    localStorage.setItem(
      ROLE_CACHE_KEY,
      JSON.stringify({ uid, authoritativeRole, at: Date.now() }),
    );
  } catch {}
};

const readActivePortalRole = (uid) => {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(ACTIVE_PORTAL_ROLE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed?.uid === uid &&
      (parsed.portalRole === "citizen" ||
        parsed.portalRole === "officer" ||
        parsed.portalRole === "admin")
    ) {
      return parsed.portalRole;
    }
    return null;
  } catch {
    return null;
  }
};

const writeActivePortalRole = (uid, portalRole) => {
  try {
    if (!uid || !portalRole) {
      localStorage.removeItem(ACTIVE_PORTAL_ROLE_KEY);
    } else {
      localStorage.setItem(
        ACTIVE_PORTAL_ROLE_KEY,
        JSON.stringify({ uid, portalRole, updatedAt: Date.now() }),
      );
    }
  } catch {}
};

// Verified root custodian allowlist matching firestore.rules
const VERIFIED_ADMIN_EMAILS = new Set([
  "bhushankolte20@gmail.com",
  "thatskyie7@gmail.com",
]);

// Purge any legacy demo session artifacts unconditionally
try {
  localStorage.removeItem("praaman_demo_session");
  sessionStorage.removeItem(ACTIVE_PORTAL_ROLE_KEY);
  sessionStorage.removeItem(PRIV_MFA_KEY);
} catch {}

const readVerifiedSession = () => {
  try {
    const raw = localStorage.getItem(VERIFIED_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const readPrivilegedMfa = (uid) => {
  if (!uid) return false;
  try {
    const raw = localStorage.getItem(PRIV_MFA_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return parsed?.uid === uid && parsed?.verified === true;
  } catch {
    return false;
  }
};

const ROLE_META = {
  citizen: {
    designation: "Verified Resident · Aadhaar e-KYC",
    department: "Citizen Identity Registry",
    badgeId: "PRM-CIT",
  },
  officer: {
    designation: "Department Verifying Officer",
    department: "Ministry Verification Workbench",
    badgeId: "OFF-DEPT",
  },
  admin: {
    designation: "Root Custodian · Control Plane",
    department: "National Identity Middleware Control Plane",
    badgeId: "ADM-ROOT",
  },
};

/**
 * Authoritative server-backed role resolution.
 * Never trusts client-chosen tabs or unverified storage overrides.
 */
async function resolveAuthoritativeRole(fbUser) {
  if (!fbUser || fbUser.isAnonymous) return "citizen";

  // 1. Check server-signed Firebase Auth Custom Claims
  try {
    const tokenResult = await fbUser.getIdTokenResult();
    const claims = tokenResult?.claims || {};
    if (claims.admin === true || claims.role === "admin") return "admin";
    if (claims.officer === true || claims.role === "officer") return "officer";
  } catch {
    // Continue to verified email & Firestore user doc check
  }

  // 2. Check verified custodian email allowlist (matches firestore.rules isAdmin)
  const emailLower = (fbUser.email || "").toLowerCase();
  if (fbUser.emailVerified && VERIFIED_ADMIN_EMAILS.has(emailLower)) {
    return "admin";
  }

  // 3. Check authoritative admins/{uid}, officers/{uid}, and users/{uid} docs.
  //    Fired in PARALLEL: one round-trip instead of three sequential ones.
  const [adminRes, officerRes, userRes] = await Promise.allSettled([
    getDoc(doc(db, "admins", fbUser.uid)),
    getDoc(doc(db, "officers", fbUser.uid)),
    getDoc(doc(db, "users", fbUser.uid)),
  ]);

  const notSuspended = (snap) =>
    snap.data()?.accountStatus !== "Suspended" &&
    snap.data()?.status !== "Suspended";

  if (
    adminRes.status === "fulfilled" &&
    adminRes.value.exists() &&
    notSuspended(adminRes.value)
  ) {
    return "admin";
  }

  if (
    officerRes.status === "fulfilled" &&
    officerRes.value.exists() &&
    notSuspended(officerRes.value)
  ) {
    return "officer";
  }

  if (userRes.status === "fulfilled" && userRes.value.exists()) {
    const docRole = userRes.value.data()?.role;
    if (docRole === "admin") return "admin";
    if (docRole === "officer") return "officer";
  }

  return "citizen";
}

export function AuthProvider({ children }) {
  const [role, setRoleState] = useState("citizen");
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [verifiedRole, setVerifiedRole] = useState(null); // { uid, role, authoritativeRole }
  const [verifiedSession, setVerifiedSession] = useState(readVerifiedSession);
  const [mfaVerifiedForUid, setMfaVerifiedForUid] = useState(null);
  const [loading, setLoading] = useState(true);
  const pendingPortalRoleRef = useRef(null);

  useEffect(() => {
    let unsubscribeDoc = null;
    let active = true;

    try {
      const shouldRemember = localStorage.getItem(REMEMBER_ME_KEY) !== "false";
      setPersistence(
        auth,
        shouldRemember ? browserLocalPersistence : browserSessionPersistence,
      ).catch(() => {});
    } catch {}

    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      // The session itself is known synchronously — stop gating the UI right away.
      // Role resolution continues in the background and corrects state when it lands.
      if (active) setLoading(false);

      if (currentUser) {
        const nextUser = {
          uid: currentUser.uid,
          email: currentUser.email,
          emailVerified: Boolean(currentUser.emailVerified),
          name:
            currentUser.displayName ||
            currentUser.email?.split("@")[0] ||
            "User",
          photoURL: currentUser.photoURL,
          isAnonymous: Boolean(currentUser.isAnonymous),
        };
        setFirebaseUser(nextUser);
        setMfaVerifiedForUid(
          readPrivilegedMfa(currentUser.uid) ? currentUser.uid : null,
        );

        // Instant paint: hydrate the last-known authoritative role from the cache.
        // Never grants elevation beyond what the server last reported, and the
        // fresh resolve below overwrites it within milliseconds.
        const cachedRole = readCachedRole(currentUser.uid);
        if (cachedRole) {
          const chosenNow =
            pendingPortalRoleRef.current ||
            readActivePortalRole(currentUser.uid);
          const effNow = chosenNow
            ? capSelectedRole(chosenNow, cachedRole)
            : cachedRole;
          setVerifiedRole({
            uid: currentUser.uid,
            role: effNow,
            authoritativeRole: cachedRole,
          });
          setRoleState(effNow);
        }

        resolveAuthoritativeRole(currentUser)
          .then((resolved) => {
            if (!active) return;
            writeCachedRole(currentUser.uid, resolved);
            const chosen =
              pendingPortalRoleRef.current ||
              readActivePortalRole(currentUser.uid);
            const effective = chosen
              ? capSelectedRole(chosen, resolved)
              : resolved;
            writeActivePortalRole(currentUser.uid, effective);
            setVerifiedRole({
              uid: currentUser.uid,
              role: effective,
              authoritativeRole: resolved,
            });
            setRoleState(effective);
          })
          .catch(() => {
            // Offline / restricted: keep the cached (least-privilege-capped) role
          });

        unsubscribeDoc = onSnapshot(
          doc(db, "users", currentUser.uid),
          (docSnap) => {
            if (docSnap.exists()) {
              const data = docSnap.data();
              setFirebaseUser((prev) => {
                if (!prev) return prev;
                return {
                  ...prev,
                  photoURL: data.documents?.photo?.url || currentUser.photoURL,
                };
              });
              if (data.role === "officer" || data.role === "admin") {
                setVerifiedRole((prev) => {
                  const chosen =
                    pendingPortalRoleRef.current ||
                    readActivePortalRole(currentUser.uid);
                  const nextAuth =
                    prev?.authoritativeRole === "admin" ? "admin" : data.role;
                  const nextEffective = chosen
                    ? capSelectedRole(chosen, nextAuth)
                    : nextAuth;
                  return {
                    uid: currentUser.uid,
                    role: nextEffective,
                    authoritativeRole: nextAuth,
                  };
                });
              }
            }
          },
          () => {
            // Firestore listener fallback if offline/rules restricted
          },
        );
      } else {
        setFirebaseUser(null);
        setVerifiedRole(null);
        setMfaVerifiedForUid(null);
        if (unsubscribeDoc) {
          unsubscribeDoc();
          unsubscribeDoc = null;
        }
      }
    });

    return () => {
      active = false;
      unsubscribeAuth();
      if (unsubscribeDoc) unsubscribeDoc();
    };
  }, []);

  const setRole = useCallback(
    (nextRole) => {
      const valid =
        nextRole === "officer" || nextRole === "admin" ? nextRole : "citizen";
      // Never allow client-side role elevation on any authenticated session
      if (firebaseUser || verifiedSession) {
        return;
      }
      setRoleState(valid);
      try {
        localStorage.setItem(ROLE_STORAGE_KEY, valid);
      } catch {}
    },
    [firebaseUser, verifiedSession],
  );

  const login = async (
    email,
    password,
    requestedRole = "citizen",
    options = {},
  ) => {
    const targetRole =
      requestedRole === "officer" || requestedRole === "admin"
        ? requestedRole
        : "citizen";
    const remember = options.rememberMe !== false;
    pendingPortalRoleRef.current = targetRole;
    let cred;
    try {
      try {
        localStorage.setItem(REMEMBER_ME_KEY, remember ? "true" : "false");
      } catch {}
      await setPersistence(
        auth,
        remember ? browserLocalPersistence : browserSessionPersistence,
      ).catch(() => {});
      cred = await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      pendingPortalRoleRef.current = null;
      throw err;
    }
    const authoritativeRole = await resolveAuthoritativeRole(cred.user);

    // Strictly enforce departmental access boundary on privileged portals
    if (targetRole === "admin" && authoritativeRole !== "admin") {
      pendingPortalRoleRef.current = null;
      await firebaseSignOut(auth);
      throw new Error(
        "Access Denied: This account is not authorized for the Root Admin Control Plane.",
      );
    }
    if (
      targetRole === "officer" &&
      authoritativeRole !== "officer" &&
      authoritativeRole !== "admin"
    ) {
      pendingPortalRoleRef.current = null;
      await firebaseSignOut(auth);
      throw new Error(
        "Access Denied: This account is not an approved Department Officer. Submit an onboarding request for Admin approval.",
      );
    }

    const effective = capSelectedRole(targetRole, authoritativeRole);
    writeActivePortalRole(cred.user.uid, effective);
    pendingPortalRoleRef.current = null;
    setVerifiedRole({ uid: cred.user.uid, role: effective, authoritativeRole });
    setRoleState(effective);
    try {
      localStorage.setItem(ROLE_STORAGE_KEY, effective);
      localStorage.removeItem(VERIFIED_SESSION_KEY);
      localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
    } catch {}
    setVerifiedSession(null);
    return cred;
  };

  const register = async (
    email,
    password,
    requestedRole = "citizen",
    extra = {},
  ) => {
    const targetRole =
      requestedRole === "officer" || requestedRole === "admin"
        ? requestedRole
        : "citizen";

    if (targetRole === "admin") {
      throw new Error(
        "Security Policy: Administrator accounts cannot be self-registered. Provisioning requires a Root Custodian.",
      );
    }

    try {
      localStorage.setItem(REMEMBER_ME_KEY, "true");
    } catch {}
    await setPersistence(auth, browserLocalPersistence).catch(() => {});

    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const displayName = (extra.name || email.split("@")[0] || "User").trim();
    await updateProfile(cred.user, { displayName });

    // Create base citizen user doc (firestore.rules enforces role == 'citizen' for self-creation)
    try {
      await setDoc(
        doc(db, "users", cred.user.uid),
        {
          uid: cred.user.uid,
          email: email.toLowerCase(),
          name: displayName,
          displayName,
          role: "citizen",
          authMethod: extra.authMethod || "Email & Password",
          profile: {
            fullName: displayName,
            email: email.toLowerCase(),
            authMethod: extra.authMethod || "Email & Password",
            createdAt: new Date().toISOString(),
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );
    } catch {
      // Non-blocking if offline
    }

    // Officer onboarding requests go to Admin approval queue — NEVER immediate access
    if (targetRole === "officer") {
      try {
        const reqId = `OFF-APP-${Date.now().toString().slice(-4)}`;
        await setDoc(doc(db, "officer_onboarding", reqId), {
          uid: cred.user.uid,
          officerId: reqId,
          name: displayName,
          email: email.toLowerCase(),
          department: extra.deptCode || "Department Verification Cell",
          roleRequested: "Department Officer",
          status: "Pending Verification",
          createdAt: new Date().toISOString(),
        });
      } catch {
        // Handled cleanly in local onboarding queue by caller as well
      }
      await firebaseSignOut(auth);
      return {
        pendingOfficerApproval: true,
        email: email.toLowerCase(),
        name: displayName,
      };
    }

    setVerifiedRole({
      uid: cred.user.uid,
      role: "citizen",
      authoritativeRole: "citizen",
    });
    setRoleState("citizen");
    writeActivePortalRole(cred.user.uid, "citizen");
    try {
      localStorage.setItem(ROLE_STORAGE_KEY, "citizen");
      localStorage.removeItem(VERIFIED_SESSION_KEY);
      localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
    } catch {}
    setVerifiedSession(null);
    return cred;
  };

  const completeVerifiedCitizenLogin = useCallback((overrides = {}) => {
    const emailClean = (overrides.email || "").trim().toLowerCase();
    const fallbackSlug = emailClean
      ? emailClean.replace(/[^a-z0-9]/g, "").slice(0, 16)
      : "citizen";
    const sessionUser = {
      uid: overrides.uid || `cit-${fallbackSlug}`,
      name:
        overrides.name?.trim() ||
        emailClean.split("@")[0] ||
        "Verified Citizen",
      email: emailClean || "",
      role: "citizen",
      designation: overrides.designation || "Verified Resident · Live e-KYC",
      department: "Citizen Identity Registry",
      badgeId: overrides.badgeId || "PRM-EKYC-LIVE",
      authMethod: overrides.authMethod || "Live e-KYC OTP",
      aadhaarMask: overrides.aadhaarMask || undefined,
      eSign: overrides.eSign || undefined,
      verifiedAuth: true,
      signedInAt: new Date().toISOString(),
    };
    if (overrides.uid) {
      writeActivePortalRole(overrides.uid, "citizen");
      setVerifiedRole({
        uid: overrides.uid,
        role: "citizen",
        authoritativeRole: "citizen",
      });
    }
    setRoleState("citizen");
    setVerifiedSession(sessionUser);
    try {
      localStorage.setItem(REMEMBER_ME_KEY, "true");
      localStorage.setItem(ROLE_STORAGE_KEY, "citizen");
      localStorage.setItem(VERIFIED_SESSION_KEY, JSON.stringify(sessionUser));
      localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
    } catch {}
    return sessionUser;
  }, []);

  const markPrivilegedMfaVerified = useCallback((uid) => {
    if (!uid) return;
    setMfaVerifiedForUid(uid);
    try {
      localStorage.setItem(
        PRIV_MFA_KEY,
        JSON.stringify({ uid, verified: true, at: Date.now() }),
      );
      localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
    } catch {}
  }, []);

  const clearPrivilegedMfa = useCallback(() => {
    setMfaVerifiedForUid(null);
    try {
      localStorage.removeItem(PRIV_MFA_KEY);
      sessionStorage.removeItem(PRIV_MFA_KEY);
    } catch {}
  }, []);

  const logout = async () => {
    pendingPortalRoleRef.current = null;
    try {
      localStorage.removeItem(ROLE_STORAGE_KEY);
      localStorage.removeItem("praaman_demo_session");
      localStorage.removeItem(VERIFIED_SESSION_KEY);
      localStorage.removeItem(LAST_ACTIVE_KEY);
      localStorage.removeItem(PRIV_MFA_KEY);
      localStorage.removeItem(ACTIVE_PORTAL_ROLE_KEY);
      localStorage.removeItem(REMEMBER_ME_KEY);
      localStorage.removeItem(ROLE_CACHE_KEY);
      sessionStorage.removeItem(PRIV_MFA_KEY);
      sessionStorage.removeItem(ACTIVE_PORTAL_ROLE_KEY);
    } catch {}
    setRoleState("citizen");
    setVerifiedSession(null);
    setVerifiedRole(null);
    setMfaVerifiedForUid(null);
    if (auth.currentUser) {
      return firebaseSignOut(auth);
    }
    return Promise.resolve();
  };

  const activeBaseUser = firebaseUser
    ? {
        ...(verifiedSession &&
        (verifiedSession.uid === firebaseUser.uid || !firebaseUser.email)
          ? verifiedSession
          : {}),
        ...firebaseUser,
        email: firebaseUser.email || verifiedSession?.email || "",
        name: firebaseUser.name || verifiedSession?.name || "User",
      }
    : verifiedSession || null;

  const effectiveRole = firebaseUser
    ? firebaseUser.isAnonymous
      ? "citizen"
      : verifiedRole?.uid === firebaseUser.uid
        ? verifiedRole.role
        : "citizen"
    : verifiedSession
      ? "citizen"
      : role;

  const user = activeBaseUser
    ? {
        ...activeBaseUser,
        role: effectiveRole,
        designation:
          activeBaseUser.designation || ROLE_META[effectiveRole]?.designation,
        department:
          activeBaseUser.department || ROLE_META[effectiveRole]?.department,
        badgeId: activeBaseUser.badgeId || ROLE_META[effectiveRole]?.badgeId,
      }
    : null;
  const isLoggedIn = Boolean(user);
  const isPrivilegedMfaVerified = Boolean(
    user?.uid && mfaVerifiedForUid === user.uid,
  );

  return (
    <AuthContext.Provider
      value={{
        isLoggedIn,
        user,
        role: user?.role || role,
        setRole,
        login,
        register,
        completeVerifiedCitizenLogin,
        markPrivilegedMfaVerified,
        clearPrivilegedMfa,
        isPrivilegedMfaVerified,
        logout,
        loading,
      }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
}
