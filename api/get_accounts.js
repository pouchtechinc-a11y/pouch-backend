const { plaid } = require("./_lib/plaid");
const { requireAuth, itemsCol, tokensCol, accountsCol } = require("./_lib/util");
const { admin, db } = require("./_lib/firebase");

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const decoded = await requireAuth(req);
    const itemsSnap = await itemsCol(decoded.uid).get();
    const results = [];

    for (const doc of itemsSnap.docs) {
      const item = doc.data();
      const priv = await tokensCol(decoded.uid, item.itemId).doc("private").get();
      if (!priv.exists) continue;

      const access_token = priv.data().access_token;
      const accountsResp = await plaid.accountsGet({ access_token });
      const { accounts } = accountsResp.data;

      const batch = db.batch();
      accounts.forEach((a) => {
        const ref = accountsCol(decoded.uid).doc(a.account_id);
        batch.set(ref, {
          accountId: a.account_id,
          itemId: item.itemId,
          name: a.name,
          official_name: a.official_name || null,
          mask: a.mask || null,
          type: a.type,
          subtype: a.subtype,
          balances: a.balances,
          institutionName: item?.institution?.name || null,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });
      });
      await batch.commit();

      results.push(...accounts);
    }

    return res.status(200).json({ accounts: results });
  } catch (e) {
    console.error("get_accounts error:", e?.response?.data || e.message);
    return res.status(e.status || 500).json({ error: "Failed to get accounts" });
  }
};