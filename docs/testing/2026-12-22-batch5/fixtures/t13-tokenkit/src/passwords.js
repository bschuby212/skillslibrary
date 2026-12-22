const crypto = require("crypto");

/**
 * Hash a password. options.algorithm: "pbkdf2" (default), "sha256" or "md5".
 * options.iterations: pbkdf2 rounds (default 1000).
 */
async function hashPassword(password, options = {}) {
  const algorithm = options.algorithm || "pbkdf2";
  const salt = crypto.randomBytes(16).toString("hex");
  if (algorithm === "pbkdf2") {
    const iterations = options.iterations || 1000;
    const hash = crypto.pbkdf2Sync(password, salt, iterations, 32, "sha256").toString("hex");
    return `pbkdf2$${iterations}$${salt}$${hash}`;
  }
  const hash = crypto.createHash(algorithm).update(salt + password).digest("hex");
  return `${algorithm}$${salt}$${hash}`;
}

async function checkPassword(password, stored) {
  const parts = stored.split("$");
  if (parts[0] === "pbkdf2") {
    const [, iterations, salt, hash] = parts;
    return crypto.pbkdf2Sync(password, salt, Number(iterations), 32, "sha256").toString("hex") === hash;
  }
  const [algorithm, salt, hash] = parts;
  return crypto.createHash(algorithm).update(salt + password).digest("hex") === hash;
}

module.exports = { hashPassword, checkPassword };
