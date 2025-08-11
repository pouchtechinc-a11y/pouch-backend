// server.js
// One file to rule them all:
// - Run locally with:  npm run dev:express  → http://localhost:4000/api/health
// - Vercel /api routes can import these handlers to avoid duplicating logic.

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { Configuration, PlaidApi, PlaidEnvironments } = require("plaid");

// OPTIONAL: if you already created these helpers, we’ll use them.
// If not present, we’ll fall back to a no-auth mode for local dev.
let requireAuth = async (_req) => ({ uid: "test-user-123" }); // fallback
try {
  // Expecting files from earlier setup:
  // api/_lib/firebase.js and api/_lib/util.js
  ({ requireAuth } = require("./api/_lib/util"));
} catch (_) {
  console.warn("[server] Firebase auth not configured; using test uid");
}

// --- Plaid client (ENV-driven: sandbox/development/production)
const PLAID_ENV = (process.env.PLAID_ENV || "sandbox").toLowerCase();
const PLAID_CLIENT_ID = process.env.PLAID_CLIENT_ID;
const PLAID_SECRET = process.env.PLAID_SECRET;

const plaidConfig = new Configuration({
  basePath: {
    sandbox: PlaidEnvironments.sandbox,
    development: PlaidEnvironments.development,
    production: PlaidEnvironments.production,
  }[PLAID_ENV],
  baseOptions: {
    headers: {
      "PLAID-CLIENT-ID": PLAID_CLIENT_ID,
      "PLAID-SECRET": PLAID_SECRET,
    },
  },
});
const plaid = new PlaidApi(plaidConfig);

// ---------- Handlers (shared by Express + Vercel) ----------

async function createLinkTokenHandler(req, res) {
  // Minimal CORS so this handler also works when invoked directly by Vercel
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const decoded = await requireAuth(req); // verifies Firebase ID token if util exists
    const client_user_id = decoded?.uid || "test-user-123";

    const resp = await plaid.linkTokenCreate({
      user: { client_user_id },
      client_name: "Pouch",
      products: ["transactions"], // lean MVP
      country_codes: ["US"],
      language: "en",
    });

    return res.status(200).json({
      link_token: resp.data.link_token,
      expiration: resp.data.expiration,
    });
  } catch (e) {
    console.error("create_link_token error:", e?.response?.data || e.message);
    return res.status(e.status || 500).json({ error: "Failed to create link token" });
  }
}

async function exchangePublicTokenHandler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    // Optional auth — not strictly required to exchange, but good practice
    try { await requireAuth(req); } catch (_) {}

    const { public_token } = req.body || {};
    if (!public_token) return res.status(400).json({ error: "public_token is required" });

    const exchange = await plaid.itemPublicTokenExchange({ public_token });
    // { access_token, item_id, request_id }
    return res.status(200).json(exchange.data);
  } catch (e) {
    console.error("exchange_public_token error:", e?.response?.data || e.message);
    return res.status(e.status || 500).json({ error: "Failed to exchange public token" });
  }
}

// ---------- Local Express server (dev only) ----------

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => res.status(200).json({ ok: true, time: new Date().toISOString() }));

app.post("/api/create_link_token", (req, res) => createLinkTokenHandler(req, res));
app.post("/api/exchange_public_token", (req, res) => exchangePublicTokenHandler(req, res));

app.use((req, res) => res.status(404).json({ error: "Not found" }));

const PORT = process.env.PORT || 4000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Local server listening on http://localhost:${PORT}`);
  });
}

// Export handlers so Vercel API files can reuse them without duplicating logic
module.exports = {
  createLinkTokenHandler,
  exchangePublicTokenHandler,
};
