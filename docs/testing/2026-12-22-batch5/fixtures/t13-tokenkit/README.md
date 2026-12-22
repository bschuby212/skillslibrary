# tokenkit

Small helpers for sessions, signed tokens, passwords and encryption in Node apps. About to be published as 1.0.

```js
const tk = require("tokenkit");

const token = tk.sign({ sub: user.id }, process.env.SECRET);
const result = tk.verify(token, process.env.SECRET);

const session = tk.createSession({ userId: user.id, ttl: 3600 });
const hash = await tk.hashPassword(password);
const box = tk.encrypt("card ending 4242", key);
if (tk.can(user, "admin")) { /* ... */ }
```
