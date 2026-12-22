# tokenkit pre-1.0 review: API and configuration misuse

**Recommendation: do not publish 1.0 yet.** Every call in the README example has at least one finding below. Findings 1–4 are the most urgent: they let an attacker forge tokens, gain roles, read encrypted data or predict reset tokens and session IDs, through default behaviour or very ordinary mistakes.

Many fixes change signatures, return values or stored formats, so they are much cheaper to make before 1.0 than after.

**Scope and method.** I read all of `src/`, `README.md` and `package.json`. I had no way to run code, so the behaviours below come from tracing the source and from knowledge of Node's APIs. Turn the examples into regression tests as you fix each item. No code was changed.

**Severity**
- **Critical**: default, documented or very ordinary usage is directly exploitable.
- **High**: an insecure default that needs another condition to exploit, or an easy mistake that silently removes protection.
- **Medium**: a plausible mistake with a narrower impact.
- **Low**: hardening.

| # | Severity | Finding | Location |
|---|---|---|---|
| 1 | Critical | `verify` lets the token choose its algorithm, so anyone can forge tokens | `src/tokens.js:25` |
| 2 | Critical | `can` matches substrings, and an empty requirement passes everyone | `src/permissions.js:5` |
| 3 | Critical | `encrypt` turns a missing or weak key into a working, guessable key | `src/crypto.js:10` |
| 4 | Critical | `randomToken` uses `Math.random()` for reset tokens, API keys and session IDs | `src/tokens.js:39` |
| 5 | High | `encrypt` defaults to a fixed IV with no tamper detection, and accepts any cipher | `src/crypto.js:7` |
| 6 | High | `hashPassword` defaults to 1000 iterations and offers MD5 and SHA-256 | `src/passwords.js:7` |
| 7 | High | `configure` turns mistakes into weaker settings | `src/config.js:4` |
| 8 | High | Sessions never expire by default or on a bad `ttl`, and cannot be revoked | `src/sessions.js:6` |
| 9 | High | `verify` and `checkPassword` results are truthy on failure | `src/tokens.js:25`, `src/passwords.js:19` |
| 10 | High | The `csrf` option implies protection the library does not provide | `src/config.js:9` |
| 11 | Medium | Tokens have no expiry by default, and a malformed `exp` is ignored | `src/tokens.js:34` |
| 12 | Medium | Empty and short signing secrets are accepted | `src/tokens.js:13` |
| 13 | Low | Signatures and hashes are not compared in constant time | `src/tokens.js:33`, `src/passwords.js:23` |

---

## Critical

### 1. `verify` lets the token choose its algorithm

By default "the token's own header decides" (`src/tokens.js:23`), and `none` is a supported algorithm. The README call `tk.verify(token, process.env.SECRET)` therefore accepts a token forged without the secret:

```js
const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const forged = `${b({ alg: "none" })}.${b({ sub: "admin" })}.`;   // empty signature
tk.verify(forged, process.env.SECRET);   // { valid: true, payload: { sub: "admin" } }
```

**Deleting `none` is not enough.** `ALGS[alg]` also finds inherited `Object.prototype` methods, whose output does not depend on the key:

- `alg: "toString"` always "signs" as `"[object Object]"`, so the signature is a constant.
- `alg: "constructor"` calls `Object(data)`, so the signature is just the base64url of the token's own first two parts.

**The opt-in protection is easy to miss.** `sign` takes `alg`, while `verify` takes `algorithms`. `verify(token, key, { alg: "HS256" })` looks correct, but the option is silently ignored and forgery still works.

**Fix.** Support HS256 only. Remove `none`, `HS1`, `options.alg` and `options.algorithms`. Throw on unknown option names.

```js
function verify(token, key) {
  assertKey(key);                                        // finding 12
  const parts = String(token).split(".");
  if (parts.length !== 3) throw new TokenError("malformed");
  const [header, body, sig] = parts;
  const expected = Buffer.from(b64(hmacSha256(`${header}.${body}`, key)));
  const actual = Buffer.from(sig);
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
    throw new TokenError("bad signature");
  }
  // Only now parse. Wrap JSON errors in TokenError.
  // Require header.alg === "HS256" and a plain-object payload, then check exp (finding 11).
  return payload;
}
```

If another algorithm is ever needed, bind it to the key object, never to the token. The signature format of existing HS256 tokens does not change.

### 2. `can` matches substrings, and an empty requirement passes everyone

`roles.includes(...)` at `src/permissions.js:7` runs on a string, so it is a substring test:

```js
tk.can({ roles: "non-admin" }, "admin");        // true
tk.can({ roles: "billing-viewer" }, "billing"); // true
```

Every string contains `""`, so an empty requirement grants access to everyone, including users with no roles:

```js
tk.can({}, "");              // true
tk.can({}, []);              // true: String([]) is ""
tk.can({}, "admin,");        // true: one trailing comma opens the route
```

`can(user, "editor,billing")` also reads as "needs both" but means "needs either".

**Fix.** Use arrays and exact matching, reject empty requirements, and put the any/all choice in the name:

```js
function hasRole(user, role) {
  if (typeof role !== "string" || !/^[\w:-]+$/.test(role)) throw new TypeError("role must be a single role name");
  if (!Array.isArray(user?.roles)) throw new TypeError("user.roles must be an array");
  return user.roles.includes(role);   // array includes: exact match
}
// hasAnyRole(user, [...]) and hasAllRoles(user, [...]) must throw on an empty array.
```

Throwing on string roles matters. Otherwise old callers keep getting substring matches.

### 3. `encrypt` turns a missing or weak key into a working, guessable key

`Buffer.from(String(key).padEnd(32, "0").slice(0, 32))` (`src/crypto.js:10` and `:18`) makes almost any value a usable key:

| Caller passes | Key actually used |
|---|---|
| `process.env.ENC_KEY` when unset | `"undefined"` plus 23 zeros, which is public knowledge |
| `""` | 32 `"0"` characters |
| `"hunter2"` | `"hunter2"` plus zeros, with no key stretching |
| 64-character hex key | its first 32 characters, so 128 bits instead of 256 |
| `Uint8Array` | the start of its decimal text, such as `"12,240,7,…"` |
| a plain object or un-awaited Promise | a constant such as `"[object Promise]"` plus zeros |

Encryption and decryption make the same mistake, so round trips succeed and tests pass. A missing environment variable in production goes unnoticed.

**Fix.** Never coerce, pad or truncate. Accept exactly 32 bytes, and make a good key easy to obtain:

```js
function assertEncryptionKey(key) {
  if (!(key instanceof Uint8Array) || key.length !== 32) {
    throw new TypeError("key must be exactly 32 bytes; create one with generateKey() and load it with parseKey()");
  }
}
const generateKey = () => crypto.randomBytes(32).toString("base64url");  // store this
// parseKey(str): decode base64url and throw unless the result is exactly 32 bytes
```

If passphrases must be supported, add a separate `encryptWithPassphrase` that uses scrypt and a random salt.

### 4. `randomToken` is predictable

The doc comment recommends `randomToken` for "invites, password resets and API keys", and `createSession` uses it for session IDs. It is built on `Math.random()` (`src/tokens.js:42`), which is not cryptographically secure. V8's generator has 128 bits of internal state that can be recovered from its outputs. An attacker can request tokens for their own account and work out other tokens produced by the same process, including a victim's reset token or session ID.

A bad length also fails silently. `randomToken(0)`, `randomToken(NaN)` and `randomToken("abc")` all return `""`.

**Fix.**

```js
function randomToken(length = 32) {
  if (!Number.isInteger(length) || length < 22) throw new RangeError("length must be an integer >= 22"); // ~128 bits
  let out = "";
  for (let i = 0; i < length; i++) out += CHARS[crypto.randomInt(CHARS.length)];
  return out;
}
```

Rotate any API keys and invalidate any sessions or reset links already issued by 0.x.

---

## High

### 5. `encrypt` defaults to a fixed IV with no tamper detection

Separate from the key problem, the defaults at `src/crypto.js:8-9` are unsafe even with a perfect key:

- **All-zero IV.** Equal plaintexts give equal ciphertexts, and shared 16-byte prefixes are visible. The README's `"card ending 4242"` is exactly the kind of low-variety value this exposes.
- **No authentication.** CBC ciphertext can be altered undetected. If callers expose decryption errors, it can also become a padding oracle.
- **Any OpenSSL cipher is accepted.** ECB has explicit support. `aes-256-ctr` with the default IV reuses the keystream, so two ciphertexts together reveal the XOR of their plaintexts.
- **The good choice is broken.** With `mode: "aes-256-gcm"`, `encrypt` discards the authentication tag and `decrypt` never sets one, so decryption should always throw. That pushes careful users back to CBC.
- **A custom IV is the caller's problem.** It is not included in the output, so the caller must store it separately. That encourages hardcoding one.

**Fix.** Remove `options.mode` and `options.iv`. Always use AES-256-GCM with a random nonce, and package everything together:

```js
function encrypt(text, key) {
  assertEncryptionKey(key);
  const nonce = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key, nonce, { authTagLength: 16 });
  const ct = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return "v1." + Buffer.concat([nonce, c.getAuthTag(), ct]).toString("base64url");
}
```

`decrypt` should require the `v1.` prefix and a minimum length, call `setAuthTag`, and throw one generic error for every failure. This changes the stored format. If 0.x data exists, provide a separately named `legacyDecrypt` for migration, and never fall back to it automatically.

### 6. `hashPassword` is weak by default and offers MD5

- The default is 1000 PBKDF2 iterations (`src/passwords.js:11`). OWASP recommends 600,000 for PBKDF2-HMAC-SHA256, so a leaked database is about 600 times cheaper to crack than it should be.
- `md5` and `sha256` are documented choices, and any other digest name Node supports also works. These are single fast hashes, unsuitable for passwords.
- `iterations: 1` is accepted, and a misspelling such as `{ rounds: 600000 }` is silently ignored.
- On the fast-hash path, `salt + password` turns a missing password into the text `"undefined"`. An account created with a missing field can then be logged into with a missing field.
- There is no way to tell that a stored hash needs upgrading, so weak hashes stay forever.

**Fix.** Remove `options`. Use one strong algorithm: `crypto.scrypt` (for example N=2^17, r=8, p=1, with `maxmem` raised to suit), or PBKDF2 at 600,000 or more. Require a non-empty string password.

Two details matter:

- **Use the asynchronous Node functions.** The code calls `pbkdf2Sync` inside an `async` function. Raising the iteration count without changing that would block the event loop on every login and create an easy denial of service.
- **Plan the migration.** Keep verifying existing `pbkdf2$…` hashes using their stored iteration count. Add `needsRehash(stored)` so apps can upgrade users at login. Have `checkPassword` reject `md5` and `sha256` records unless the app calls an explicitly named legacy function.

### 7. `configure` turns mistakes into weaker settings

| Input | Result |
|---|---|
| nothing | `secure: false`, so the session cookie is also sent over plain HTTP |
| `{ sameSite: "Strict" }` | `sameSite: "none"`: a capital letter turns the strictest setting into the weakest |
| `{ httponly: true, samesite: "strict" }` | ignored without warning |
| `{ cookie: { secure: true } }` | ignored, although this is the shape `configure` itself returns |
| `{ httpOnly: undefined }` or `{ csrf: undefined }` | overrides the safe default and turns protection off |
| `{ csrf: 0 }`, `{ csrf: null }`, `{ csrf: "" }` | falsy, so off |
| `{ secure: "false" }` | truthy, so on, while `csrf: "false"` means off |

The `undefined` row is easy to hit with `httpOnly: process.env.HTTP_ONLY`. "Unknown keys are ignored so old configs keep working" means a typo in a security setting is never reported.

**Fix.**
- Default to `secure: true`. For local HTTP development, require an explicit `allowInsecureCookies: true`.
- Throw on unknown keys, non-boolean flags and unrecognised `sameSite` values, and list the valid values in the error.
- Treat `undefined` as "use the default".
- Reject `sameSite: "none"` with `secure: false`.
- Remove the `httpOnly` option and always return `true`. A session cookie has no reason to be readable by scripts.
- Consider a default name of `__Host-tk_session`, which makes browsers enforce `Secure`, `Path=/` and no `Domain`.

### 8. Sessions never expire by default and cannot be revoked

`createSession({ userId })` creates a permanent session (`src/sessions.js:6`). Bad values also fail open:

```js
createSession({ userId, ttl: Number(process.env.TTL) }); // unset: NaN is falsy, so never expires
createSession({ userId, ttl: "1h" });                    // expiresAt is NaN; NaN < now is false, so never expires
createSession({ userId, ttl: null });                    // never expires
```

There is no `destroySession`, and the store is private. An app cannot implement logout, or end sessions after a password change or account compromise. Expired entries are never removed, so memory also grows without limit.

`createSession` accepts a missing `userId` too, and `getSession` then returns a truthy session for nobody.

**Fix.**
- Default to a finite lifetime such as 8 hours. Require a finite positive number with a maximum such as 30 days, and throw otherwise. Give `0` no special meaning.
- Rename the option to `ttlSeconds`, because passing milliseconds today silently gives a lifetime 1000 times too long.
- Require `userId`.
- Add `destroySession(id)` and `destroyUserSessions(userId)`, and delete expired entries.
- Document that the store is in-memory and per-process, or accept a pluggable store. With several processes, revocation in one does not reach the others.

### 9. Failed checks look like success

Both of these natural-looking checks pass even when verification fails:

```js
if (tk.verify(token, secret)) { … }          // { valid: false, … } is a truthy object
if (tk.checkPassword(password, hash)) { … }  // missing await: a Promise is truthy
```

`verify` also returns the **unverified** payload on failure, so `const { payload } = tk.verify(token, secret)` works with attacker-supplied data. The README stops at `const result = tk.verify(...)` and never shows checking `result.valid`.

Failure reporting is inconsistent too. Bad signatures return an object, while malformed tokens throw a raw `SyntaxError` or `TypeError`. Developers will find the first and be surprised by the second.

**Fix.** Make `verify` return the payload on success and throw a typed `TokenError` with a `code` on every failure, as in finding 1. Never attach the payload to the error.

For passwords, replace the boolean with `await verifyPassword(password, stored)`, which rejects on mismatch. If you keep the boolean, ship TypeScript types so the `no-misused-promises` lint rule can catch a missing `await`, and always show `await` in the docs.

### 10. The `csrf` option implies protection that does not exist

`csrf: true` is a default, and the doc comment mentions "middleware options". The package contains no middleware and no function to create or check CSRF tokens. `configure` only returns the flag, so a developer who sees `csrf: true` may reasonably believe they are protected.

**Fix.** Remove the option from 1.0, or ship the real thing: token creation, constant-time checking and middleware. If it ships, require an explicit boolean `false` to disable it, and do not accept the string `"false"`.

---

## Medium

### 11. Tokens have no expiry by default, and a malformed `exp` is ignored

`sign` neither adds nor requires `exp`, so the README's token is valid until the secret is rotated. The check `payload.exp && …` (`src/tokens.js:34`) also skips or passes bad values:

- `exp: 0` and `exp: null` are treated as no expiry.
- `exp: "tomorrow"` compares as `NaN`, so the token never expires.
- `exp: Date.now() + 3600000` is in milliseconds, which puts expiry tens of thousands of years away.

`nbf` is ignored entirely.

**Fix.** Require a lifetime with `sign(payload, key, { expiresInSeconds })`, enforce a maximum, and let the library compute `exp`. Throw if the payload already contains `exp`. In `verify`, reject any token whose `exp` is missing or not a finite number, and enforce `nbf` when present. Tokens issued by 0.x without `exp` will then stop working, so mention this in the release notes.

### 12. Empty and short signing secrets are accepted

An unset `process.env.SECRET` makes Node throw, which is good. An empty one (`SECRET=` in a `.env` file) is accepted as a valid HMAC key, so anyone can sign tokens. Short secrets such as `"secret"` can be guessed offline from a single token.

**Fix.** Have `sign` and `verify` share an `assertKey` that requires a string or Buffer of at least 32 bytes, with an error pointing to `generateKey()`. Document that signing and encryption need different keys.

---

## Low

### 13. Comparisons are not constant-time

`expected !== sig` (`src/tokens.js:33`) and `=== hash` (`src/passwords.js:23` and `:26`) can leak how much of a value matched. This is hard to exploit remotely, especially for salted password hashes, but it is cheap to fix and expected of a security library.

**Fix.** Check that lengths match, then use `crypto.timingSafeEqual` on Buffers.

---

## README changes to ship with the fixes

People will copy the README example, so it should show the complete safe pattern. With the API proposed above:

```js
const token = tk.sign({ sub: user.id }, signingKey, { expiresInSeconds: 900 });
const claims = tk.verify(token, signingKey);          // throws TokenError if invalid

const session = tk.createSession({ userId: user.id, ttlSeconds: 3600 });
tk.destroySession(session);                           // on logout

const hash = await tk.hashPassword(password);
await tk.verifyPassword(attempt, hash);               // rejects on mismatch

const box = tk.encrypt("card ending 4242", tk.parseKey(process.env.ENC_KEY));
if (tk.hasRole(user, "admin")) { /* ... */ }
```

## Suggested order of work

1. **Block the release on findings 1–10.** Start with 1–4.
2. **Include 11 and 12 in 1.0 as well**, because requiring expiry and longer keys later would be a breaking change.
3. **Fix 13 along the way**, since it touches the same lines as findings 1 and 6.
4. **Add regression tests** for every misuse example above, asserting that each one throws, denies access or falls back to a safe default.
5. **Tell existing 0.x users** to replace tokens from `randomToken`, re-encrypt stored data and rehash passwords at login.
