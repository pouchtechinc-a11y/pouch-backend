// api/_lib/firebase.js
const admin = require("firebase-admin");

function normalizePrivateKey(pk) {
  if (!pk) return "";
  // Remove accidental wrapping quotes and convert \n to real newlines
  let out = pk.trim();
  if ((out.startsWith('"') && out.endsWith('"')) || (out.startsWith("'") && out.endsWith("'"))) {
    out = out.slice(1, -1);
  }
  return out.replace(/\\n/g, "\n");
}

function required(name, value) {
  if (!value) {
    throw new Error(
      `[firebase] Missing ${name}. Set it in your environment variables.`
    );
  }
  return value;
}

let app;
if (!admin.apps.length) {
  // Support two ways of auth:
  // 1) Explicit service-account fields via env (Vercel style)
  // 2) GOOGLE_APPLICATION_CREDENTIALS path (local JSON file)
  const gac = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (gac) {
    // If GOOGLE_APPLICATION_CREDENTIALS is set, let Admin SDK load it.
    app = admin.initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID, // helpful hint for multi-project
    });
  } else {
    const projectId  = required("FIREBASE_PROJECT_ID", process.env.FIREBASE_PROJECT_ID);
    const clientEmail = required("FIREBASE_CLIENT_EMAIL", process.env.FIREBASE_CLIENT_EMAIL);
    const privateKey  = required("FIREBASE_PRIVATE_KEY", normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY));

    app = admin.initializeApp({
      credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
      projectId,
    });
  }
} else {
  app = admin.app();
}

const db = admin.firestore();
// Helpful in JS apps where undefineds creep into objects
db.settings({ ignoreUndefinedProperties: true });

module.exports = { admin, db };
