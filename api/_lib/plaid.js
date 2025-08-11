// api/_lib/plaid.js
const { Configuration, PlaidApi, PlaidEnvironments } = require("plaid");

// Use env, default to sandbox for safety
const env = (process.env.PLAID_ENV || "sandbox").toLowerCase();

const config = new Configuration({
  basePath: {
    sandbox: PlaidEnvironments.sandbox,
    development: PlaidEnvironments.development,
    production: PlaidEnvironments.production,
  }[env],
  baseOptions: {
    headers: {
      "PLAID-CLIENT-ID": process.env.PLAID_CLIENT_ID,
      "PLAID-SECRET": process.env.PLAID_SECRET,
    },
  },
});

const plaid = new PlaidApi(config);
module.exports = { plaid };