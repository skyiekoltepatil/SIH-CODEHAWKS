import { createContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

export const AuthContext = createContext();

const ROLE_STORAGE_KEY = 'praaman_login_role';
const ACTIVE_PORTAL_ROLE_KEY = 'praaman_active_portal_role_v1';
const DEMO_SESSION_KEY = 'praaman_demo_session';
const VERIFIED_SESSION_KEY = 'praaman_verified_session';
const PRIV_MFA_KEY = 'praaman_privileged_mfa_v1';
const LAST_ACTIVE_KEY = 'praaman_last_active_at';

const ROLE_RANK = { citizen: 1, officer: 2, admin: 3 };

export function capSelectedRole(requested, authoritative) {
  const req = requested === 'admin' || requested === 'officer' ? requested : 'citizen';
  const authR = authoritative === 'admin' || authoritative === 'officer' ? authoritative : 'citizen';
  return ROLE_RANK[req] <= ROLE_RANK[authR] ? req : authR;
}

const readActivePortalRole = (uid) => {
  if (!uid) return null;
  try {
    const raw = sessionStorage.getItem(ACTIVE_PORTAL_ROLE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed?.uid === uid &&
      (parsed.portalRole === 'citizen' ||
        parsed.portalRole === 'officer' ||
        parsed.portalRole === 'admin')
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
      sessionStorage.removeItem(ACTIVE_PORTAL_ROLE_KEY);
    } else {
      sessionStorage.setItem(
        ACTIVE_PORTAL_ROLE_KEY,
        JSON.stringify({ uid, portalRole, updatedAt: Date.now() })
      );
    }
  } catch {}
};

// Strictly opt-in via env flag (never silently bypass auth in dev or prod)
export const DEMO_ACCESS_ENABLED = import.meta.env.VITE_ENABLE_DEMO_ACCESS === 'true';

// Verified root custodian allowlist matching firestore.rules
const VERIFIED_ADMIN_EMAILS = new Set([
  'bhushankolte20@gmail.com',
  'thatskyie7@gmail.com',
]);

const readDemoSession = () => {
  if (!DEMO_ACCESS_ENABLED) {
    try {
      localStorage.removeItem(DEMO_SESSION_KEY);
    } catch {}
    return null;
  }
  try {
    const raw = localStorage.getItem(DEMO_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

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
    const raw = sessionStorage.getItem(PRIV_MFA_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return parsed?.uid === uid && parsed?.verified === true;
  } catch {
    return false;
  }
};

export const ROLE_PRESETS = {
  citizen: {
    uid: 'citizen-demo-001',
    name: 'Bhushan Dinesh Kolte',
    email: 'bhushan.kolte@citizen.gov.in',
    role: 'citizen',
    designation: 'Verified Resident · Aadhaar e-KYC',
    department: 'Citizen Identity Registry',
    badgeId: 'PRM-CIT-8941',
  },
  officer: {
    uid: 'officer-meity-104',
    name: 'Shri Rajeshwar Kulkarni',
    email: 'r.kulkarni@meity.gov.in',
    role: 'officer',
    designation: 'Senior Verification Officer',
    department: 'Ministry of Electronics & IT · DBT Cell',
    badgeId: 'OFF-MEITY-2048',
  },
  admin: {
    uid: 'admin-root-001',
    name: 'Ananya Deshmukh',
    email: 'root.security@praaman.gov.in',
    role: 'admin',
    designation: 'Chief Systems Architect & KMS Custodian',
    department: 'National Identity Middleware Control Plane',
    badgeId: 'ADM-ROOT-0001',
  },
};

/**
 * Authoritative server-backed role resolution.
 * Never trusts client-chosen tabs or sessionStorage overrides.
 */
async function resolveAuthoritativeRole(fbUser) {
  if (!fbUser || fbUser.isAnonymous) return 'citizen';

  // 1. Check server-signed Firebase Auth Custom Claims
  try {
    const tokenResult = await fbUser.getIdTokenResult();
    const claims = tokenResult?.claims || {};
    if (claims.admin === true || claims.role === 'admin') return 'admin';
    if (claims.officer === true || claims.role === 'officer') return 'officer';
  } catch {
    // Continue to verified email & Firestore user doc check
  }

  // 2. Check verified custodian email allowlist (matches firestore.rules isAdmin)
  const emailLower = (fbUser.email || '').toLowerCase();
  if (fbUser.emailVerified && VERIFIED_ADMIN_EMAILS.has(emailLower)) {
    return 'admin';
  }

  // 3. Check authoritative admins/{uid}, officers/{uid}, and users/{uid} docs
  try {
    const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
    if (
      adminSnap.exists() &&
      adminSnap.data()?.accountStatus !== 'Suspended' &&
      adminSnap.data()?.status !== 'Suspended'
    ) {
      return 'admin';
    }
  } catch {
    // Offline or restricted read continues down role chain
  }

  try {
    const officerSnap = await getDoc(doc(db, 'officers', fbUser.uid));
    if (
      officerSnap.exists() &&
      officerSnap.data()?.accountStatus !== 'Suspended' &&
      officerSnap.data()?.status !== 'Suspended'
    ) {
      return 'officer';
    }
  } catch {
    // Offline or restricted read continues down role chain
  }

  try {
    const snap = await getDoc(doc(db, 'users', fbUser.uid));
    if (snap.exists()) {
      const docRole = snap.data()?.role;
      if (docRole === 'admin') return 'admin';
      if (docRole === 'officer') return 'officer';
    }
  } catch {
    // Offline or restricted read defaults safely to least privilege
  }

  return 'citizen';
}

export function AuthProvider({ children }) {
  // Always start unauthenticated state on citizen (never leak a prior Admin tab)
  const [role, setRoleState] = useState('citizen');
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [verifiedRole, setVerifiedRole] = useState(null); // { uid, role, authoritativeRole }
  const [demoSession, setDemoSession] = useState(readDemoSession);
  const [verifiedSession, setVerifiedSession] = useState(readVerifiedSession);
  const [mfaVerifiedForUid, setMfaVerifiedForUid] = useState(null);
  const [loading, setLoading] = useState(true);
  const pendingPortalRoleRef = useRef(null);

  useEffect(() => {
    let unsubscribeDoc = null;
    let active = true;

    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        const nextUser = {
          uid: currentUser.uid,
          email: currentUser.email,
          emailVerified: Boolean(currentUser.emailVerified),
          name: currentUser.displayName || currentUser.email?.split('@')[0] || 'User',
          photoURL: currentUser.photoURL,
          isAnonymous: Boolean(currentUser.isAnonymous),
        };
        setFirebaseUser(nextUser);
        setMfaVerifiedForUid(readPrivilegedMfa(currentUser.uid) ? currentUser.uid : null);

        const resolved = await resolveAuthoritativeRole(currentUser);
        if (active) {
          const chosen = pendingPortalRoleRef.current || readActivePortalRole(currentUser.uid);
          const effective = chosen ? capSelectedRole(chosen, resolved) : resolved;
          setVerifiedRole({ uid: currentUser.uid, role: effective, authoritativeRole: resolved });
          setRoleState(effective);
        }

        unsubscribeDoc = onSnapshot(
          doc(db, 'users', currentUser.uid),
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
              if (data.role === 'officer' || data.role === 'admin') {
                setVerifiedRole((prev) => {
                  const chosen = pendingPortalRoleRef.current || readActivePortalRole(currentUser.uid);
                  const nextAuth = prev?.authoritativeRole === 'admin' ? 'admin' : data.role;
                  const nextEffective = chosen ? capSelectedRole(chosen, nextAuth) : nextAuth;
                  return { uid: currentUser.uid, role: nextEffective, authoritativeRole: nextAuth };
                });
              }
            }
          },
          () => {
            // Firestore listener fallback if offline/rules restricted
          }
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
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      unsubscribeAuth();
      if (unsubscribeDoc) unsubscribeDoc();
    };
  }, []);

  const setRole = useCallback(
    (nextRole) => {
      const valid = nextRole === 'officer' || nextRole === 'admin' ? nextRole : 'citizen';
      // Never allow client-side role elevation on any authenticated session
      if (firebaseUser || verifiedSession) {
        return;
      }
      setRoleState(valid);
      try {
        localStorage.setItem(ROLE_STORAGE_KEY, valid);
      } catch {}
    },
    [firebaseUser, verifiedSession]
  );

  const login = async (email, password, requestedRole = 'citizen') => {
    const targetRole =
      requestedRole === 'officer' || requestedRole === 'admin' ? requestedRole : 'citizen';
    pendingPortalRoleRef.current = targetRole;
    let cred;
    try {
      cred = await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      pendingPortalRoleRef.current = null;
      throw err;
    }
    const authoritativeRole = await resolveAuthoritativeRole(cred.user);

    // Strictly enforce departmental access boundary on privileged portals
    if (targetRole === 'admin' && authoritativeRole !== 'admin') {
      pendingPortalRoleRef.current = null;
      await firebaseSignOut(auth);
      throw new Error(
        'Access Denied: This account is not authorized for the Root Admin Control Plane.'
      );
    }
    if (targetRole === 'officer' && authoritativeRole !== 'officer' && authoritativeRole !== 'admin') {
      pendingPortalRoleRef.current = null;
      await firebaseSignOut(auth);
      throw new Error(
        'Access Denied: This account is not an approved Department Officer. Submit an onboarding request for Admin approval.'
      );
    }

    // Honor the selected portal option (never force Citizen selection into Admin/Officer)
    const effective = capSelectedRole(targetRole, authoritativeRole);
    pendingPortalRoleRef.current = null;
    writeActivePortalRole(cred.user.uid, effective);
    setVerifiedRole({ uid: cred.user.uid, role: effective, authoritativeRole });
    setRoleState(effective);
    try {
      localStorage.setItem(ROLE_STORAGE_KEY, effective);
      localStorage.removeItem(DEMO_SESSION_KEY);
      localStorage.removeItem(VERIFIED_SESSION_KEY);
      localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
    } catch {}
    setDemoSession(null);
    setVerifiedSession(null);
    return cred;
  };

  const register = async (email, password, requestedRole = 'citizen', extra = {}) => {
    const targetRole =
      requestedRole === 'officer' || requestedRole === 'admin' ? requestedRole : 'citizen';

    if (targetRole === 'admin') {
      throw new Error(
        'Security Policy: Administrator accounts cannot be self-registered. Provisioning requires a Root Custodian.'
      );
    }

    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const displayName = (extra.name || email.split('@')[0] || 'User').trim();
    await updateProfile(cred.user, { displayName });

    // Create base citizen user doc (firestore.rules enforces role == 'citizen' for self-creation)
    try {
      await setDoc(
        doc(db, 'users', cred.user.uid),
        {
          uid: cred.user.uid,
          email: email.toLowerCase(),
          name: displayName,
          displayName,
          role: 'citizen',
          authMethod: extra.authMethod || 'Email & Password',
          profile: {
            fullName: displayName,
            email: email.toLowerCase(),
            authMethod: extra.authMethod || 'Email & Password',
            createdAt: new Date().toISOString(),
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch {
      // Non-blocking if offline
    }

    // Officer onboarding requests go to Admin approval queue — NEVER immediate access
    if (targetRole === 'officer') {
      try {
        const reqId = `OFF-APP-${Date.now().toString().slice(-4)}`;
        await setDoc(doc(db, 'officer_onboarding', reqId), {
          uid: cred.user.uid,
          officerId: reqId,
          name: displayName,
          email: email.toLowerCase(),
          department: extra.deptCode || 'Department Verification Cell',
          roleRequested: 'Department Officer',
          status: 'Pending Verification',
          createdAt: new Date().toISOString(),
        });
      } catch {
        // Handled cleanly in local onboarding queue by caller as well
      }
      await firebaseSignOut(auth);
      return { pendingOfficerApproval: true, email: email.toLowerCase(), name: displayName };
    }

    setVerifiedRole({ uid: cred.user.uid, role: 'citizen' });
    setRoleState('citizen');
    try {
      localStorage.setItem(ROLE_STORAGE_KEY, 'citizen');
      localStorage.removeItem(DEMO_SESSION_KEY);
      localStorage.removeItem(VERIFIED_SESSION_KEY);
    } catch {}
    setDemoSession(null);
    setVerifiedSession(null);
    return cred;
  };

  const completeVerifiedCitizenLogin = useCallback((overrides = {}) => {
    const emailClean = (overrides.email || '').trim().toLowerCase();
    const fallbackSlug = emailClean ? emailClean.replace(/[^a-z0-9]/g, '').slice(0, 16) : 'citizen';
    const sessionUser = {
      uid: overrides.uid || `cit-${fallbackSlug}`,
      name: overrides.name?.trim() || emailClean.split('@')[0] || 'Verified Citizen',
      email: emailClean || ROLE_PRESETS.citizen.email,
      role: 'citizen',
      designation: overrides.designation || 'Verified Resident · Live e-KYC',
      department: 'Citizen Identity Registry',
      badgeId: overrides.badgeId || 'PRM-EKYC-LIVE',
      authMethod: overrides.authMethod || 'Live e-KYC OTP',
      aadhaarMask: overrides.aadhaarMask || undefined,
      eSign: overrides.eSign || undefined,
      isDemoSession: false,
      verifiedAuth: true,
      signedInAt: new Date().toISOString(),
    };
    if (overrides.uid) {
      writeActivePortalRole(overrides.uid, 'citizen');
      setVerifiedRole({ uid: overrides.uid, role: 'citizen', authoritativeRole: 'citizen' });
    }
    setRoleState('citizen');
    setDemoSession(null);
    setVerifiedSession(sessionUser);
    try {
      localStorage.removeItem(DEMO_SESSION_KEY);
      localStorage.setItem(ROLE_STORAGE_KEY, 'citizen');
      localStorage.setItem(VERIFIED_SESSION_KEY, JSON.stringify(sessionUser));
    } catch {}
    return sessionUser;
  }, []);

  const markPrivilegedMfaVerified = useCallback((uid) => {
    if (!uid) return;
    setMfaVerifiedForUid(uid);
    try {
      sessionStorage.setItem(PRIV_MFA_KEY, JSON.stringify({ uid, verified: true, at: Date.now() }));
      localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
    } catch {}
  }, []);

  const clearPrivilegedMfa = useCallback(() => {
    setMfaVerifiedForUid(null);
    try {
      sessionStorage.removeItem(PRIV_MFA_KEY);
    } catch {}
  }, []);

  const loginAsDemoRole = useCallback((targetRole = 'citizen', overrides = {}) => {
    if (!DEMO_ACCESS_ENABLED) return null;
    const valid = targetRole === 'officer' || targetRole === 'admin' ? targetRole : 'citizen';
    const preset = ROLE_PRESETS[valid];
    const sessionUser = {
      ...preset,
      ...overrides,
      role: valid,
      isDemoSession: true,
      signedInAt: new Date().toISOString(),
    };
    setRoleState(valid);
    setVerifiedSession(null);
    setDemoSession(sessionUser);
    try {
      localStorage.removeItem(VERIFIED_SESSION_KEY);
      localStorage.setItem(ROLE_STORAGE_KEY, valid);
      localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(sessionUser));
    } catch {}
    return sessionUser;
  }, []);

  const logout = async () => {
    pendingPortalRoleRef.current = null;
    try {
      localStorage.removeItem(ROLE_STORAGE_KEY);
      localStorage.removeItem(DEMO_SESSION_KEY);
      localStorage.removeItem(VERIFIED_SESSION_KEY);
      localStorage.removeItem(LAST_ACTIVE_KEY);
      sessionStorage.removeItem(PRIV_MFA_KEY);
      sessionStorage.removeItem(ACTIVE_PORTAL_ROLE_KEY);
    } catch {}
    setRoleState('citizen');
    setDemoSession(null);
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
        ...(verifiedSession && (verifiedSession.uid === firebaseUser.uid || !firebaseUser.email)
          ? verifiedSession
          : {}),
        ...firebaseUser,
        email: firebaseUser.email || verifiedSession?.email || '',
        name: firebaseUser.name || verifiedSession?.name || 'User',
      }
    : verifiedSession || (DEMO_ACCESS_ENABLED ? demoSession : null);

  const effectiveRole = firebaseUser
    ? firebaseUser.isAnonymous
      ? 'citizen'
      : verifiedRole?.uid === firebaseUser.uid
        ? verifiedRole.role
        : 'citizen'
    : verifiedSession
      ? 'citizen'
      : activeBaseUser
        ? demoSession?.role || 'citizen'
        : role;

  const user = activeBaseUser
    ? {
        ...activeBaseUser,
        role: effectiveRole,
        designation: activeBaseUser.designation || ROLE_PRESETS[effectiveRole]?.designation,
        department: activeBaseUser.department || ROLE_PRESETS[effectiveRole]?.department,
        badgeId: activeBaseUser.badgeId || ROLE_PRESETS[effectiveRole]?.badgeId,
      }
    : null;
  const isLoggedIn = Boolean(user);
  const isPrivilegedMfaVerified = Boolean(user?.uid && mfaVerifiedForUid === user.uid);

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
        loginAsDemoRole,
        demoAccessEnabled: DEMO_ACCESS_ENABLED,
        logout,
        loading,
      }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
}
