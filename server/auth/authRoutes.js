// server/auth/authRoutes.js — sign-up email verification
//   POST /api/auth/send-email-otp  { name, email, phone, password }
//     → checks the sign-up form, then emails a 6-digit code.
//   The account itself is created by POST /api/auth/register (controllers/authController.js),
//   which requires that code.
const express = require("express");
const User = require("../models/User");
const { sendOtp, normalizeEmail } = require("./emailOtp");

const router = express.Router();

router.post("/send-email-otp", async (req, res) => {
  const { name, phone, password } = req.body;
  const email = normalizeEmail(req.body.email);

  // Check the whole form first, so the user isn't sent a code for a form that will fail
  const invalid = User.validate({ name, email, phone, password });
  if (invalid) {
    return res.status(400).json({ message: invalid });
  }
  try {
    if (await User.findByEmail(email)) {
      return res.status(409).json({ message: "An account with this email already exists. Please log in" });
    }
    await sendOtp(email);
    res.json({ message: "Verification code sent to your email" });
  } catch (err) {
    console.error("send-email-otp error:", err.message);
    res.status(500).json({ message: "Could not send the code. Please try again" });
  }
});

module.exports = router;
