// server/routes/authRoutes.js
const express = require('express');
const { register, login, forgotPassword, resetPassword } = require('../controllers/authController');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/forgot-password', forgotPassword); // Firebase emails the reset link
router.post('/reset-password', resetPassword);   // save the new password in MySQL

module.exports = router;
