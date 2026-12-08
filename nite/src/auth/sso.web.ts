import { UserCredential } from 'firebase/auth';

/** Raised when the person closes the provider sheet — not an error worth showing. */
export class SsoCancelled extends Error {}

// Google and Discord sign-in use native SDKs; the web demo uses email and password only.
export const googleEnabled = false;
export const discordEnabled = false;

export async function googleCredentialSignIn(): Promise<UserCredential> {
  throw new Error('Google sign-in is only available in the app.');
}

export async function discordCustomTokenSignIn(): Promise<UserCredential> {
  throw new Error('Discord sign-in is only available in the app.');
}
