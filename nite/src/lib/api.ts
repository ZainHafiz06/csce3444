import { httpsCallable } from 'firebase/functions';
import { functions } from './firebase';

/** Typed wrapper over callable Cloud Functions. */
export async function call<Req, Res>(name: string, data: Req): Promise<Res> {
  const fn = httpsCallable<Req, Res>(functions, name);
  const result = await fn(data);
  return result.data;
}

/** Turn a Firebase error into copy a student can act on. */
export function friendlyError(error: unknown, fallback = 'Something went wrong. Try again.'): string {
  const code = (error as { code?: string })?.code ?? '';
  const map: Record<string, string> = {
    'auth/invalid-credential': 'Email or password is incorrect.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/user-not-found': 'No account found for that email.',
    'auth/wrong-password': 'Email or password is incorrect.',
    'auth/email-already-in-use': 'An account with that email already exists.',
    'auth/weak-password': 'Choose a stronger password.',
    'auth/too-many-requests': 'Too many attempts. Wait a minute and try again.',
    'auth/network-request-failed': 'No connection. Check your internet and try again.',
    'auth/invalid-verification-code': 'That code is incorrect. Check your authenticator app and try again.',
    'auth/code-expired': 'That code expired. Enter the newest one from your app.',
    'auth/account-exists-with-different-credential': 'An account with that email already exists. Sign in the way you did before.',
    'auth/operation-not-allowed': 'That isn’t turned on for this project yet.',
    'auth/unsupported-first-factor': 'Two-step verification isn’t turned on for this project yet.',
    'auth/requires-recent-login': 'Please sign in again to do that.',
    'functions/unauthenticated': 'Please sign in again.',
    'functions/resource-exhausted': 'Slow down a little — try again shortly.',
    'functions/not-found': 'That could not be found.',
    'functions/permission-denied': 'You do not have permission to do that.',
    'functions/invalid-argument': 'That input was not valid.',
    'functions/deadline-exceeded': 'That took too long. Try again.',
    'permission-denied': 'You do not have permission to do that.',
    unavailable: 'No connection. Check your internet and try again.',
  };
  return map[code] ?? ((error as { message?: string })?.message && code.startsWith('functions/')
    ? (error as { message: string }).message
    : fallback);
}
