const { randomToken } = require("./tokens");

const store = new Map();

/** Create a session. ttl is in seconds; 0 means the session never expires. */
function createSession({ userId, ttl = 0 }) {
  const id = randomToken(24);
  store.set(id, { userId, expiresAt: ttl ? Date.now() + ttl * 1000 : Infinity });
  return id;
}

function getSession(id) {
  const s = store.get(id);
  if (!s || s.expiresAt < Date.now()) return null;
  return s;
}

module.exports = { createSession, getSession };
