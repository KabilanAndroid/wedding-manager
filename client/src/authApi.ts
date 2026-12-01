import { api } from "./api/API";                       // shared axios instance (baseURL ends in /api)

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
