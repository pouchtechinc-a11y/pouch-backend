const { plaid } = require("./_lib/plaid");
const { requireAuth, itemsCol, tokensCol, txCol, mapTxn } = require("./_lib/util");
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
    let totalAdded = 0, totalModified = 0, totalRemoved = 0;

    for (const doc of itemsSnap.docs) {
      const item = doc.data();
      const priv = await tokensCol(decoded.uid, item.itemId).doc("private").get();
      if (!priv.exists) continue;

      const access_token = priv.data().access_token;
      let cursor = item.cursor || null;

      let has_more = true;
      const added = [], modified = [], removed = [];
      while (has_more) {
        const resp = await plaid.transactionsSync({
          access_token,
          cursor: cursor || undefined,
          count: 100,
        });
        const data = resp.data;
        added.push(...data.added);
        modified.push(...data.modified);
        removed.push(...data.removed);
        has_more = data.has_more;
        cursor = data.next_cursor;
      }

      const batch = db.batch();
      added.forEach((t) => batch.set(txCol(decoded.uid).doc(t.transaction_id), mapTxn(t), { merge: true }));
      modified.forEach((t) => batch.set(txCol(decoded.uid).doc(t.transaction_id), mapTxn(t), { merge: true }));
      removed.forEach((t) =>
        batch.set(txCol(decoded.uid).doc(t.transaction_id), {
          removed: true,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true })
      );
      await batch.commit();

      totalAdded += added.length;
      totalModified += modified.length;
      totalRemoved += removed.length;

      await itemsCol(decoded.uid).doc(item.itemId).set({
        cursor,
        lastSyncAt: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });
    }

    return res.status(200).json({ ok: true, totalAdded, totalModified, totalRemoved });
  } catch (e) {
    console.error("sync_transactions error:", e?.response?.data || e.message);
    return res.status(e.status || 500).json({ error: "Failed to sync transactions" });
  }
};