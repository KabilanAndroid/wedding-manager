import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, MouseEvent } from 'react';
import { ArrowLeft, MoveRight, X } from 'lucide-react';
import { toApiError, usePost } from '../../api/API';
import {
  completePasswordReset,
  firebaseMessage,
  getResetEmail,
  loginWithFirebasePassword,
  requestPasswordReset,
  sendSignUpOtp,
  type SignUpFields,
} from '../../authApi';
import { useAuth } from '../../context/AuthContext';
import type { AuthMode } from '../../context/AuthModalContext';
import { TextField } from '../common/TextField';

// Seconds the user must wait before asking for another code
const ResendSeconds = 30;

interface AuthModalProps {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onClose: () => void;
}

const Copy = {
  login: {
    eyebrow: 'Welcome back',
    title: 'Log in to your account',
    lede: 'View bookings, payments and live updates.',
    submit: 'Log In',
    switchPrompt: 'New to Kalyana Manager?',
    switchLabel: 'Create account',
  },
  register: {
    eyebrow: 'Plan together',
    title: 'Create a family account',
    lede: "We'll email you a code to confirm it's really you.",
    submit: 'Send OTP',
    switchPrompt: 'Already registered?',
    switchLabel: 'Log in',
  },
  forgot: {
    eyebrow: 'Forgot password',
    title: 'Reset your password',
    lede: "Enter your email and we'll send you a link to set a new password.",
    submit: 'Send reset link',
    switchPrompt: 'Remembered it?',
    switchLabel: 'Log in',
  },
  reset: {
    eyebrow: 'Almost done',
    title: 'Set a new password',
    lede: 'Choose a new password for your account.',
    submit: 'Save password',
    switchPrompt: 'Remembered it?',
    switchLabel: 'Log in',
  },
} as const satisfies Record<AuthMode, Record<string, string>>;

const submitButton =
  'mt-1.5 inline-flex h-12.5 cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-marigold-600 text-[15px] font-bold text-white shadow-[0_10px_24px_-10px_rgb(217_119_6/0.7)] transition hover:bg-marigold-700 disabled:cursor-wait disabled:opacity-70';

function ErrorBox({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
      {message}
    </p>
  );
}

/** Read a required string field from a submitted form. */
function field(form: FormData, name: string): string {
  return String(form.get(name) ?? '').trim();
}

/* ============================== LOG IN: email + password ============================== */

function LoginForm({ onSignedIn, onForgot }: { onSignedIn: () => void; onForgot: () => void }) {
  const auth = useAuth();
  const login = usePost('login');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = field(form, 'email');
    const password = String(form.get('password') ?? '');
    try {
      auth.signIn(await login.mutate({ email, password }));
      onSignedIn();
    } catch {
      // Maybe the password was just changed on Firebase's reset page → check it with Firebase
      try {
        auth.signIn(await loginWithFirebasePassword(email, password));
        onSignedIn();
      } catch {
        // Not a Firebase password either → login.error is shown below
      }
    }
  };

  return (
    <form className="mt-6 grid gap-4.5" onSubmit={handleSubmit}>
      <TextField
        label="Email"
        name="email"
        type="email"
        prefix="@"
        placeholder="you@example.com"
        autoComplete="email"
        required
        autoFocus
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        prefix="•"
        placeholder="Enter your password"
        autoComplete="current-password"
        required
      />
      <button
        type="button"
        onClick={onForgot}
        className="-mt-2 w-fit cursor-pointer justify-self-end text-[11px] font-semibold text-marigold-700 hover:underline"
      >
        Forgot password?
      </button>

      {login.error && <ErrorBox message={login.error.message} />}

      <button type="submit" disabled={login.loading} className={submitButton}>
        {login.loading ? 'Please wait…' : 'Log In'}
        <MoveRight size={18} aria-hidden="true" />
      </button>
    </form>
  );
}

/* ====================== CREATE ACCOUNT: details → email OTP → verify ====================== */
/*
 * step "details" → POST /auth/send-email-otp  (server checks the form, emails a 6-digit code)
 * step "otp"     → POST /auth/register        (same details + code; the account is created
 *                                              and signed in ONLY if the code is correct)
 */
function SignUpWithOtp({ onSignedIn }: { onSignedIn: () => void }) {
  const auth = useAuth();
  const register = usePost('register');
  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [details, setDetails] = useState<SignUpFields>({ name: '', email: '', phone: '', password: '' });
  const [otp, setOtp] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [resendIn, setResendIn] = useState(0);   // seconds left before "Resend" is allowed

  // count down the resend timer once per second
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const update = (key: keyof SignUpFields) => (e: ChangeEvent<HTMLInputElement>) =>
    setDetails({ ...details, [key]: e.target.value });

  async function sendCode() {
    setError('');
    register.reset();
    setSending(true);
    try {
      await sendSignUpOtp({ ...details, name: details.name.trim(), email: details.email.trim(), phone: details.phone.trim() });
      setStep('otp');
      setOtp('');
      setResendIn(ResendSeconds);
    } catch (err) {
      setError(toApiError(err).message || 'Could not send the code. Please try again.');
    } finally {
      setSending(false);
    }
  }

  async function handleDetailsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await sendCode();
  }

  async function handleOtpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      const data = await register.mutate({
        name: details.name.trim(),
        email: details.email.trim(),
        phone: details.phone.trim(),
        password: details.password,
        otp,
      });
      auth.signIn(data);      // account created + JWT saved → signed in
      onSignedIn();
    } catch {
      // register.error is rendered below
    }
  }

  function editDetails() {
    setStep('details');
    setOtp('');
    setError('');
    register.reset();
  }

  if (step === 'details') {
    return (
      <form className="mt-6 grid gap-4.5" onSubmit={handleDetailsSubmit}>
        <TextField label="Name" name="name" prefix="N" placeholder="Your full name" autoComplete="name"
          value={details.name} onChange={update('name')} required autoFocus />
        <TextField label="Email" name="email" type="email" prefix="@" placeholder="you@example.com" autoComplete="email"
          value={details.email} onChange={update('email')} required />
        <TextField
          label="Phone"
          name="phone"
          type="tel"
          prefix="P"
          placeholder="+91 98765 43210"
          autoComplete="tel"
          pattern="^\+?[0-9 ]{10,15}$"
          title="10–15 digits, optionally starting with +"
          value={details.phone}
          onChange={update('phone')}
          required
        />
        <TextField label="Password" name="password" type="password" prefix="•" placeholder="Choose a password"
          autoComplete="new-password" minLength={8} value={details.password} onChange={update('password')} required />

        {error && <ErrorBox message={error} />}

        <button type="submit" disabled={sending} className={submitButton}>
          {sending ? 'Sending code…' : 'Send OTP'}
          <MoveRight size={18} aria-hidden="true" />
        </button>
      </form>
    );
  }

  const errorMessage = error || register.error?.message;

  return (
    <form className="mt-6 grid gap-4.5" onSubmit={handleOtpSubmit}>
      <button
        type="button"
        onClick={editDetails}
        className="inline-flex w-fit cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-marigold-700 hover:underline"
      >
        <ArrowLeft size={13} aria-hidden="true" /> Edit details
      </button>

      <p role="status" className="rounded-lg bg-green-50 px-3.5 py-2.5 text-xs text-green-800">
        We sent a 6-digit code to <strong>{details.email.trim()}</strong>. It expires in 5 minutes.
      </p>

      <TextField
        label="Verification code"
        name="otp"
        prefix="#"
        placeholder="6-digit code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={otp}
        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
        className="tracking-[0.4em]"
        required
        autoFocus
      />

      {errorMessage && <ErrorBox message={errorMessage} />}

      <button type="submit" disabled={register.loading || otp.length !== 6} className={submitButton}>
        {register.loading ? 'Verifying…' : 'Verify & Create Account'}
        <MoveRight size={18} aria-hidden="true" />
      </button>

      <p className="text-center text-[11px] text-muted">
        Didn't get the code?{' '}
        {resendIn > 0 ? (
          <span>Resend in {resendIn}s</span>
        ) : (
          <button
            type="button"
            onClick={sendCode}
            disabled={sending}
            className="cursor-pointer font-bold text-marigold-700 hover:underline disabled:opacity-60"
          >
            {sending ? 'Sending…' : 'Resend OTP'}
          </button>
        )}
      </p>
    </form>
  );
}

/* ================== FORGOT PASSWORD: email → Firebase sends the reset link ================== */

function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSending(true);
    try {
      await requestPasswordReset(email.trim().toLowerCase());
      setSent(true);
    } catch (err) {
      setError(firebaseMessage(err) ?? toApiError(err).message ?? 'Could not send the link. Please try again.');
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <p role="status" className="mt-6 rounded-lg bg-green-50 px-3.5 py-3 text-xs leading-relaxed text-green-800">
        If <strong>{email.trim()}</strong> has an account, we've sent a link to reset your password. Check your inbox
        (and spam folder). After changing it, come back here and log in with your new password.
      </p>
    );
  }

  return (
    <form className="mt-6 grid gap-4.5" onSubmit={handleSubmit}>
      <TextField label="Email" name="email" type="email" prefix="@" placeholder="you@example.com" autoComplete="email"
        value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />

      {error && <ErrorBox message={error} />}

      <button type="submit" disabled={sending} className={submitButton}>
        {sending ? 'Sending link…' : 'Send reset link'}
        <MoveRight size={18} aria-hidden="true" />
      </button>
    </form>
  );
}

/* ============ RESET PASSWORD: opened from the Firebase email link (?oobCode=…) ============ */

function ResetPasswordForm({ onSignedIn }: { onSignedIn: () => void }) {
  const auth = useAuth();
  const [oobCode] = useState(() => new URLSearchParams(window.location.search).get('oobCode') ?? '');
  const [email, setEmail] = useState<string | null>(null); // email the link belongs to
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Remove ?mode=…&oobCode=… from the address bar so the link is not reused on refresh
  useEffect(() => {
    window.history.replaceState(null, '', window.location.pathname);
  }, []);

  // Check the link is still valid and find out which email it is for
  useEffect(() => {
    getResetEmail(oobCode)
      .then(setEmail)
      .catch((err) => setError(firebaseMessage(err) ?? 'This reset link is not valid.'));
  }, [oobCode]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email) return;
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      auth.signIn(await completePasswordReset(oobCode, email, password)); // password saved → signed in
      onSignedIn();
    } catch (err) {
      setError(firebaseMessage(err) ?? toApiError(err).message ?? 'Could not reset password.');
    } finally {
      setSaving(false);
    }
  }

  if (!email) {
    return (
      <div className="mt-6">
        {error ? <ErrorBox message={error} /> : <p className="text-center text-xs text-muted">Checking your link…</p>}
      </div>
    );
  }

  return (
    <form className="mt-6 grid gap-4.5" onSubmit={handleSubmit}>
      <p className="rounded-lg bg-gold-50 px-3.5 py-2.5 text-xs text-ink">
        Resetting the password for <strong>{email}</strong>
      </p>
      <TextField label="New password" name="password" type="password" prefix="•" placeholder="At least 8 characters"
        autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)}
        required autoFocus />
      <TextField label="Confirm password" name="confirm" type="password" prefix="•" placeholder="Type it again"
        autoComplete="new-password" minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />

      {error && <ErrorBox message={error} />}

      <button type="submit" disabled={saving} className={submitButton}>
        {saving ? 'Saving…' : 'Save password'}
        <MoveRight size={18} aria-hidden="true" />
      </button>
    </form>
  );
}

/* ===================================== MODAL ===================================== */

export function AuthModal({ mode, onModeChange, onClose }: AuthModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const copy = Copy[mode];

  // showModal() gives us the top layer, focus trapping and Escape-to-close for free.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const switchMode = () => {
    onModeChange(mode === 'login' ? 'register' : 'login'); // forgot / reset → back to Log in
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === dialogRef.current) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={handleBackdropClick}
      className="m-auto max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-115 overflow-y-auto rounded-3xl bg-ivory p-0 text-ink shadow-2xl backdrop:bg-maroon-900/55 backdrop:backdrop-blur-[6px]"
    >
      <div className="relative px-6 py-8 sm:px-9">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 grid size-8 cursor-pointer place-items-center rounded-full bg-maroon-900/8 text-maroon-900 transition hover:bg-maroon-900/15"
          aria-label="Close"
        >
          <X size={14} strokeWidth={2.5} aria-hidden="true" />
        </button>

        <div className="flex items-center justify-center gap-3">
          <span
            className="grid size-12.5 shrink-0 place-items-center rounded-full border border-gold-300 bg-gold-50 text-lg font-bold text-saffron shadow-[inset_0_0_0_4px_var(--color-ivory)]"
            aria-hidden="true"
          >
            க
          </span>
          <div className="leading-tight">
            <p className="text-xl font-semibold tracking-tight text-maroon-900">Kalyana Manager</p>
            <p className="text-[11px] text-muted">Celebrations, beautifully managed</p>
          </div>
        </div>

        <div className="mt-7 text-center">
          <p className="eyebrow text-marigold-700">{copy.eyebrow}</p>
          <h2 id={titleId} className="mt-2.5 text-2xl font-medium tracking-tight text-maroon-900">
            {copy.title}
          </h2>
          <p className="mt-2 text-[11px] text-muted">{copy.lede}</p>
        </div>

        {/* key={mode} resets each form when switching between Log in and Create account */}
        {mode === 'login' ? (
          <LoginForm key="login" onSignedIn={onClose} onForgot={() => onModeChange('forgot')} />
        ) : mode === 'forgot' ? (
          <ForgotPasswordForm key="forgot" />
        ) : mode === 'reset' ? (
          <ResetPasswordForm key="reset" onSignedIn={onClose} />
        ) : (
          <SignUpWithOtp key="register" onSignedIn={onClose} />
        )}

        <p className="mt-6 text-center text-[11px] text-muted">
          {copy.switchPrompt}{' '}
          <button type="button" onClick={switchMode} className="cursor-pointer font-bold text-marigold-700 hover:underline">
            {copy.switchLabel}
          </button>
        </p>
      </div>
    </dialog>
  );
}
