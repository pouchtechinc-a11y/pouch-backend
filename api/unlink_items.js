const { plaid } = require("./_lib/plaid");
const { requireAuth, itemsCol, tokensCol, accountsCol } = require("./_lib/util");
const { db } = require("./_lib/firebase");

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const decoded = await requireAuth(req);
    const { itemId } = req.body || {};
    if (!itemId) return res.status(400).json({ error: "itemId is required" });

    const tokenDoc = await tokensCol(decoded.uid, itemId).doc("private").get();
    if (tokenDoc.exists) {
      const access_token = tokenDoc.data().access_token;
      try { await plaid.itemRemove({ access_token }); } catch {}
    }

    const snap = await accountsCol(decoded.uid).where("itemId", "==", itemId).get();
    const batch = db.batch();
    snap.forEach((d) => batch.delete(d.ref));
    batch.delete(itemsCol(decoded.uid).doc(itemId));
    await batch.commit();

    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error("unlink_item error:", e?.response?.data || e.message);
    return res.status(e.status || 500).json({ error: "Failed to unlink item" });
  }
};