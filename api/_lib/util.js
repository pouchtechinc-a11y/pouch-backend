const { admin, db } = require("./firebase");

// Expect Authorization: Bearer <Firebase ID token>
function requireAuth(req) {
  const auth = req.headers.authorization || "";
  const [, token] = auth.split(" ");
  if (!token) {
    const err = new Error("Missing Bearer token");
    err.status = 401;
    throw err;
  }
  return admin.auth().verifyIdToken(token);
}

const userDoc   = (uid) => db.collection("users").doc(uid);
const itemsCol  = (uid) => userDoc(uid).collection("plaid_items");
const tokensCol = (uid, itemId) => itemsCol(uid).doc(itemId).collection("tokens_private");
const accountsCol = (uid) => userDoc(uid).collection("accounts");
const txCol       = (uid) => userDoc(uid).collection("transactions");

function mapTxn(t) {
  return {
    transactionId: t.transaction_id,
    accountId: t.account_id,
    name: t.name,
    merchant_name: t.merchant_name || null,
    amount: t.amount,
    isoCurrencyCode: t.iso_currency_code || "USD",
    date: t.date, // yyyy-mm-dd
    authorized_date: t.authorized_date || null,
    category: t.category || [],
    category_id: t.category_id || null,
    pending: !!t.pending,
    payment_channel: t.payment_channel || null,
    website: t.website || null,
    removed: false,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };
}

module.exports = {
  requireAuth,
  userDoc,
  itemsCol,
  tokensCol,
  accountsCol,
  txCol,
  mapTxn,
};
