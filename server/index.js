// server/index.js
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();
const { connectDB } = require('./db');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./admin/routes');
const servicesRoutes = require('./routes/servicesRoutes'); // public service listings
const cartRoutes = require('./routes/cartRoutes'); // logged-in customer's cart
const orderRoutes = require('./routes/orderRoutes'); // checkout
const otpRoutes = require('./auth/authRoutes'); // sign-up email OTP
const paymentRoutes = require('./routes/paymentRoutes'); // online payment (Razorpay)


const app = express();

// Security headers (clickjacking, MIME sniffing, etc.)
app.use(helmet());

// Only our own frontend may call this API from a browser.
// Set CLIENT_URL in .env (comma-separated for several, e.g. your live domain).
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173' || 'http://localhost:5174' || 'http://localhost:5175')
  .split(',')
  .map((url) => url.trim());
app.use(cors({ origin: allowedOrigins }));

app.use(express.json({
  limit: '1mb',
  verify: (req, res, buf) => {
    req.rawBody = buf
  },
}));

// Slow down password guessing: 10 login attempts per 15 minutes per IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many login attempts, please try again in 15 minutes' },
});
app.use('/api/auth/login', loginLimiter);
app.use('/api/auth/register', loginLimiter);
app.use('/api/admin/auth/login', loginLimiter);

// OTP: stop inbox spam / Gmail blocking — 5 OTP emails per 15 minutes per IP
const otpLimiter = rateLimit({
  windowMs: 2 * 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many OTP requests, please try again in 2 minutes' },
});
app.use('/api/auth/send-email-otp', otpLimiter);
app.use('/api/auth/forgot-password', otpLimiter);
app.use('/api/auth/reset-password', loginLimiter);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/auth', otpRoutes);
app.use('/api/admin', adminRoutes); // admin panel API (server/admin/)
app.use('/api/services', servicesRoutes); // public listings for the customer site
app.use('/api/cart', cartRoutes); // per-user cart (needs customer login)
app.use('/api/orders', orderRoutes); // place an order from the cart (needs customer login)
app.use('/api/payments', paymentRoutes); // create-order + verify (needs customer login)

// Test Route
app.get('/api/test', (req, res) => {
  res.json({ message: "Wedding Logistics API is running!" });
});

const PORT = process.env.PORT || 5000;

// Connect to MySQL, then start the server
connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});
