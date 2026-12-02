// server/controllers/authController.js
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { checkOtp, normalizeEmail } = require('../auth/emailOtp');
const { firebaseAuth } = require('../firebaseAdmin');

const signToken = (user) =>
  jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

// Shape sent to the client (matches AuthResponse in client/src/api/ResponseDataType.ts)
const authResponse = (user) => ({
  token: signToken(user),
  user: {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
  },
});

// POST /api/auth/register  { name, email, phone, password, otp }
// The account is created ONLY when the emailed code (from /api/auth/send-email-otp) is correct.
const register = async (req, res) => {
  const { name, phone, password, otp } = req.body;
  const email = normalizeEmail(req.body.email);
  const invalid = User.validate({ name, email, phone, password });
  if (invalid) {
    return res.status(400).json({ message: invalid });
  }
  try {
    const check = await checkOtp(email, otp);
    if (!check.ok) {
      return res.status(check.status).json({ message: check.message });
    }
    const user = await User.create({ name, email, phone, password });
    res.status(201).json(authResponse(user));
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    console.error('Register error:', error);
    res.status(500).json({ message: 'Could not create account' });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }
  try {
    const user = await User.findByEmail(email);
    // OTP-only users have no password (NULL) — treat them like a wrong password instead of crashing bcrypt
    if (!user || !user.password || !(await User.comparePassword(password, user.password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    await User.updateLastLogin(user.id);
    res.json(authResponse(user));
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Could not log in' });
  }
};

/* ================================ FORGOT PASSWORD (Firebase) ================================
 * 1. POST /api/auth/forgot-password { email }
 *      Our users live in MySQL, so make sure Firebase also knows this email (no password there yet).
 *      The client then calls Firebase sendPasswordResetEmail() → Firebase emails the reset link.
 * 2. The link opens our site (?mode=resetPassword&oobCode=…). The client sets the new password in
 *    Firebase, signs in to Firebase with it and gets a Firebase ID token.
 * 3. POST /api/auth/reset-password { idToken, password }
 *      We verify the token with Firebase (proves the user clicked the link in their inbox),
 *      save the new password in MySQL and sign them in with our own JWT.
 */
const ResetWindowSeconds = 5 * 60; // the Firebase sign-in must be fresh (just after the reset)

const forgotPassword = async (req, res) => {
  const email = normalizeEmail(req.body.email);
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ message: 'Please enter a valid email' });
  }
  if (!firebaseAuth) {
    return res.status(503).json({ message: 'Password reset is not available right now' });
  }
  try {
    const user = await User.findByEmail(email);
    if (user) {
      try {
        await firebaseAuth.getUserByEmail(email);
      } catch (err) {
        if (err.code !== 'auth/user-not-found') throw err;
        await firebaseAuth.createUser({ email });
      }
    }
    // Same answer whether or not the email exists, so nobody can find out who has an account
    res.json({ message: 'If this email is registered, a reset link has been sent' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'Could not start password reset. Please try again' });
  }
};

const resetPassword = async (req, res) => {
  const { idToken, password } = req.body;
  // 6 = Firebase's own minimum (its reset page allows 6-character passwords)
  if (!idToken || !password || String(password).length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }
  if (!firebaseAuth) {
    return res.status(503).json({ message: 'Password reset is not available right now' });
  }
  let decoded;
  try {
    decoded = await firebaseAuth.verifyIdToken(idToken, true);
  } catch {
    return res.status(401).json({ message: 'Reset session is invalid. Please request a new link' });
  }
  if (Date.now() / 1000 - decoded.auth_time > ResetWindowSeconds) {
    return res.status(401).json({ message: 'Reset session expired. Please request a new link' });
  }
  try {
    const user = await User.findByEmail(decoded.email);
    if (!user) return res.status(404).json({ message: 'No account found for this email' });
    await User.updatePassword(user.id, String(password));
    await User.updateLastLogin(user.id);
    res.json(authResponse(user));
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ message: 'Could not reset password' });
  }
};

module.exports = { register, login, forgotPassword, resetPassword };
