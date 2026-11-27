import { createContext, useState, useEffect, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase';

export const AuthContext = createContext();

const ROLE_STORAGE_KEY = 'praaman_login_role';
const AUTH_UID_ROLE_KEY = 'praaman_uid_roles';
const DEMO_SESSION_KEY = 'praaman_demo_session';
const VERIFIED_SESSION_KEY = 'praaman_verified_session';

export const DEMO_ACCESS_ENABLED =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_ACCESS === 'true';

const readStoredRole = () => {
  try {
    const r = localStorage.getItem(ROLE_STORAGE_KEY);
    return r === 'officer' || r === 'admin' || r === 'citizen' ? r : 'citizen';
  } catch {
    return 'citizen';
  }
};

const readUidRole = (uid) => {
  if (!uid) return 'citizen';
  try {
    const map = JSON.parse(sessionStorage.getItem(AUTH_UID_ROLE_KEY) || '{}');
    const r = map[uid];
    return r === 'officer' || r === 'admin' || r === 'citizen' ? r : 'citizen';
  } catch {
    return 'citizen';
  }
};

const writeUidRole = (uid, nextRole) => {
  if (!uid) return;
  const valid = nextRole === 'officer' || nextRole === 'admin' ? nextRole : 'citizen';
  try {
    const map = JSON.parse(sessionStorage.getItem(AUTH_UID_ROLE_KEY) || '{}');
    map[uid] = valid;
    sessionStorage.setItem(AUTH_UID_ROLE_KEY, JSON.stringify(map));
  } catch {}
};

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

export function AuthProvider({ children }) {
  const [role, setRoleState] = useState(readStoredRole);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [sessionUidRole, setSessionUidRole] = useState(null);
  const [demoSession, setDemoSession] = useState(readDemoSession);
  const [verifiedSession, setVerifiedSession] = useState(readVerifiedSession);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeDoc = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        const nextUser = {
          uid: currentUser.uid,
          email: currentUser.email,
          name: currentUser.displayName || 'User',
          photoURL: currentUser.photoURL,
          isAnonymous: Boolean(currentUser.isAnonymous),
        };
        setFirebaseUser(nextUser);
        setSessionUidRole({
          uid: currentUser.uid,
          role: currentUser.isAnonymous ? 'citizen' : readUidRole(currentUser.uid),
        });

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
            }
          },
          () => {
            // Firestore listener fallback if offline/rules restricted
          }
        );
      } else {
        setFirebaseUser(null);
        setSessionUidRole(null);
        if (unsubscribeDoc) {
          unsubscribeDoc();
          unsubscribeDoc = null;
        }
      }
      setLoading(false);
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeDoc) unsubscribeDoc();
    };
  }, []);

  const setRole = useCallback(
    (nextRole) => {
      const valid = nextRole === 'officer' || nextRole === 'admin' ? nextRole : 'citizen';
      // Prevent client-side role elevation on an already authenticated real session
      if ((firebaseUser || verifiedSession) && !DEMO_ACCESS_ENABLED) {
        return;
      }
      setRoleState(valid);
      try {
        localStorage.setItem(ROLE_STORAGE_KEY, valid);
      } catch {}
      if (DEMO_ACCESS_ENABLED) {
        setDemoSession((prev) => {
          if (!prev) return null;
          const updated = { ...prev, role: valid };
          try {
            localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(updated));
          } catch {}
          return updated;
        });
      }
    },
    [firebaseUser, verifiedSession]
  );

  const login = async (email, password, selectedRole = role) => {
    const valid = selectedRole === 'officer' || selectedRole === 'admin' ? selectedRole : 'citizen';
    const cred = await signInWithEmailAndPassword(auth, email, password);
    writeUidRole(cred.user.uid, valid);
    setSessionUidRole({ uid: cred.user.uid, role: valid });
    setRoleState(valid);
    try {
      localStorage.setItem(ROLE_STORAGE_KEY, valid);
      localStorage.removeItem(DEMO_SESSION_KEY);
      localStorage.removeItem(VERIFIED_SESSION_KEY);
    } catch {}
    setDemoSession(null);
    setVerifiedSession(null);
    return cred;
  };

  const register = async (email, password, selectedRole = role) => {
    const valid = selectedRole === 'officer' || selectedRole === 'admin' ? selectedRole : 'citizen';
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    writeUidRole(cred.user.uid, valid);
    setSessionUidRole({ uid: cred.user.uid, role: valid });
    setRoleState(valid);
    try {
      localStorage.setItem(ROLE_STORAGE_KEY, valid);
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
      isDemoSession: false,
      verifiedAuth: true,
      signedInAt: new Date().toISOString(),
    };
    if (overrides.uid) {
      writeUidRole(overrides.uid, 'citizen');
      setSessionUidRole({ uid: overrides.uid, role: 'citizen' });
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
    try {
      localStorage.removeItem(DEMO_SESSION_KEY);
      localStorage.removeItem(VERIFIED_SESSION_KEY);
      sessionStorage.removeItem(AUTH_UID_ROLE_KEY);
    } catch {}
    setDemoSession(null);
    setVerifiedSession(null);
    setSessionUidRole(null);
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
      : sessionUidRole?.uid === firebaseUser.uid
        ? sessionUidRole.role
        : readUidRole(firebaseUser.uid)
    : verifiedSession
      ? 'citizen'
      : activeBaseUser
        ? demoSession?.role || role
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
