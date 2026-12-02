// server/firebaseAdmin.js
// Firebase Admin SDK — used only for "Forgot password" (Firebase sends the reset email).
// Needs server/serviceAccountKey.json (Firebase Console → Project settings → Service accounts
// → Generate new private key). That file is a secret: it is in .gitignore, never commit it.
const fs = require('fs');
const path = require('path');
const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

const keyPath = path.join(__dirname, 'serviceAccountKey.json');

let firebaseAuth = null;
if (fs.existsSync(keyPath)) {
  if (!getApps().length) initializeApp({ credential: cert(require(keyPath)) });
  firebaseAuth = getAuth();
} else {
  console.warn('serviceAccountKey.json not found in server/ — Forgot password is disabled until you add it.');
}

module.exports = { firebaseAuth };
