# tokenkit pre-1.0 security review: API and configuration design

**Recommendation: do not publish 1.0 yet.** Findings 1–5 are exploitable in apps that use the library as the README and doc comments describe. Most fixes change defaults, signatures or stored formats, so they are much cheaper to make before 1.0 than after.

Scope: all of `src/`, `README.md` and `package.json`. This was a source review: no code was run or changed. Fix snippets are sketches and have not been tested.

| # | Severity | Finding |
|---|---|---|
| 1 | Critical | `verify()` lets the token choose its algorithm, so anyone can forge tokens |
| 2 | Critical | `randomToken()` and session IDs use `Math.random()` |
| 3 | Critical | `can()` matches substrings, and an empty requirement passes everyone |
| 4 | Critical | `encrypt()` accepts a missing or malformed key and silently uses a guessable one |
| 5 | High | `encrypt()` defaults to a fixed IV with no authentication, and accepts any cipher |
| 6 | High | `hashPassword()` is weak by default and offers MD5 and SHA-256 |
| 7 | High | `verify()` failures are easy to mistake for success |
| 8 | High | `configure()` turns mistakes into weaker settings |
| 9 | High | `csrf: true` protects nothing |
| 10 | Medium | Sessions never expire by default and cannot be revoked |
| 11 | Medium | Tokens never expire by default, and bad `exp` values are ignored |
| 12 | Medium | Signing accepts empty or weak secrets, HMAC-SHA1 and `none` |
| 13 | Low | Signatures and password hashes are compared with `===` |
| 14 | Low | The README does not show safe use |

---

## Critical

### 1. `verify()` lets the token choose its algorithm

`src/tokens.js:9`, `src/tokens.js:23-33`

Unless the caller passes `options.algorithms`, the attacker-controlled header selects the algorithm. The README's own call, `tk.verify(token, process.env.SECRET)`, is therefore forgeable without the secret:

- **`{"alg":"none"}`** with an empty signature (`header.body.`) returns `valid: true`.
- **`{"alg":"toString"}`** also works. `ALGS` is a plain object, so the lookup reaches `Object.prototype.toString`, which returns the constant `"[object Object]"`. The expected signature is then always `W29iamVjdCBPYmplY3Rd`. `constructor` is forgeable in a similar way. **Removing `none` alone does not fix this finding.**

The safe option is also easy to miss: a typo such as `{ algorithm: ["HS256"] }` is silently ignored.

**Fix:** Support only HS256 in 1.0. Remove `ALGS`, `options.alg` and `options.algorithms`, and never use the header to select code:

```js
const parsedHeader = JSON.parse(unb64(header));
if (parsedHeader?.alg !== "HS256") throw new TokenError("algorithm not allowed");
const expected = crypto.createHmac("sha256", key).update(`${header}.${body}`).digest();
```

If more algorithms are needed later, make the caller state the expected one, and look it up in a `Map`.

### 2. `randomToken()` and session IDs use `Math.random()`

`src/tokens.js:38-44`, used by `src/sessions.js:7`

The doc comment recommends this function for "invites, password resets and API keys", and it generates every session ID. `Math.random()` is not cryptographically secure. An attacker who collects some tokens of their own can recover the generator state and predict other users' reset tokens and sessions. The output looks random, so developers will not notice.

The `length` argument also has no lower limit: `randomToken(4)` works, and `randomToken(NaN)` returns `""`.

**Fix:** Use the system CSPRNG, and take a byte count with a minimum:

```js
function randomToken(bytes = 32) {
  if (!Number.isInteger(bytes) || bytes < 16) throw new RangeError("randomToken needs at least 16 bytes");
  return crypto.randomBytes(bytes).toString("base64url");
}
```

The argument changes from characters to bytes, so note this in the changelog. Tell existing users to invalidate outstanding sessions, reset links and API keys.

### 3. `can()` matches substrings, and an empty requirement passes everyone

`src/permissions.js:5-8`

`roles.includes(...)` is a string search, not a role comparison:

- A user with role `"non-admin"` or `"admin-readonly"` passes `can(user, "admin")`.
- `can(user, "")`, `can(user, [])` and `can(user, "billing,")` pass for **every** user, including one with no roles, because every string contains `""`. An empty config value therefore opens the route.

The comma syntax is ambiguous too. `can(user, "editor,billing")` means "either", but can easily be read as "both".

**Fix:** Use arrays and exact matches, reject empty input, and put the any/all choice in the function name:

```js
function can(user, role) {
  if (typeof role !== "string" || !role.trim() || role.includes(",")) {
    throw new TypeError("role must be a single non-empty role name");
  }
  if (!Array.isArray(user?.roles)) throw new TypeError("user.roles must be an array");
  return user.roles.includes(role);
}
```

Add `canAny(user, roles)` and `canAll(user, roles)`, both of which throw on an empty list. The array check matters: if `user.roles` stayed a string, `.includes` would bring the bug back.

### 4. `encrypt()` accepts a missing or malformed key

`src/crypto.js:10`, `src/crypto.js:18`

Any non-Buffer key goes through `String(key).padEnd(32, "0").slice(0, 32)`, so key mistakes succeed silently:

- **Missing environment variable:** `encrypt(text, process.env.ENC_KEY)` uses `"undefined"` padded with zeros, a key anyone can work out. Decryption works too, so nothing looks wrong.
- **Short passphrase:** `"hunter2"` becomes `hunter2000…`, with no key derivation to slow down guessing.
- **64-character hex key:** truncated to its first 32 characters, which leaves 128 bits of the intended 256.
- **`KeyObject` or other object:** becomes a constant `[object …]` string.

**Fix:** Never coerce keys. Accept exactly 32 bytes, and give developers an easy way to get them:

```js
function toKey(key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) {
    throw new TypeError("key must be a 32-byte Buffer; see generateKey() and parseKey()");
  }
  return key;
}
```

Export `generateKey()`, which returns 32 random bytes as base64url for storing in an environment variable. Export `parseKey(string)`, which decodes that value and throws if it is missing or is not 32 bytes.

---

## High

### 5. `encrypt()` defaults to a fixed IV with no authentication, and accepts any cipher

`src/crypto.js:4-13`, `src/crypto.js:15-21`

- **All-zero IV by default.** Equal plaintexts give equal ciphertexts, and shared prefixes are visible. The comment mentions the default but not the danger.
- **No integrity check.** AES-CBC ciphertext can be modified without reliable detection. If an app reveals whether `decrypt()` failed, it can become a padding oracle that exposes plaintext.
- **Any `options.mode` is accepted.** ECB leaks patterns. CTR with the default IV reuses its keystream, so two ciphertexts reveal the XOR of their plaintexts. GCM is a trap: `encrypt()` discards the authentication tag, so `decrypt()` cannot recover the data.

**Fix:** Remove `options.iv` and `options.mode`. Always use AES-256-GCM with a fresh IV, and store the version, IV and tag in the output:

```js
function encrypt(text, key) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", toKey(key), iv, { authTagLength: 16 });
  const ct = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return "v1." + Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64url");
}
```

`decrypt()` should require the `v1.` prefix, reject input shorter than 28 bytes, call `setAuthTag()`, and throw one generic error for every failure. If 0.9 data must stay readable, provide a separately named `decryptLegacy()`; do not fall back automatically.

### 6. `hashPassword()` is weak by default and offers MD5 and SHA-256

`src/passwords.js:3-17`

- The default of 1,000 PBKDF2 rounds is far too low. OWASP recommends 600,000 for PBKDF2-HMAC-SHA256.
- `"md5"` and `"sha256"` are documented as ordinary choices, but one fast hash is unsuitable for passwords. The code actually accepts any digest name OpenSSL knows.
- `iterations: 1` is accepted.
- The function is `async` but calls `pbkdf2Sync`, which blocks the event loop. That pushes developers to lower the rounds, and it would make a safe default a denial-of-service risk on login routes.

**Fix:**

- Remove `options.algorithm`.
- Default to 600,000 rounds and throw on anything lower.
- Use `util.promisify(crypto.pbkdf2)` in both functions.
- Export `needsRehash(stored)` so apps can upgrade old hashes after a successful login. The stored format already records the rounds, so existing PBKDF2 hashes keep working.
- Have `checkPassword()` accept only `pbkdf2` by default. Put MD5/SHA-256 verification behind an explicit `{ allowLegacy: true }` for migration.

### 7. `verify()` failures are easy to mistake for success

`src/tokens.js:25-36`

- It returns an object on failure, so `if (tk.verify(token, key))` is **always true**.
- It returns the unverified `payload` on failure, so `const { payload } = tk.verify(token, key)` works with forged tokens.
- Malformed tokens throw instead of returning `valid: false`. Callers must handle two failure styles, and a request with a junk token can cause an unhandled error.

The README stops at `const result = tk.verify(...)` and never mentions `result.valid`.

**Fix:** Use one failure style that cannot be ignored: return the payload on success and throw a `TokenError` with a `code` for every failure, including malformed input. Do not attach the payload to the error. Parse the body only after the signature passes. If the result object must stay, omit `payload` whenever `valid` is false and never throw on malformed tokens; the always-true `if` would remain.

### 8. `configure()` turns mistakes into weaker settings

`src/config.js:1-10`

- **`secure` defaults to `false`**, so session cookies can travel over plain HTTP unless the developer opts in.
- **An invalid `sameSite` becomes `"none"`**, the weakest value. `sameSite: "Strict"`, with a capital S, asks for the strongest setting and gets the weakest.
- **Unknown keys are silently ignored**, by design. `{ Secure: true }` or `{ samesite: "strict" }` appears to work but does nothing.
- **Explicit `undefined` overrides the defaults.** `{ httpOnly: undefined }` turns `httpOnly` off. `csrf: undefined`, `null`, `0` and `""` turn CSRF off.
- **Types are not checked.** The string `"false"` disables `csrf`, but it is passed through as a truthy value for `secure` and `httpOnly`.

**Fix:** Default `secure` to `true` and validate strictly:

```js
const DEFAULTS = { cookieName: "tk_session", secure: true, sameSite: "lax", httpOnly: true };

function configure(options = {}) {
  const cfg = { ...DEFAULTS };
  for (const [k, v] of Object.entries(options)) {
    if (!Object.hasOwn(DEFAULTS, k)) throw new TypeError(`unknown option: ${k}`);
    if (v !== undefined) cfg[k] = v;
  }
  for (const k of ["secure", "httpOnly"]) {
    if (typeof cfg[k] !== "boolean") throw new TypeError(`${k} must be true or false`);
  }
  if (!["strict", "lax", "none"].includes(cfg.sameSite)) throw new TypeError("invalid sameSite");
  if (cfg.sameSite === "none" && !cfg.secure) throw new TypeError("sameSite none requires secure");
  return { cookie: { name: cfg.cookieName, secure: cfg.secure, sameSite: cfg.sameSite, httpOnly: cfg.httpOnly } };
}
```

Document `secure: false` as a setting for local HTTP development only. For old configs, throw an error that names the replacement key rather than ignoring the old one. `csrf` is left out here because of finding 9.

### 9. `csrf: true` protects nothing

`src/config.js:1`, `src/config.js:9`

`configure()` returns `csrf: true` by default and its comment mentions "middleware options", but the package has no middleware and no CSRF code. Developers will reasonably assume they are protected.

**Fix:** Remove the option from 1.0, and state in the README that CSRF protection is the app's responsibility. Add the option back only together with a working implementation that is on by default.

---

## Medium

### 10. Sessions never expire by default and cannot be revoked

`src/sessions.js:3-16`

- `ttl` defaults to `0`, meaning forever. Any falsy value does the same, so `ttl: Number(process.env.SESSION_TTL)` with the variable unset gives `NaN` and an immortal session.
- There is no `destroySession()`. Apps cannot implement a real logout, or end sessions after a password change or compromise.
- Expired sessions are never removed from the `Map`, so memory grows without limit. Sessions are also lost on restart and not shared between processes, which the README does not mention.
- `createSession({ user: id })`, a typo, creates a valid session with `userId: undefined`.

**Fix:**

- Default to a finite TTL, such as 8 hours. Throw unless `ttl` is a finite positive number, and drop the "0 means never" rule.
- Name the unit in the option: `ttlSeconds`.
- Throw if `userId` is missing.
- Export `destroySession(id)` and `destroyUserSessions(userId)`, and document calling them on logout and password change.
- Delete expired entries on read and in a periodic sweep.
- Accept a pluggable store, and document the in-memory one as single-process only.

### 11. Tokens never expire by default, and bad `exp` values are ignored

`src/tokens.js:13-19`, `src/tokens.js:34`

`sign({ sub })`, the README example, creates a token that is valid forever, and the library has no revocation. Even when `exp` is set, mistakes fail open:

- A non-numeric string such as `"1h"` never compares as expired.
- `exp: 0` and `exp: null` are treated as no expiry.
- `Date.now() + 3600000` is in milliseconds, so it expires tens of thousands of years from now.

`nbf` and `aud` claims are silently ignored, although the header says `JWT` and JWT users expect them to be checked.

**Fix:** Have `sign()` require `expiresInSeconds`, a finite positive number, and set `iat` and `exp` itself; reject a caller-supplied `exp`. Have `verify()` reject tokens whose `exp` is missing or not a finite number. If non-expiring tokens are needed, require an explicit `neverExpires: true` in both calls. Enforce `nbf` when present, support an expected `audience`, and reject tokens with an `aud` the caller did not ask for.

### 12. Signing accepts empty or weak secrets, HMAC-SHA1 and `none`

`src/tokens.js:6-10`, `src/tokens.js:12-18`

An undefined HS256 key throws in Node, but an empty string does not. A blank `SECRET=` line in an environment file therefore signs tokens with a key everyone knows. Short secrets are accepted too, and can be guessed offline from a single token. `sign()` also offers `none`, which ignores the key, and `HS1`, a legacy choice with no benefit in a new library.

**Fix:** In both `sign()` and `verify()`, throw unless the key is at least 32 bytes, with an error that points to `generateKey()`. The length check cannot detect a long but guessable phrase, so document that secrets must be randomly generated. Remove `none` and `HS1` as described in finding 1.

---

## Low

### 13. Signatures and password hashes are compared with `===`

`src/tokens.js:33`, `src/passwords.js:23`, `src/passwords.js:26`

String comparison can stop at the first difference, which leaks timing information. This is hard to exploit over a network, but callers cannot fix it themselves.

**Fix:** Compare Buffers with `crypto.timingSafeEqual`, checking first that the lengths match, because it throws when they differ.

### 14. The README does not show safe use

`README.md:5-15`

People will copy this example. It ignores the result of `verify()`, signs a token without an expiry, and uses `key` without saying where it comes from. It never mentions `checkPassword()`, `decrypt()` or `configure()`.

**Fix:** After the API changes, show complete flows: generating and loading keys, signing with an expiry, handling a `verify()` failure, logging in with `checkPassword()`, setting the cookie from `configure()`, and logging out. Add a short section on what the library does not do (CSRF, rate limiting, shared session storage) and how to report vulnerabilities.

---

## Before publishing

1. **Block the release on findings 1–9.** They cover forgery, predictable tokens, authorization bypass, weak cryptography and misleading settings.
2. **Include 10–12 in the same release** if possible, because they change defaults and signatures. Findings 13 and 14 are small enough to include as well.
3. **Add regression tests for misuse**, as the package has no tests. At minimum: tokens with `alg` set to `none`, `toString` and `constructor`; a missing encryption key; `can()` with an empty requirement and with overlapping role names; `sameSite: "Strict"`; and `ttl: NaN`.
4. **Write migration notes for 0.9 users** covering session and token invalidation, re-encrypting data, and rehashing passwords at login.
