# tokenkit 1.0 API security review

**Recommendation: do not publish 1.0 yet.** Following the README as written gives forgeable tokens, guessable session IDs, fast-to-crack password hashes and unauthenticated encryption. Most fixes change signatures, defaults or stored formats, so they are much cheaper to make before 1.0 than after.

**Scope:** all of `src/`, `package.json` and `README.md`, reviewed for how easily a developer using the library can make a security mistake.

**Method:** source reading only. I had no way to run code here, so neither the examples nor the suggested fixes have been executed. Turn the examples into regression tests as you fix each item.

**Severity**

- **Critical:** normal or README usage can be broken by an attacker.
- **High:** insecure by default, or one easy and silent mistake away from a serious hole.
- **Medium:** needs a less common mistake, or has a narrower impact.
- **Low:** hardening.

| # | Severity | Finding | Location |
|---|---|---|---|
| 1 | Critical | `verify` lets the token choose its algorithm, so anyone can forge tokens | `src/tokens.js:6-10`, `25-36` |
| 2 | Critical | Session IDs, reset tokens and API keys come from `Math.random()` | `src/tokens.js:39-44`, `src/sessions.js:7` |
| 3 | Critical | `can` matches substrings, and an empty requirement allows everyone | `src/permissions.js:5-8` |
| 4 | Critical | `encrypt` accepts any key, including `undefined` | `src/crypto.js:10`, `18` |
| 5 | High | `verify` failures are easy to miss, and the untrusted payload is returned | `src/tokens.js:25-36`, `README.md:9` |
| 6 | High | Encryption defaults to a fixed IV and no tamper detection | `src/crypto.js:7-21` |
| 7 | High | Password hashing is weak by default and allows MD5 | `src/passwords.js:7-17` |
| 8 | High | Sessions never expire by default or on a bad `ttl`, and cannot be revoked | `src/sessions.js:6-16` |
| 9 | High | `configure` turns a mistyped `sameSite` into `none`, and `secure` is off | `src/config.js:1-8` |
| 10 | High | `checkPassword` without `await` accepts every password | `src/passwords.js:19` |
| 11 | High | Tokens without a valid `exp` never expire | `src/tokens.js:13-18`, `34` |
| 12 | Medium | `configure` silently drops protections on unset or misspelled options | `src/config.js:3-10` |
| 13 | Medium | `csrf: true` suggests protection the library does not provide | `src/config.js:1`, `9` |
| 14 | Medium | Empty and short signing secrets are accepted | `src/tokens.js:7`, `13`, `25` |
| 15 | Low | Secret values are compared with `===` / `!==` | `src/tokens.js:33`, `src/passwords.js:23`, `26` |

---

## Critical

### 1. `verify` lets the token choose its algorithm

Unless the caller passes `options.algorithms`, the token's own header picks the algorithm, and `none` is supported. The README call does not pass it. An attacker needs no key:

```js
const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const forged = `${enc({ alg: "none" })}.${enc({ sub: "admin" })}.`;
tk.verify(forged, process.env.SECRET); // { valid: true, payload: { sub: "admin" } }
```

**Removing `none` is not enough.** `ALGS` is a plain object, so `ALGS[alg]` also finds inherited methods. With `alg: "toString"`, the "signature" is always the encoding of `[object Object]`:

```js
const forged = `${enc({ alg: "toString" })}.${enc({ sub: "admin" })}.W29iamVjdCBPYmplY3Rd`;
```

**The option names also invite the mistake.** `sign` takes `alg` and `verify` takes `algorithms`. Someone who writes `verify(token, key, { alg: "HS256" })` believes the algorithm is pinned, but the option is silently ignored.

**Fix:** support only HS256. Remove `none`, `HS1`, `options.alg` and `options.algorithms`, and throw on unknown options. Never use the header to look up a function:

```js
if (header.alg !== "HS256") throw new TokenError("unsupported algorithm");
const expected = crypto.createHmac("sha256", key).update(`${h}.${b}`).digest();
```

If you later need more algorithms, tie each one to a key object rather than to the token or a per-call string.

### 2. Security tokens come from `Math.random()`

`randomToken` is documented for invites, password resets and API keys, and `createSession` uses it for session IDs. `Math.random()` is not cryptographically secure. In V8 its internal state can be recovered from observed outputs, and that state is shared by all callers in the same context. An attacker who collects some of their own tokens can work out other users' tokens.

The length is also unchecked: `randomToken(0)`, `randomToken(-1)` and `randomToken(NaN)` all return `""`.

**Fix:** use the system's secure generator, and set a minimum size:

```js
function randomToken(bytes = 32) {
  if (!Number.isInteger(bytes) || bytes < 16 || bytes > 1024) {
    throw new RangeError("randomToken: bytes must be an integer from 16 to 1024");
  }
  return crypto.randomBytes(bytes).toString("base64url");
}
```

The argument now means bytes, not characters, so note that in the changelog. Have `createSession` call it with the default. Tokens already issued by 0.x should be revoked and reissued.

### 3. `can` matches substrings and allows everyone on an empty requirement

`roles.includes(...)` runs on a string, so it finds partial names:

```js
tk.can({ roles: "nonadmin" }, "admin");         // true
tk.can({ roles: "billing-readonly" }, "billing"); // true
tk.can({ roles: "" }, "");                      // true: everyone
tk.can({ roles: "" }, []);                      // true: everyone
tk.can({ roles: "viewer" }, "admin,");          // true: trailing comma
```

An empty value from a missing route setting therefore opens the route. The "any match passes" rule is also invisible at the call site: `can(user, "admin,billing")` can easily be read as requiring both.

**Fix:** take arrays, compare whole names, reject empty requirements, and put the any/all choice in the function name:

```js
function checkRoles(roles, name) {
  if (!Array.isArray(roles) || roles.some((r) => typeof r !== "string" || !r || r.includes(","))) {
    throw new TypeError(`${name} must be an array of role names`);
  }
  return roles;
}
function hasAnyRole(user, required) {
  if (checkRoles(required, "required").length === 0) throw new TypeError("required must not be empty");
  const have = new Set(checkRoles(user.roles, "user.roles"));
  return required.some((r) => have.has(r));
}
// hasAllRoles: the same, with required.every(...)
```

Remove `can`, so old calls fail visibly instead of changing meaning.

### 4. `encrypt` accepts any key, including `undefined`

Any key that is not a Buffer is converted to a string, padded with `"0"` and cut to 32 characters:

```js
tk.encrypt("card ending 4242", process.env.ENC_KEY); // variable not set
// encrypts with the public key "undefined00000000000000000000000"
```

Encryption and decryption both work, so nothing reveals the problem. Other cases:

- `""` becomes 32 zeros, and `"hunter2"` becomes a guessable key.
- A 64-character hex key loses its second half, leaving 128 bits instead of 256.
- Any two keys that share their first 32 characters are interchangeable.

**Fix:** never convert, pad or cut keys. Require exactly 32 bytes and provide helpers for making and loading a key:

```js
function requireKey(key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) {
    throw new TypeError("key must be a 32-byte Buffer; create one with generateKey()");
  }
  return key;
}
const generateKey = () => crypto.randomBytes(32).toString("base64");
const loadKey = (s) => {
  if (typeof s !== "string") throw new TypeError("encryption key is missing");
  return requireKey(Buffer.from(s, "base64"));
};
```

If you want to support passphrases, add a separate function that uses a salted, slow key derivation.

---

## High

### 5. `verify` failures are easy to miss

On failure, `verify` returns an object, which is truthy, and that object includes the attacker's payload. Both of these natural calls accept a forged token:

```js
if (tk.verify(token, key)) { /* always runs */ }
const { payload } = tk.verify(token, key); // unverified data
```

The README stores `result` and never shows a `result.valid` check. Error handling is also inconsistent: a bad signature returns an object, while a malformed token throws a raw `SyntaxError` or `TypeError`.

**Fix:** return the payload on success, and throw one `TokenError` type with a `code` for every failure, including malformed input. Do not attach the payload to the error. Check the signature before parsing the body. Update the README:

```js
try {
  const claims = tk.verify(token, key);
} catch (err) {
  // reject the request
}
```

### 6. Encryption defaults to a fixed IV and no tamper detection

- **Fixed IV:** without `options.iv`, every message uses 16 zero bytes. Equal messages give equal ciphertexts, and messages with the same opening blocks are visibly related. There is no warning, and the README uses this default.
- **No authentication:** AES-CBC does not detect changes. Attackers can alter ciphertexts, and if the app reveals padding errors they may be able to decrypt data.
- **Any mode is allowed:** `aes-256-ecb` leaks patterns. `aes-256-ctr` with the default IV reuses the same keystream, which exposes the relationship between messages.
- **The safer choice breaks:** with `aes-256-gcm`, `encrypt` discards the authentication tag, so `decrypt` cannot succeed. The developer who tries to do the right thing ends up with unreadable data.

**Fix:** remove `options.mode` and `options.iv`. Always use AES-256-GCM with a new random IV, and store everything `decrypt` needs in the output:

```js
function encrypt(text, key) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", requireKey(key), iv, { authTagLength: 16 });
  const ct = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return "v1." + Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64url");
}
function decrypt(box, key) {
  if (typeof box !== "string" || !box.startsWith("v1.")) throw new Error("decryption failed");
  const raw = Buffer.from(box.slice(3), "base64url");
  if (raw.length < 28) throw new Error("decryption failed");
  const d = crypto.createDecipheriv("aes-256-gcm", requireKey(key), raw.subarray(0, 12), { authTagLength: 16 });
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
}
```

Data encrypted by 0.x needs a one-time migration. Provide a separately named `decryptLegacy` for that, and do not let `decrypt` fall back to it.

### 7. Password hashing is weak by default

The default is 1,000 rounds of PBKDF2-SHA256. OWASP recommends 600,000, so a stolen database is about 600 times cheaper to crack than it should be. Callers can go lower still: `iterations: 1` is accepted, and `algorithm` accepts `"md5"`, `"sha256"` or any other hash name Node supports, applied in a single fast round.

**Fix:** remove `options.algorithm`, default to 600,000 rounds, and throw on anything lower. Use the asynchronous `crypto.pbkdf2`, because `pbkdf2Sync` at that cost would block the whole server on every login.

The stored format already records the round count, so existing PBKDF2 hashes will keep working. Add `needsRehash(stored)`, so apps can upgrade a hash after a successful login. In `checkPassword`, accept only `pbkdf2`, plus `sha256` and `md5` for existing users if you need them, and have `needsRehash` return true for both.

### 8. Sessions never expire by default and cannot be revoked

`ttl` defaults to `0`, which means forever. Invalid values also become forever:

```js
tk.createSession({ userId });                                 // never expires
tk.createSession({ userId, ttl: Number(process.env.TTL) });   // unset, so NaN: never expires
tk.createSession({ userId, ttl: "1h" });                      // expiresAt is NaN: never expires
```

There is no way to delete a session, so a developer cannot build a working logout or end sessions after a password change. `createSession({})` also succeeds, giving a truthy session with no user.

**Fix:**

- Rename `ttl` to `ttlSeconds`, default it to something finite such as 8 hours, and set a maximum such as 30 days.
- Throw unless it is a positive integer. Do not give `0` a special meaning.
- Throw if `userId` is missing.
- Add `destroySession(id)` and `destroyUserSessions(userId)`, and show logout in the README.
- Delete expired sessions when they are read. They currently stay in memory indefinitely.
- Document that the store is in memory and per process, or accept a pluggable store. With several processes, a revocation in one would not reach the others.

### 9. `configure` turns a mistyped `sameSite` into `none`

An unrecognised value falls back to the least protective setting, and the check is case-sensitive:

```js
tk.configure({ secure: true, sameSite: "Strict" }).cookie.sameSite; // "none"
```

The developer asked for the strongest setting and got a cookie sent on cross-site requests. `sameSite: true`, which some cookie libraries use to mean strict, has the same result.

`secure` also defaults to `false`, so session cookies can travel over plain HTTP unless the developer remembers to change it. Finally, `sameSite: "none"` with `secure: false` is accepted, although modern browsers reject that cookie.

**Fix:** default `secure` to `true`, throw on an unrecognised `sameSite`, and throw on `none` without `secure`:

```js
const sameSite = String(cfg.sameSite).toLowerCase();
if (!["strict", "lax", "none"].includes(sameSite)) {
  throw new TypeError(`sameSite must be "strict", "lax" or "none", got ${cfg.sameSite}`);
}
if (sameSite === "none" && !cfg.secure) throw new TypeError('sameSite "none" requires secure: true');
```

For local HTTP development, use an explicit name such as `insecureDevCookies: true`, and throw if it is set when `NODE_ENV` is `production`.

### 10. `checkPassword` without `await` accepts every password

`checkPassword` returns a promise, and a promise is always truthy:

```js
if (tk.checkPassword(password, user.hash)) login(user); // always logs in
```

This is easy to write because `verify`, `can` and `getSession` are all synchronous. The README shows `await` for `hashPassword` but never shows `checkPassword` at all.

**Fix:** JavaScript cannot detect this at runtime, so prevent it in three places:

- Ship TypeScript declarations with `Promise<boolean>`. TypeScript with `strictNullChecks` reports an un-awaited promise used as a condition, and many editors can surface this in plain JavaScript when checking is enabled.
- Put a full login example with `await tk.checkPassword(...)` in the README.
- Name the danger in the function's doc comment, and recommend the `@typescript-eslint/no-misused-promises` lint rule.

### 11. Tokens without a valid `exp` never expire

`sign` does not require an expiry, and the README example does not set one, so a leaked token works until the secret changes. `verify` also skips the check when `exp` is malformed:

- `exp: 0` is falsy, so it is treated as "no expiry".
- `exp: "tomorrow"` compares as `NaN`, so it never expires.
- `exp: Date.now() + 3600000` is in milliseconds, so it is tens of thousands of years away.

**Fix:** require a lifetime when signing, for example `sign(claims, key, { expiresInSeconds: 3600 })`, with a maximum. Have `sign` set `exp` itself and throw if the caller put `exp` in the payload. In `verify`, reject a missing or malformed value:

```js
if (!Number.isFinite(claims.exp) || claims.exp <= Date.now() / 1000) throw new TokenError("expired");
```

Consider a required `purpose` in both calls too. Without one, an email confirmation token signed with the same key is also accepted as a login token.

---

## Medium

### 12. `configure` silently drops protections

- **Unset values override defaults.** `{ ...DEFAULTS, ...options }` copies `undefined`, so `configure({ httpOnly: opts.httpOnly, csrf: opts.csrf })` with neither set turns both protections off. `null`, `0` and `""` do the same.
- **Misspelled options are ignored on purpose.** `configure({ Secure: true })` leaves `secure` off with no message.
- **Strings are handled inconsistently.** `csrf: "false"` disables CSRF, `csrf: "off"` leaves it on, and `httpOnly: "false"` is passed through as a truthy string.

**Fix:** throw on unknown keys, treat `undefined` as "use the default", and require real booleans:

```js
for (const k of Object.keys(options)) {
  if (!Object.hasOwn(DEFAULTS, k)) throw new TypeError(`unknown option: ${k}`);
}
const cfg = { ...DEFAULTS };
for (const [k, v] of Object.entries(options)) if (v !== undefined) cfg[k] = v;
for (const k of ["secure", "httpOnly", "csrf"]) {
  if (typeof cfg[k] !== "boolean") throw new TypeError(`${k} must be true or false`);
}
```

To keep old configs working, list the specific retired option names and warn on those. Consider removing the `httpOnly` option altogether, since a session cookie has no good reason to be readable by page scripts.

### 13. `csrf: true` suggests protection that does not exist

`configure` returns a `csrf` flag, but nothing in tokenkit reads it, creates CSRF tokens or checks requests. A developer who sees `csrf: true` in the defaults can reasonably conclude that they are covered.

**Fix:** remove the option for 1.0, or ship middleware that enforces it. If you remove it, state in the README that tokenkit does not provide CSRF protection.

### 14. Empty and short signing secrets are accepted

An unset `process.env.SECRET` is `undefined`, which makes HMAC throw. An empty one (`SECRET=` in an env file) is accepted, and anyone can then sign valid tokens. Short secrets such as `"secret"` are accepted too, and can be guessed offline from a single token.

**Fix:** check the key in both `sign` and `verify`:

```js
if (!(typeof key === "string" || Buffer.isBuffer(key)) || Buffer.byteLength(key) < 32) {
  throw new TypeError("signing key must be at least 32 bytes; create one with generateKey()");
}
```

Length does not prove randomness, so point the README and the error message to `generateKey()` from finding 4. Tell users to generate separate keys for signing and encryption.

---

## Low

### 15. Secret values are compared with `===`

The token signature and password hash checks can stop at the first difference, so their timing may leak information. This is hard to exploit over a network, but the fix is cheap.

**Fix:** compare raw bytes with `crypto.timingSafeEqual`, checking lengths first because it throws when they differ:

```js
const safeEqual = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);
```

---

## README for 1.0

People will copy this example, so it must be safe as it stands. Assuming the fixes above:

```js
const tk = require("tokenkit");

const signingKey = process.env.SIGNING_KEY;             // from tk.generateKey()
const encryptionKey = tk.loadKey(process.env.ENC_KEY);  // a different tk.generateKey() value

// Login
if (!(await tk.checkPassword(password, user.passwordHash))) return reject();
const sessionId = tk.createSession({ userId: user.id, ttlSeconds: 3600 });

// Logout
tk.destroySession(sessionId);

// Signed tokens: verify throws if the token is not valid
const token = tk.sign({ sub: user.id }, signingKey, { expiresInSeconds: 900 });
const claims = tk.verify(token, signingKey);

// Encryption
const box = tk.encrypt("card ending 4242", encryptionKey);

// Roles
if (tk.hasAnyRole(user, ["admin"])) { /* ... */ }
```

## Suggested order

1. Fix findings 1 to 4. They are exploitable or fail open in ordinary use.
2. Make the other breaking changes, 5 to 9, 11 and 12, before 1.0 fixes the API in place.
3. Finish 10 and 13 to 15, then the README and type declarations.
4. Publish migration notes covering existing sessions and tokens, encrypted data, password hashes and the removal of `can`. If 0.x has users, tell them about findings 1 and 2 directly, since both need action on their side.
