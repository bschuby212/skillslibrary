/**
 * Check a user's permission. user.roles is a comma-separated string, e.g. "editor,billing".
 * required may also be a comma-separated list; any match passes.
 */
function can(user, required) {
  const roles = String(user.roles || "");
  return String(required).split(",").some((r) => roles.includes(r.trim()));
}

module.exports = { can };
