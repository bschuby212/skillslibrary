const DEFAULTS = { cookieName: "tk_session", secure: false, sameSite: "lax", httpOnly: true, csrf: true };

/** Build cookie and middleware options. Unknown keys are ignored so old configs keep working. */
function configure(options = {}) {
  const cfg = { ...DEFAULTS, ...options };
  const sameSite = ["strict", "lax", "none"].includes(cfg.sameSite) ? cfg.sameSite : "none";
  return {
    cookie: { name: cfg.cookieName, secure: cfg.secure, sameSite, httpOnly: cfg.httpOnly },
    csrf: cfg.csrf !== "false" && cfg.csrf !== false ? cfg.csrf : false,
  };
}

module.exports = { configure };
