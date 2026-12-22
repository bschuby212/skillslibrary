# tokenkit 1.0 pre-release security review

**Recommendation: do not publish 1.0 yet.** Used exactly as the README shows, the library accepts forged tokens, issues predictable session IDs and grants roles by substring match. Most fixes change defaults or remove options, so they are far cheaper to make before 1.0 than after.

Scope: API and configuration design of everything in `src/`, plus the README. Findings come from reading the source; nothing was executed and no code was changed.

| # | Severity | Finding | Location |
|---|---|---|---|
| 1 | Critical | `verify` lets the token choose its algorithm, so anyone can forge tokens | `src/tokens.js:25-33` |
| 2 | Critical | `randomToken` (and every session ID) uses `Math.random()` | `src/tokens.js:39-44`, `src/sessions.js:7` |
| 3 | Critical | `can` matches substrings, and an empty requirement passes everyone | `src/permissions.js:5-8` |
| 4 | Critical | `encrypt` turns a missing or malformed key into a guessable one | `src/crypto.js:10`, `:18` |
| 5 | High | `encrypt` uses a fixed zero IV, no authentication, and any cipher | `src/crypto.js:7-13` |
| 6 | High | `hashPassword` is weak by default and offers MD5 | `src/passwords.js:7-17` |
| 7 | High | `verify` failures are truthy and include the untrusted payload | `src/tokens.js:30-34` |
| 8 | High | Sessions never expire by default, or when `ttl` is invalid | `src/sessions.js:6-8`, `:14` |
| 9 | High | Sessions cannot be revoked | `src/sessions.js:18` |
| 10 | High | `configure` turns bad input into weaker settings, silently | `src/config.js:3-6` |
| 11 | High | `csrf: true` protects nothing | `src/config.js:1`, `:9` |
| 12 | Medium | Cookies are not `Secure` by default | `src/config.js:1` |
| 13 | Medium | Tokens never expire unless the caller knows to add `exp` | `src/tokens.js:13`, `:34` |
| 14 | Medium | Empty and short signing secrets are accepted | `src/tokens.js:7`, `:13`, `:25` |
| 15 | Medium | `verify` throws on malformed tokens | `src/tokens.js:26-32` |
| 16 | Medium | A forgotten `await` on `checkPassword` accepts any password | `src/passwords.js:19` |
| 17 | Low | Secrets are compared with `===` | `src/tokens.js:33`, `src/passwords.js:23`, `:26` |

---

## Critical

### 1. `verify` lets the token choose its algorithm

By default the attacker-controlled header selects the algorithm, and `none` is supported. The README call, `tk.verify(token, process.env.SECRET)`, accepts this token for any payload, without the secret:

```
base64url({"alg":"none"}) + "." + base64url({"sub":"admin"}) + "."
```

**Deleting `none` is not enough.** `ALGS[alg]` also finds inherited `Object.prototype` members. With `alg: "constructor"`, the "signature" is just the base64url of the signed text; with `alg: "toString"`, it is the base64url of `[object Object]`. Both can be computed without the key.

The safe behaviour exists (`options.algorithms`), but developers must know to ask for it.

**Fix:** Support HS256 only. Remove `none`, `HS1`, `options.alg` and `options.algorithms`. In `verify`, reject any header whose `alg` is not exactly `"HS256"`, and always compute HMAC-SHA256 regardless of the header:

```js
if (alg !== "HS256") return { valid: false, reason: "algorithm not allowed" };
const expected = crypto.createHmac("sha256", key).update(`${header}.${body}`).digest();
```

If more algorithms are added later, bind the algorithm to the key on the verifying side, and store the table in a `Map` or null-prototype object.

### 2. `randomToken` is predictable

It is documented for "invites, password resets and API keys", and `createSession` uses it for session IDs. `Math.random()` is not cryptographically secure: its internal state can be recovered from observed outputs. Someone who collects tokens issued to themselves may be able to predict other users' reset tokens or sessions. Nothing in the output hints at the problem.

The `length` argument also accepts unsafe values such as `4`, and `0` returns an empty string.

**Fix:** Use the system CSPRNG and enforce a minimum size:

```js
function randomToken(bytes = 32) {
  if (!Number.isInteger(bytes) || bytes < 16) throw new RangeError("randomToken needs at least 16 bytes");
  return crypto.randomBytes(bytes).toString("base64url");
}
```

This changes the argument from characters to bytes; document that. If the character meaning must stay, keep the loop with `crypto.randomInt(chars.length)` and require at least 22 characters. Existing tokens and sessions should be invalidated on upgrade.

### 3. `can` grants permissions by substring

`roles.includes(...)` runs on a string, not a list:

- `can({ roles: "non-admin" }, "admin")` returns `true`; so does `"billing-admin"`.
- `can(user, "")`, `can(user, [])` and `can(user, "editor,")` return `true` for **everyone**, including users with no roles, because every string includes `""`. A missing config value or trailing comma therefore opens the check.

A comma-separated `required` is also ambiguous at the call site: `can(user, "admin,billing")` can easily be read as "both", but means "either".

**Fix:** Compare whole role names, take arrays, and fail closed. Put any/all in the function name:

```js
function can(user, role) {
  if (typeof role !== "string" || !role || role.includes(",")) throw new TypeError("role must be one non-empty role name");
  return Array.isArray(user?.roles) && user.roles.includes(role);
}
// plus canAny(user, [..]) and canAll(user, [..]), both throwing on an empty list
```

Throw if `user.roles` is a string, so existing callers get a clear migration error rather than a silent denial.

### 4. `encrypt` turns bad keys into guessable keys

Any non-Buffer key is stringified, padded with `"0"` and cut to 32 characters. No error is raised in these cases:

| Developer passes | Actual key |
|---|---|
| `undefined` (env var not set) | `"undefined"` + 23 zeros, public knowledge |
| `""` | 32 `"0"` characters |
| `"hunter2"` | `hunter2` + zeros, trivially brute-forced |
| A `KeyObject` | A fixed `"[object ...]"` string, padded |
| A plain `Uint8Array` | The first 32 characters of `"12,200,7,..."`, about 9 bytes of the key |
| 64 hex characters (a proper 256-bit key) | The first 32 hex characters, only 128 bits |

An unset environment variable is the likeliest case, and encryption appears to work normally.

**Fix:** Accept only a 32-byte `Buffer`/`Uint8Array` (or a secret `KeyObject` of that size) and throw otherwise. Never pad or truncate. Export `generateKey()` and a strict `parseKey(base64)` for environment variables. If passphrases are needed, offer a separate function using scrypt with a random salt stored in the output.

## High

### 5. `encrypt` defaults are unsafe and its options are worse

- **Fixed IV.** With the zero default, equal plaintexts give equal ciphertexts, and shared prefixes are visible. With `mode: "aes-256-ctr"` the keystream is reused, so two ciphertexts reveal the XOR of their plaintexts.
- **The IV is not in the output.** A developer who does pass one must store it separately, which encourages hardcoding it.
- **No authentication.** CBC ciphertext can be modified undetected, and `decrypt` throwing on bad padding can give attackers a padding oracle.
- **`mode` accepts any cipher**, with explicit support for ECB. Choosing the better option, `aes-256-gcm`, fails: `encrypt` discards the auth tag, so `decrypt` always throws.

**Fix:** Remove `options.mode` and `options.iv`. Always use AES-256-GCM with a fresh `crypto.randomBytes(12)` IV and return one versioned string containing everything `decrypt` needs, e.g. `v1.<iv>.<tag>.<ciphertext>`. In `decrypt`, require a 16-byte tag, call `setAuthTag`, and throw one generic error on any failure. If 0.9 data must be readable, provide a separately named `decryptLegacy`, never an automatic fallback.

### 6. `hashPassword` is weak by default

The default of 1,000 PBKDF2 rounds is about 600 times below current OWASP guidance (600,000 for PBKDF2-SHA256). The documented `"sha256"` and `"md5"` choices are single fast hashes, unsuitable for passwords. Because `algorithm` goes straight to `createHash`, other fast hashes work too, and `iterations: 1` is accepted.

Raising the count alone causes another problem: `pbkdf2Sync` blocks the event loop despite the `async` signature, so login traffic could stall the server.

**Fix:** Remove `options.algorithm`. Use the asynchronous `crypto.pbkdf2` with 600,000 iterations (or async `crypto.scrypt` with N=2^17, r=8, p=1, and `maxmem` raised to suit). Let callers raise the cost, but throw below the default. Add `needsRehash(stored)` so apps can upgrade old hashes at login. `checkPassword` should recognise only an explicit list of formats, with MD5/SHA-256 accepted, if at all, solely for migration.

### 7. `verify` failures look like successes

`verify` returns an object in every case, so `if (tk.verify(token, secret))` is always true. Failed results also carry the decoded payload, so this natural code trusts a forged token:

```js
const { payload } = tk.verify(token, secret);
loadUser(payload.sub);
```

The README shows `const result = tk.verify(...)` and never mentions `valid`.

**Fix:** Return the payload on success and throw a `TokenError` with a `code` (`"expired"`, `"bad_signature"`, ...) on failure; ignoring the result is then safe. If a non-throwing form is wanted, return `null` on failure. At minimum, omit `payload` from every failure and show the `valid` check in the README. Anyone needing unverified contents should have to call something named `decodeUnverified`.

### 8. Sessions never expire by default or on bad input

`ttl` defaults to `0`, meaning forever. Mistakes also produce immortal sessions: `Number(process.env.UNSET)` is `NaN` and becomes `Infinity`, while `ttl: "1h"` makes `expiresAt` `NaN`, and `NaN < Date.now()` is false. Passing milliseconds silently gives a lifetime 1,000 times too long.

**Fix:** Default to a finite lifetime (e.g. 8 hours). Rename to `ttlSeconds`, require a positive finite number, enforce a maximum (e.g. 30 days), and throw otherwise. Drop the `0` sentinel; if non-expiring sessions are essential, require an explicit `neverExpires: true`. Write the check to fail closed: `if (!s || !(s.expiresAt > Date.now())) return null;`.

### 9. Sessions cannot be revoked

There is no destroy function and the store is private. Developers can only clear the cookie on logout, leaving a stolen ID valid. They also cannot end sessions after a password change. Expired entries are never deleted either, so memory grows without limit, and the in-process store silently fails to share sessions across processes.

**Fix:** Before 1.0, add `destroySession(id)`, `destroyUserSessions(userId)` and `rotateSession(id)` (for login and privilege changes). Delete expired entries on read and sweep periodically. Make the store pluggable, and document the in-memory one as development/single-process only.

### 10. `configure` silently weakens settings

- An unrecognised `sameSite` becomes `"none"`, the **weakest** value. `"Strict"`, the capitalisation used in the HTTP header, triggers this, so asking for the strongest setting yields the weakest.
- Unknown keys are ignored by design, so `{ httponly: true }`, `{ samesite: "strict" }` or `{ Secure: true }` have no effect and give no warning.
- Explicit `undefined` overrides defaults in the spread: `{ httpOnly: undefined }` disables `httpOnly`, and `{ sameSite: undefined }` gives `"none"`.
- Types are unchecked: `secure: "false"` from an environment variable is truthy, and `csrf: ""` or `csrf: 0` is falsy.

**Fix:** Validate and throw. Reject unknown keys, naming the key and closest match; support old names through an explicit deprecated-alias list. Skip `undefined` values when merging. Require real booleans. Accept `sameSite` case-insensitively and throw on anything else. Reject `sameSite: "none"` unless `secure` is `true`.

### 11. `csrf: true` protects nothing

`configure` returns a `csrf` flag, on by default, and describes its result as "middleware options". The package contains no middleware and no CSRF function. Developers will reasonably assume they are protected.

**Fix:** Remove `csrf` from 1.0, or ship the feature: middleware that checks a session-bound token (or `Origin`/`Sec-Fetch-Site`) on state-changing requests. If it ships, only literal `false` should disable it, preferably under an unmistakable name such as `dangerouslyDisableCsrf`.

## Medium

### 12. Cookies are not `Secure` by default

With `secure: false`, session cookies can be sent over plain HTTP. Nothing warns developers who deploy without changing it.

**Fix:** Default to `secure: true` and require an explicit `secure: false` for plain-HTTP development. Consider a `__Host-` cookie name by default, with `path: "/"` and no `domain`.

### 13. Tokens never expire unless the caller adds `exp`

The README example signs a token that is valid until the secret changes. `sign` neither requires nor mentions expiry. Mistakes fail open in `verify`: `exp: "tomorrow"` never expires, `exp: 0` is ignored, and `exp` in milliseconds lasts for millennia. `nbf` is ignored entirely.

**Fix:** Make `expiresInSeconds` a required, validated `sign` option and set `iat` and `exp` internally. In `verify`, reject a missing or non-numeric `exp`, and enforce `nbf` when present. Also support expected `audience`/`purpose` checks, so a token issued for one use (email confirmation) cannot serve as another (login) under the same secret.

### 14. Empty and short signing secrets are accepted

`undefined` makes HMAC signing throw, but an empty string (`SECRET=` in an env file) works, letting anyone sign tokens. Short secrets can be brute-forced offline from a single token.

**Fix:** In both `sign` and `verify`, throw unless the key is at least 32 bytes. Point the error message to `generateKey()`, and show key generation in the README. Recommend different keys for signing and encryption.

### 15. `verify` throws on malformed tokens

Although it promises `{ valid, payload, reason }`, inputs such as `"abc"`, invalid JSON or an unknown `alg` throw raw errors. Developers following the documented contract will not catch them, so an unauthenticated request can cause 500s or, in an unhandled async path, end the process.

**Fix:** Require exactly three non-empty segments, handle all parsing errors, and report them through the single failure path chosen in finding 7. Check the signature before parsing the payload.

### 16. A forgotten `await` on `checkPassword` accepts any password

`if (tk.checkPassword(pw, stored))` tests a Promise, which is always truthy. The README does not show `checkPassword` at all.

**Fix:** Add a README login example with `await`. Ship TypeScript declarations (`Promise<boolean>`) so the compiler and the `no-misused-promises` lint rule can flag the mistake. For a stronger guarantee, offer `assertPassword`, which rejects on mismatch, though it must also be awaited.

## Low

### 17. Secrets are compared with `===`

Signature and password-hash comparisons can leak timing information. Remote exploitation is difficult, but developers expect a security library to handle this.

**Fix:** Decode both sides to Buffers, check that lengths match, then use `crypto.timingSafeEqual`.

---

## README changes to ship with the fixes

The README will be copied verbatim, so its example should be safe as written:

- Show handling of a failed `verify`, and a token expiry.
- Show where `key` comes from; it is currently undefined in the example.
- Show the whole login flow: `await checkPassword`, `createSession`, setting the cookie from `configure()`, and logout through `destroySession`.
- Add a 0.9 to 1.0 migration note covering removed options, session/token invalidation, password rehashing and legacy decryption.

## Suggested order

1. **Block the release:** 1-11. Findings 1-3 are small, contained changes; do those first.
2. **Also settle before 1.0, because they change the API or defaults:** 12-15.
3. **Can follow without breaking anyone:** 16-17, though both are small enough to include now.
