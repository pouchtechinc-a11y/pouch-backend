// backend/_lib/cors.js
module.exports = function withCors(handler) {
  return async (req, res) => {
    const allowedOrigins = [
      "http://localhost:19006", // Expo Web
      "http://localhost:3000",  // Local React/Web
      "https://your-frontend-domain.vercel.app", // Production frontend
    ];

    const origin = req.headers.origin;
    if (allowedOrigins.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
    } else {
      res.setHeader("Access-Control-Allow-Origin", "*"); // Fallback for dev
    }

    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET,POST,OPTIONS"
    );
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type,Authorization"
    );

    // Preflight request handling
    if (req.method === "OPTIONS") {
      return res.status(200).end();
    }

    return handler(req, res);
  };
};