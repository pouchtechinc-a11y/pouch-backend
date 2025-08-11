const { plaid } = require("./_lib/plaid");
const { requireAuth } = require("./_lib/util");

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    // Verify the Firebase ID token (ensures only signed-in users call this)
    const decoded = await requireAuth(req);
    const { public_token } = req.body || {};
    if (!public_token) return res.status(400).json({ error: "public_token is required" });

    const exchange = await plaid.itemPublicTokenExchange({ public_token });
    // { access_token, item_id, request_id }
    return res.status(200).json(exchange.data);
  } catch (e) {
    console.error("exchange_public_token error:", e?.response?.data || e.message);
    return res.status(e.status || 500).json({ error: "Failed to exchange public token" });
  }
};