const { plaid } = require("./_lib/plaid");
const { requireAuth } = require("./_lib/util");

module.exports = async (req, res) => {
  // Basic CORS for Expo/dev
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    // Verify Firebase ID token and use real UID
    const decoded = await requireAuth(req);
    const client_user_id = decoded.uid;

    const resp = await plaid.linkTokenCreate({
      user: { client_user_id },
      client_name: "Pouch",
      products: ["transactions"],      // keep lean for MVP
      country_codes: ["US"],
      language: "en",
    });

    return res.status(200).json({
      link_token: resp.data.link_token,
      expiration: resp.data.expiration,
    });
  } catch (e) {
    const msg = e?.response?.data || e?.message || "Failed to create link token";
    console.error("create_link_token error:", msg);
    return res.status(e.status || 500).json({ error: "Failed to create link token" });
  }
};