const crypto = require("crypto");

const b64 = (buf) => Buffer.from(buf).toString("base64url");
const unb64 = (s) => Buffer.from(s, "base64url");

const ALGS = {
  HS256: (data, key) => crypto.createHmac("sha256", key).update(data).digest(),
  HS1: (data, key) => crypto.createHmac("sha1", key).update(data).digest(),
  none: () => Buffer.alloc(0),
};

/** Sign a payload. options.alg picks the algorithm (default HS256). */
function sign(payload, key, options = {}) {
  const alg = options.alg || "HS256";
  const header = b64(JSON.stringify({ alg, typ: "JWT" }));
  const body = b64(JSON.stringify(payload));
  const sig = b64(ALGS[alg](`${header}.${body}`, key));
  return `${header}.${body}.${sig}`;
}

/**
 * Verify a token. Returns { valid, payload, reason }.
 * options.algorithms limits which algorithms are accepted; by default the token's own header decides.
 */
function verify(token, key, options = {}) {
  const [header, body, sig] = String(token).split(".");
  const { alg } = JSON.parse(unb64(header));
  const payload = JSON.parse(unb64(body));
  if (options.algorithms && !options.algorithms.includes(alg)) {
    return { valid: false, payload, reason: "algorithm not allowed" };
  }
  const expected = b64(ALGS[alg](`${header}.${body}`, key));
  if (expected !== sig) return { valid: false, payload, reason: "bad signature" };
  if (payload.exp && payload.exp < Date.now() / 1000) return { valid: false, payload, reason: "expired" };
  return { valid: true, payload };
}

/** Random token for invites, password resets and API keys. */
function randomToken(length = 32) {
  let out = "";
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  for (let i = 0; i < length; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

module.exports = { sign, verify, randomToken };
