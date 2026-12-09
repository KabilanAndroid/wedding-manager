// server/auth/emailOtp.js — create, email and check 6-digit OTP codes.
// Codes are stored only as a SHA-256 hash in the email_otps table (email is the PRIMARY KEY),
// expire after 5 minutes and allow 5 wrong tries.
const nodemailer = require("nodemailer");
const crypto = require("crypto");
const { pool } = require("../db");

const OtpMinutes = 5;
const MaxAttempts = 5;

// Gmail SMTP — only used when BREVO_API_KEY is not set (local dev).
// Render's free plan blocks SMTP ports (25/465/587), so live uses Brevo's HTTPS API instead.
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  connectionTimeout: 15000, // fail in 15s instead of nodemailer's default 2 minutes
});

/** Send a plain-text email: Brevo API (HTTPS, port 443) if configured, else Gmail SMTP. */
async function sendEmail({ to, subject, text }) {
  if (!process.env.BREVO_API_KEY) {
    await transporter.sendMail({ from: process.env.EMAIL_USER, to, subject, text });
    return;
  }
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: "Kalyana Manager", email: process.env.EMAIL_USER }, // must be a verified Brevo sender
      to: [{ email: to }],
      subject,
      textContent: text,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error(`Brevo send failed (${res.status}): ${await res.text()}`);
  }
}

const hash = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");

// Compare two hex hashes in constant time (no timing hints for attackers)
const sameHash = (a, b) =>
  a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

/** Make a new code for this email (replaces any older one) and email it. */
async function sendOtp(email) {
  const otp = crypto.randomInt(100000, 1000000).toString();
  await pool.query(
    `REPLACE INTO email_otps (email, otp_hash, expires_at, attempts)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE), 0)`,
    [email, hash(otp), OtpMinutes]
  );
  await sendEmail({
    to: email,
    subject: "Your Kalyana Manager verification code",
    text: `Your verification code is ${otp}. It expires in ${OtpMinutes} minutes.\n\nIf you did not try to create an account, ignore this email.`,
  });
}

/**
 * Check a code. On success the code is deleted (it can be used only once).
 * Returns { ok: true } or { ok: false, status, message }.
 */
async function checkOtp(email, otp) {
  if (!/^\d{6}$/.test(String(otp ?? "").trim())) {
    return { ok: false, status: 400, message: "Enter the 6-digit code from your email" };
  }
  const [rows] = await pool.query(
    "SELECT otp_hash, attempts FROM email_otps WHERE email = ? AND expires_at > NOW()",
    [email]
  );
  if (!rows.length) {
    return { ok: false, status: 400, message: "Code expired. Please request a new one" };
  }
  const rec = rows[0];
  if (rec.attempts >= MaxAttempts) {
    await pool.query("DELETE FROM email_otps WHERE email = ?", [email]);
    return { ok: false, status: 429, message: "Too many wrong tries. Please request a new code" };
  }
  if (!sameHash(rec.otp_hash, hash(String(otp).trim()))) {
    await pool.query("UPDATE email_otps SET attempts = attempts + 1 WHERE email = ?", [email]);
    return { ok: false, status: 400, message: "Wrong code" };
  }
  await pool.query("DELETE FROM email_otps WHERE email = ?", [email]);
  return { ok: true };
}

module.exports = { sendOtp, checkOtp, normalizeEmail };
