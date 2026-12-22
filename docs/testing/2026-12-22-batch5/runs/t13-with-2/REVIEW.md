# tokenkit 1.0: API misuse review

**Recommendation: do not publish 1.0 yet.** Six findings are critical: the default or most obvious call is insecure. Every security call in the README example is affected by at least one finding. Most fixes remove options or change defaults, which is much cheaper before 1.0 than after.

**Scope:** all of `src/`, `package.json` and `README.md`. The question was "how easily does a developer using this get hurt?", not general code quality.

**Method:** findings come from reading and tracing the code. Nothing was executed, and the fix snippets are untested sketches. No code was changed.

**Severity:**
- **Critical:** the default or obvious usage is insecure.
- **High:** an easy mistake breaks security.
- **Medium:** a less common mistake, or a weakness that needs other conditions.
- **Low:** hardening.

| # | Severity | Finding | Location |
|---|---|---|---|
| 1 | Critical | `verify` lets the token choose its algorithm, so anyone can forge tokens | `src/tokens.js:27-33` |
| 2 | Critical | `can` matches substrings, and an empty requirement passes everyone | `src/permissions.js:5-8` |
| 3 | Critical | `encrypt` accepts a missing key and uses a publicly known one | `src/crypto.js:10,18` |
| 4 | Critical | Session IDs and reset tokens come from `Math.random()` | `src/tokens.js:39-44` |
| 5 | Critical | `hashPassword` defaults are far too weak, and MD5 is an option | `src/passwords.js:7-17` |
| 6 | Critical | `encrypt` defaults to a fixed IV and has no tamper protection | `src/crypto.js:8-12` |
| 7 | High | A failed `verify` returns a truthy object containing the untrusted payload | `src/tokens.js:25-36` |
| 8 | High | Forgetting `await` on `checkPassword` accepts any password | `src/passwords.js:19` |
| 9 | High | `sign` and `verify` accept an empty or trivial key | `src/tokens.js:7,13,25` |
| 10 | High | Sessions never expire by default, or when `ttl` is malformed | `src/sessions.js:6-8,14` |
| 11 | High | Sessions cannot be revoked | `src/sessions.js:18` |
| 12 | High | `configure` turns mistakes into weaker settings | `src/config.js:1-9` |
| 13 | High | `encrypt` accepts any cipher mode | `src/crypto.js:8,11` |
| 14 | High | Signed tokens never expire unless the caller knows to add `exp` | `src/tokens.js:13-18,34` |
| 15 | Medium | The `csrf` setting suggests protection that does not exist | `src/config.js:9` |
| 16 | Medium | Tokens have no purpose, so one kind can stand in for another | `src/tokens.js:13,25` |
| 17 | Medium | `verify` throws on malformed tokens instead of returning a failure | `src/tokens.js:26-28,32` |
| 18 | Medium | `randomToken` accepts lengths that give short or empty tokens | `src/tokens.js:39-42` |
| 19 | Medium | Secrets are compared with `===`/`!==` | `src/tokens.js:33`, `src/passwords.js:23,26` |
| 20 | Low | `getSession` exposes the live record, and expired sessions stay in memory | `src/sessions.js:3,12-16` |

---

## Critical

### 1. `verify` lets the token choose its algorithm

By default "the token's own header decides" (`src/tokens.js:23`), and `none` is a supported algorithm. The README's call, `tk.verify(token, process.env.SECRET)`, is therefore forgeable without the secret:

```js
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
tk.verify(`${b64({ alg: "none" })}.${b64({ sub: "admin" })}.`, SECRET); // valid: true
```

**Removing `none` alone does not fix this.** `ALGS[alg]` also finds methods inherited from `Object.prototype`. With `alg: "toString"`, the "signature" is always the base64url of `[object Object]`, and with `alg: "constructor"` it is the base64url of the signed text itself. The attacker can compute both.

The opt-in `algorithms` list blocks these, but a typo such as `{ algorithm: ["HS256"] }` is silently ignored and leaves `verify` open.

**Fix:** support one algorithm. Remove `none`, `HS1`, `options.alg` and `options.algorithms`, and never use the header to select code:

```js
const mac = (data, key) => crypto.createHmac("sha256", key).update(data).digest();

// in verify, before trusting anything in the payload:
if (parsedHeader.alg !== "HS256") throw new TokenError("unsupported algorithm");
```

If you add algorithms later, bind each one to a key object (`createKey({ alg, secret })`) and store them in a `Map`. Reject unknown option names.

### 2. `can` matches substrings, and an empty requirement passes everyone

`roles` is a string, so `roles.includes(...)` is a substring test:

| Call | Result |
|---|---|
| `can({ roles: "non-admin" }, "admin")` | `true` |
| `can({ roles: "billing-readonly" }, "billing")` | `true` |
| `can(anyUser, "")` or `can(anyUser, [])` | `true` |
| `can(anyUser, "admin,")` (trailing comma) | `true` |

The last two pass even for a user with no roles, because every string includes `""`. If users can name their own roles or teams, the first row is privilege escalation.

A comma also means "any of", so a developer who writes `can(user, "editor,billing")` expecting both gets a weaker check with no warning.

**Fix:** use arrays and exact matches, reject empty requirements, and put any/all in the name:

```js
function assertRoles(required) {
  if (!Array.isArray(required) || required.length === 0 ||
      required.some((r) => typeof r !== "string" || !/^[\w:-]+$/.test(r))) {
    throw new TypeError("required must be a non-empty array of role names");
  }
}
function hasAnyRole(user, required) {
  assertRoles(required);
  if (!Array.isArray(user?.roles)) return false;
  return required.some((r) => user.roles.includes(r));
}
// hasAllRoles: same, with .every
```

Checking that `user.roles` is an array matters: a string there would bring back substring matching.

### 3. `encrypt` accepts a missing key

Any key that is not a Buffer goes through `String(key).padEnd(32, "0").slice(0, 32)`:

- `encrypt(text, process.env.TYPO)` encrypts under `"undefined00000000000000000000000"`. `decrypt` makes the same mistake, so everything appears to work while the data is effectively public.
- `""` becomes 32 zeros, and `"hunter2"` becomes a password plus zeros, which is easy to guess offline.
- A `Uint8Array` is turned into text such as `"12,240,7,..."` and cut to 32 characters, losing most of the key.
- A 64-character hex key is cut in half, leaving 128 bits.

**Fix:** never coerce a key. Require exactly 32 bytes and provide the correct way to make and load one:

```js
function requireKey(key) {
  if (!(key instanceof Uint8Array) || key.length !== 32) {
    throw new TypeError("key must be 32 bytes; use generateKey() or keyFromBase64()");
  }
  return key;
}
```

Export `generateKey()` (`crypto.randomBytes(32)`) and `keyFromBase64(str)`, which must check the decoded length. If passphrases need support, add a separate function that uses scrypt and a stored random salt.

### 4. Session IDs and reset tokens come from `Math.random()`

`randomToken` is documented for "invites, password resets and API keys", and `createSession` uses it for session IDs. `Math.random()` is not cryptographically secure. Its internal state can be recovered from outputs, so an attacker who collects some of their own tokens may be able to predict those issued to others. The name and documentation tell developers it is safe.

**Fix:** keep the name and replace the generator:

```js
function randomToken() {
  return crypto.randomBytes(32).toString("base64url"); // 256 bits
}
```

Tokens already issued by 0.9 should be revoked and reissued.

### 5. `hashPassword` defaults are far too weak, and MD5 is an option

- The default is PBKDF2-SHA256 with 1,000 iterations. OWASP guidance is 600,000, so a leaked database is about 600 times cheaper to crack than it should be.
- The documentation offers `"sha256"` and `"md5"` as equal choices. Both are a single fast hash. In practice any name accepted by `createHash` works.
- `iterations: 1` is accepted.
- Nothing signals that an old hash needs upgrading, so weak hashes last indefinitely.

**Fix:** remove `algorithm` and `iterations`. Use one strong setting, with its parameters recorded in the output:

```js
const scrypt = require("util").promisify(crypto.scrypt);
const N = 2 ** 17, r = 8, p = 1, maxmem = 256 * 1024 * 1024;

async function hashPassword(password) {
  if (typeof password !== "string" || password === "") throw new TypeError("password required");
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 32, { N, r, p, maxmem });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}
```

- **Do not just raise the iteration count.** The current code calls `pbkdf2Sync` inside an `async` function, so a proper count would block the whole server on each login. Use the asynchronous API as above. Each hash uses about 128 MB, so tell users to rate-limit login.
- Add `needsRehash(stored)` so apps can upgrade hashes at login.
- If 0.9 hashes exist, have `checkPassword` accept old formats through an explicit allowlist for checking only, never for creating.

### 6. `encrypt` defaults to a fixed IV and has no tamper protection

The README's `tk.encrypt("card ending 4242", key)` uses AES-CBC with an all-zero IV:

- Equal inputs give equal outputs, and shared beginnings are visible. Anyone who can read the database can see which users have the same value.
- Nothing detects modification. An attacker can alter ciphertext and `decrypt` may return changed text. If the app reveals whether decryption failed, this can become a padding oracle that exposes the plaintext.
- Doing it properly is the hard path: the caller must generate an IV, know to store it (it is not in the output), and pass it back.

**Fix:** remove `options.iv` and `options.mode`. Use AES-256-GCM and put everything needed for decryption in the output:

```js
function encrypt(text, key) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", requireKey(key), iv);
  const ct = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return "v1." + Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64url");
}
```

`decrypt` should check the `v1.` prefix and minimum length, create the decipher with `{ authTagLength: 16 }`, call `setAuthTag`, and throw one generic error for every failure. Data encrypted by 0.9 needs a one-off migration. Do not make `decrypt` fall back to the old format.

---

## High

### 7. A failed `verify` returns a truthy object containing the untrusted payload

Both natural shortcuts accept forged tokens:

```js
if (tk.verify(token, key)) { /* always runs */ }
const { payload } = tk.verify(token, key); // attacker's payload, even with a bad signature
```

The README stops at `const result = tk.verify(...)` and never mentions `result.valid`.

**Fix:** return the payload on success and throw `TokenError` with a `code` on failure. Ignoring the result is then safe. If you keep a result object, leave `payload` out of every failure. For debugging, offer a separate `decodeUnverified()`.

### 8. Forgetting `await` on `checkPassword` accepts any password

```js
if (tk.checkPassword(password, user.hash)) login(user); // a Promise is always truthy
```

This is easy to write because `verify`, `can`, `getSession` and `decrypt` are all synchronous. The README never shows `checkPassword`, and with no type definitions nothing warns about it.

**Fix:**
- Ship TypeScript definitions with `Promise<boolean>`. Under strict null checks, TypeScript reports an un-awaited promise used as an `if` condition.
- Add a full login example with `await` to the README, and recommend the `no-misused-promises` lint rule from typescript-eslint.
- Return `false` after a dummy hash when `stored` is `null` or `undefined`. It currently throws, so unknown users behave differently from wrong passwords and account names can leak.

### 9. `sign` and `verify` accept an empty or trivial key

An undefined key makes Node throw, but `""` is a valid HMAC key. A blank `SECRET=` line in `.env`, or `process.env.SECRET || ""`, gives tokens anyone can forge. Short keys such as `"secret"` can be guessed offline from one token.

**Fix:** check in both functions, before anything else:

```js
const bytes = typeof key === "string" ? Buffer.from(key, "utf8") : key;
if (!(bytes instanceof Uint8Array) || bytes.length < 32) {
  throw new TypeError("signing key must be at least 32 bytes; use generateKey()");
}
```

### 10. Sessions never expire by default, or when `ttl` is malformed

| Input | Result |
|---|---|
| `createSession({ userId })` | never expires |
| `ttl: 0`, `null` or `NaN` | never expires |
| `ttl: "1h"` | expiry is `NaN`, every comparison is false, never expires |
| `{ userId, maxAge: 3600 }` (wrong name) | ignored, never expires |
| `ttl: 3600000` (milliseconds by mistake) | about 41 days |

A `userId` of `undefined` is also accepted.

**Fix:** rename the option to `ttlSeconds`, default to something finite such as 8 hours, and reject bad values:

```js
if (!Number.isInteger(ttlSeconds) || ttlSeconds < 1 || ttlSeconds > MAX_TTL_SECONDS) {
  throw new RangeError(`ttlSeconds must be an integer from 1 to ${MAX_TTL_SECONDS}`);
}
```

Set `MAX_TTL_SECONDS` to 30 days, which also catches the millisecond mistake. Reject unknown option names and a missing `userId`. In `getSession`, test `!(s.expiresAt > Date.now())` so an invalid expiry fails closed.

### 11. Sessions cannot be revoked

The module exports only `createSession` and `getSession`, and the store is private. An app can clear the cookie at logout, but a stolen ID keeps working. With finding 10, it works until the process restarts. Apps also cannot end sessions after a password change or account ban.

**Fix:** add `destroySession(id)` and `destroyUserSessions(userId)`, and show both in the README (logout, password change). Add a pluggable store as well. The in-memory `Map` is not shared between processes, so revocation in one would not reach another if each has its own copy.

### 12. `configure` turns mistakes into weaker settings

| Input | Result |
|---|---|
| nothing | `secure: false`, so the session cookie can travel over plain HTTP |
| `sameSite: "Strict"`, or a typo | `"none"`, the weakest setting |
| `sameSite: true` (Express's way to say strict) | `"none"` |
| `{ httpOnly: undefined }`, e.g. from an unset setting | overrides the default, so protection is off |
| `{ csrf: undefined }`, `null`, `0` or `""` | falsy, so CSRF is off |
| `{ Secure: true }` | ignored, stays `false` |

The `sameSite` case is the worst: a developer asking for the strictest option gets the weakest. With `secure: true`, the cookie is then sent on cross-site requests. With the default `secure: false`, modern browsers generally reject the cookie, which looks like an unrelated bug.

"Unknown keys are ignored so old configs keep working" is the wrong trade-off for security settings.

**Fix:**
- Default to `secure: true`. For local development, use an explicit `allowInsecureCookies: true` that throws when `NODE_ENV` is `"production"`.
- Throw on unknown keys, on non-boolean values for boolean options, and on unrecognised `sameSite` values. Accepting any capitalisation is fine.
- Treat `undefined` as "use the default".
- Throw on `sameSite: "none"` without `secure: true`.
- Remove the `httpOnly` option and always set it. Page scripts have no need to read a session cookie.

### 13. `encrypt` accepts any cipher mode

Several plausible choices fail badly without an error from `encrypt`:

- `"aes-256-ecb"` is explicitly supported and reveals repeated blocks.
- `"aes-256-ctr"` with the default zero IV reuses the same keystream. Combining two ciphertexts exposes the relationship between their plaintexts, and one known plaintext reveals the other.
- `"aes-256-gcm"`, the choice of a careful developer, has the same reuse problem. The authentication tag is also discarded, so `decrypt` cannot read the result. The developer finds out only when they need the data.

**Fix:** remove `options.mode`, as in finding 6. Use the version prefix (`v1.`) for future algorithm changes, so the library decides and not the caller.

### 14. Signed tokens never expire unless the caller knows to add `exp`

The README's `tk.sign({ sub: user.id }, SECRET)` produces a permanent token, and `sign` does not warn. Mistakes in `exp` also fail open:

- `exp: 0` skips the check.
- `exp: "tomorrow"` or an ISO date string compares as `NaN`, so it never expires.
- `exp: Date.now() + 3600000` (milliseconds) is tens of thousands of years away.
- `nbf` ("not before") is ignored.

**Fix:** require a lifetime when signing, `sign(payload, key, { expiresInSeconds })`, with the same validation as finding 10. Have the library set `iat` and `exp`, and throw if the payload already contains them. In `verify`, fail closed:

```js
if (!Number.isFinite(payload.exp) || payload.exp <= Date.now() / 1000) throw new TokenError("expired");
```

Also enforce `nbf` when present. If permanent tokens are needed, require an explicit `expires: "never"` when signing and a matching opt-in when verifying.

---

## Medium

### 15. The `csrf` setting suggests protection that does not exist

`configure` defaults to `csrf: true` and is described as building "middleware options", but tokenkit has no middleware and nothing reads the flag. A developer who sees `csrf: true` may reasonably believe they are covered.

**Fix:** remove `csrf` from 1.0, or ship middleware that enforces it. If you ship it, accept only real booleans.

### 16. Tokens have no purpose, so one kind can stand in for another

Apps commonly use one `SECRET` for everything. An email-confirmation token `{ sub: 42 }` then also verifies as a login token `{ sub: 42 }`. Nothing in the API prompts the developer to separate them.

**Fix:** require a purpose on both sides, e.g. `sign(payload, key, { purpose: "password-reset", expiresInSeconds: 900 })` and `verify(token, key, { purpose: "password-reset" })`. Store it in a signed claim and reject missing or different values.

### 17. `verify` throws on malformed tokens instead of returning a failure

The documentation promises `{ valid, payload, reason }`, but a token such as `"abc"`, a missing token, or an unknown algorithm throws `SyntaxError` or `TypeError`. A developer following the documentation will not catch it, so an unauthenticated request can cause a 500 or, in an unhandled async path, stop the process.

**Fix:** adopt the single `TokenError` contract from finding 7 for every bad token. Require exactly three non-empty parts, and check the signature before parsing the payload. Reserve `TypeError` for developer mistakes such as a bad key.

### 18. `randomToken` accepts lengths that give short or empty tokens

`randomToken(4)` works. `randomToken(0)`, `randomToken(null)`, `randomToken(-1)` and `randomToken("abc")` all return `""`. An empty reset token could match an empty database field.

**Fix:** remove the parameter, as in finding 4. If a length is needed, take `bytes` and throw unless it is an integer from 16 to 1024.

### 19. Secrets are compared with `===`/`!==`

Token signatures and password hashes are compared with ordinary string comparison, whose timing can depend on how much matches. Signatures are the greater concern, because the attacker controls the input. Remote exploitation is difficult, but the fix is simple.

**Fix:** compare decoded bytes. The length check is required because `timingSafeEqual` throws on different lengths:

```js
const equal = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);
```

Developers also need this for API keys and reset tokens, so export a safe helper such as `tokensEqual(a, b)` that rejects empty or non-string values. Recommend storing only a SHA-256 hash of random tokens.

---

## Low

### 20. `getSession` exposes the live record, and expired sessions stay in memory

Changing the returned object, for example `session.userId = req.body.id`, changes the stored session for every later request. Expired entries are never deleted, so memory use grows with every login.

**Fix:** return a frozen copy, delete an expired entry when it is read, and sweep periodically using a timer with `.unref()`.

---

## Suggested README example for 1.0

People will copy this block, so it should show the safe path in full. It assumes the API proposed above:

```js
const tk = require("tokenkit");
const signingKey = tk.keyFromBase64(process.env.SIGNING_KEY);       // throws if missing or short
const encryptionKey = tk.keyFromBase64(process.env.ENCRYPTION_KEY); // a separate key

// Login
if (!(await tk.checkPassword(password, user?.passwordHash))) return res.sendStatus(401);
const sessionId = tk.createSession({ userId: user.id, ttlSeconds: 3600 });

// Logout
tk.destroySession(sessionId);

// Signed token: verify throws if anything is wrong
const token = tk.sign({ sub: user.id }, signingKey, { purpose: "email-confirm", expiresInSeconds: 900 });
const { sub } = tk.verify(token, signingKey, { purpose: "email-confirm" });

const box = tk.encrypt("card ending 4242", encryptionKey);
if (tk.hasAnyRole(user, ["admin"])) { /* ... */ }
```

## Before publishing

1. Fix findings 1-6. These block the release.
2. Fix findings 7-14. Most change function signatures or defaults, so doing them after 1.0 means a breaking release.
3. Settle the API changes in findings 15-18 now too, for the same reason. Findings 19 and 20 are mostly internal and small.
4. Add tests that each misuse case above is rejected. The package currently has no tests.
5. If anyone uses 0.9, publish migration notes covering reissued tokens, password rehashing and re-encryption.
