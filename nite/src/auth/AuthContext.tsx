import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  MultiFactorError,
  MultiFactorInfo,
  MultiFactorResolver,
  TotpMultiFactorGenerator,
  TotpSecret,
  User,
  createUserWithEmailAndPassword,
  deleteUser,
  getMultiFactorResolver,
  multiFactor,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updateProfile,
} from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { call } from '../lib/api';
import { UserProfile } from '../types';
import { toIso } from '../lib/time';
import { registerForPush } from '../lib/notifications';
import { SsoCancelled, discordCustomTokenSignIn, googleCredentialSignIn } from './sso';

/**
 * loading     — Firebase is restoring the persisted session
 * signedOut   — no session
 * unverified  — signed in with email + password, verification link not yet tapped
 * ready       — signed in and verified
 */
export type AuthStatus = 'loading' | 'signedOut' | 'unverified' | 'ready';

type SignUpInput = { name: string; email: string; password: string; university?: string };

export type TotpEnrollment = { secret: TotpSecret; key: string; uri: string };

type AuthValue = {
  status: AuthStatus;
  user: User | null;
  profile: UserProfile | null;
  signUp: (input: SignUpInput) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithDiscord: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  /** Re-sends Firebase's free verification link. */
  resendVerification: () => Promise<void>;
  /** Re-reads the account; flips to "ready" once the link has been tapped. Returns true if verified. */
  checkVerification: () => Promise<boolean>;
  deleteAccount: () => Promise<void>;
  /** True after a correct password when the account has two-step verification on. */
  pendingMfa: boolean;
  completeMfa: (code: string) => Promise<void>;
  cancelMfa: () => void;
  /** Authenticator-app factors enrolled on the signed-in account. */
  enrolledFactors: MultiFactorInfo[];
  beginTotpEnrollment: () => Promise<TotpEnrollment>;
  finishTotpEnrollment: (enrollment: TotpEnrollment, code: string) => Promise<void>;
  removeFactor: (factor: MultiFactorInfo) => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [pendingMfa, setPendingMfa] = useState(false);
  const [mfaVersion, setMfaVersion] = useState(0);
  const resolver = useRef<MultiFactorResolver | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (next) => {
      setUser(next);
      if (!next) {
        setProfile(null);
        setStatus('signedOut');
      } else {
        setStatus(next.emailVerified ? 'ready' : 'unverified');
      }
    });
  }, []);

  // Live profile document. First-time Google sign-ins have no document yet, so create it.
  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        const data = snap.data();
        if (!data) {
          const viaGoogle = user.providerData.some((p) => p.providerId === 'google.com');
          if (viaGoogle && user.emailVerified && user.email) {
            setDoc(doc(db, 'users', user.uid), {
              displayName: (user.displayName || user.email.split('@')[0]).slice(0, 60),
              email: user.email.toLowerCase(),
              university: null,
              createdAt: serverTimestamp(),
            }).catch(() => undefined);
          }
          return;
        }
        setProfile({
          uid: user.uid,
          displayName: data.displayName ?? user.displayName ?? '',
          email: data.email ?? user.email ?? '',
          university: data.university,
          photoURL: data.photoURL,
          createdAt: toIso(data.createdAt),
        });
      },
      () => undefined,
    );
  }, [user]);

  // Register for push once the account is verified.
  useEffect(() => {
    if (status === 'ready' && user) registerForPush(user.uid).catch(() => undefined);
  }, [status, user]);

  /** Runs a sign-in; if the account needs a second step, parks the resolver instead of failing. */
  const attempt = useCallback(async (fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (e) {
      if (e instanceof SsoCancelled) return;
      if ((e as { code?: string }).code === 'auth/multi-factor-auth-required') {
        resolver.current = getMultiFactorResolver(auth, e as MultiFactorError);
        setPendingMfa(true);
        return;
      }
      throw e;
    }
  }, []);

  const signUp = useCallback(async ({ name, email, password, university }: SignUpInput) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: name.trim() });
    await setDoc(doc(db, 'users', cred.user.uid), {
      displayName: name.trim(),
      email: email.trim().toLowerCase(),
      university: university?.trim() || null,
      createdAt: serverTimestamp(),
    });
    await sendEmailVerification(cred.user);
  }, []);

  const signIn = useCallback(
    (email: string, password: string) => attempt(() => signInWithEmailAndPassword(auth, email.trim(), password)),
    [attempt],
  );
  const signInWithGoogle = useCallback(() => attempt(googleCredentialSignIn), [attempt]);
  const signInWithDiscord = useCallback(() => attempt(discordCustomTokenSignIn), [attempt]);

  const completeMfa = useCallback(async (code: string) => {
    const r = resolver.current;
    if (!r) throw new Error('Sign in again.');
    const hint = r.hints.find((h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID);
    if (!hint) throw new Error('No authenticator app is set up for this account.');
    await r.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code.trim()));
    resolver.current = null;
    setPendingMfa(false);
  }, []);

  const cancelMfa = useCallback(() => {
    resolver.current = null;
    setPendingMfa(false);
  }, []);

  const signOut = useCallback(async () => {
    await fbSignOut(auth);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerification = useCallback(async () => {
    const current = auth.currentUser;
    if (current) await sendEmailVerification(current);
  }, []);

  const checkVerification = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return false;
    await current.reload();
    if (!auth.currentUser?.emailVerified) return false;
    await auth.currentUser.getIdToken(true); // so Firestore rules see email_verified
    setUser(auth.currentUser);
    setStatus('ready');
    return true;
  }, []);

  const beginTotpEnrollment = useCallback(async (): Promise<TotpEnrollment> => {
    const current = auth.currentUser;
    if (!current) throw new Error('Sign in first.');
    const session = await multiFactor(current).getSession();
    const secret = await TotpMultiFactorGenerator.generateSecret(session);
    return { secret, key: secret.secretKey, uri: secret.generateQrCodeUrl(current.email ?? 'nite', 'nite') };
  }, []);

  const finishTotpEnrollment = useCallback(async (enrollment: TotpEnrollment, code: string) => {
    const current = auth.currentUser;
    if (!current) throw new Error('Sign in first.');
    const assertion = TotpMultiFactorGenerator.assertionForEnrollment(enrollment.secret, code.trim());
    await multiFactor(current).enroll(assertion, 'Authenticator app');
    setMfaVersion((v) => v + 1);
  }, []);

  const removeFactor = useCallback(async (factor: MultiFactorInfo) => {
    const current = auth.currentUser;
    if (!current) return;
    await multiFactor(current).unenroll(factor);
    setMfaVersion((v) => v + 1);
  }, []);

  const deleteAccount = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return;
    // Server removes the user's data (posts, listings, tokens), then the auth record.
    await call<object, { ok: true }>('deleteAccountData', {});
    await deleteUser(current);
  }, []);

  // `mfaVersion` makes this re-read after enrolling/removing a factor.
  const enrolledFactors = useMemo(
    () => (user ? multiFactor(user).enrolledFactors : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, mfaVersion],
  );

  const value = useMemo<AuthValue>(
    () => ({
      status, user, profile, signUp, signIn, signInWithGoogle, signInWithDiscord, signOut, resetPassword,
      resendVerification, checkVerification, deleteAccount, pendingMfa, completeMfa, cancelMfa,
      enrolledFactors, beginTotpEnrollment, finishTotpEnrollment, removeFactor,
    }),
    [
      status, user, profile, signUp, signIn, signInWithGoogle, signInWithDiscord, signOut, resetPassword,
      resendVerification, checkVerification, deleteAccount, pendingMfa, completeMfa, cancelMfa,
      enrolledFactors, beginTotpEnrollment, finishTotpEnrollment, removeFactor,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** The signed-in uid; throws if called on a screen that is not behind auth. */
export function useUid(): string {
  const { user } = useAuth();
  if (!user) throw new Error('useUid called while signed out');
  return user.uid;
}
