const crypto = require("crypto");

/**
 * Encrypt a string. key: 32-byte Buffer or string. options.iv: 16-byte IV (defaults to zeros).
 * options.mode: any OpenSSL cipher name (default "aes-256-cbc").
 */
function encrypt(text, key, options = {}) {
  const mode = options.mode || "aes-256-cbc";
  const iv = options.iv || Buffer.alloc(16);
  const k = Buffer.isBuffer(key) ? key : Buffer.from(String(key).padEnd(32, "0").slice(0, 32));
  const cipher = crypto.createCipheriv(mode, k, mode.includes("ecb") ? null : iv);
  return Buffer.concat([cipher.update(text, "utf8"), cipher.final()]).toString("base64");
}

function decrypt(data, key, options = {}) {
  const mode = options.mode || "aes-256-cbc";
  const iv = options.iv || Buffer.alloc(16);
  const k = Buffer.isBuffer(key) ? key : Buffer.from(String(key).padEnd(32, "0").slice(0, 32));
  const decipher = crypto.createDecipheriv(mode, k, mode.includes("ecb") ? null : iv);
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
}

module.exports = { encrypt, decrypt };
