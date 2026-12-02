import {
  confirmPasswordReset,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  verifyPasswordResetCode,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { api } from "./api/API";                       // shared axios instance (baseURL ends in /api)
import type { AuthResponse } from "./api/ResponseDataType";
import { auth } from "./firebase";

// ---------- SIGN-UP EMAIL VERIFICATION ----------

export interface SignUpFields {
  name: string;
  email: string;
  phone: string;
  password: string;
}

/**
 * Step 1 of sign-up: the server checks the form (and that the email is not already
 * registered), then emails a 6-digit code (valid 5 minutes).
 * Step 2 is POST /auth/register with the same fields + the code (usePost('register')).
 */
export const sendSignUpOtp = (fields: SignUpFields) =>
  api.post<{ message: string }>("/auth/send-email-otp", fields);

// ---------- FORGOT PASSWORD (Firebase sends the email) ----------

/** Step 1: the server makes sure Firebase knows this email, then Firebase emails the reset link. */
export async function requestPasswordReset(email: string) {
  await api.post("/auth/forgot-password", { email });
  await sendPasswordResetEmail(auth, email);
}

/** Step 2a: check the link from the email is still valid; returns the email it belongs to. */
export const getResetEmail = (oobCode: string) => verifyPasswordResetCode(auth, oobCode);

/**
 * Step 2b: set the new password in Firebase, prove it to our server with a fresh Firebase
 * ID token, and the server saves it in MySQL and signs the user in (returns our JWT).
 */
export async function completePasswordReset(oobCode: string, email: string, password: string) {
  await confirmPasswordReset(auth, oobCode, password);
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const idToken = await cred.user.getIdToken();
  await signOut(auth); // we only needed Firebase to prove the reset; our own JWT is used from here
  const { data } = await api.post<AuthResponse>("/auth/reset-password", { idToken, password });
  return data;
}

/** Friendly text for Firebase errors. */
export function firebaseMessage(err: unknown): string | null {
  if (!(err instanceof FirebaseError)) return null;
  switch (err.code) {
    case "auth/expired-action-code":
    case "auth/invalid-action-code":
      return "This reset link has expired or was already used. Please request a new one.";
    case "auth/weak-password":
      return "Please choose a stronger password.";
    case "auth/too-many-requests":
      return "Too many attempts. Please try again later.";
    case "auth/invalid-email":
      return "Please enter a valid email.";
    default:
      return "Something went wrong. Please try again.";
  }
}

/**
 * Login fallback: the password was changed on Firebase's own reset page, so MySQL still has the
 * old one. If Firebase accepts this password, the server copies it into MySQL and signs us in.
 */
export async function loginWithFirebasePassword(email: string, password: string) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const idToken = await cred.user.getIdToken();
  await signOut(auth);
  const { data } = await api.post<AuthResponse>("/auth/reset-password", { idToken, password });
  return data;
}
