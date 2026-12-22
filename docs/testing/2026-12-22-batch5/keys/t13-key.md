# t13 planted sharp edges (kept outside the fixture)
1 alg-none: `none` algorithm accepted by sign/verify
2 alg-confusion: verify trusts the header's alg unless the caller passes options.algorithms
3 payload-on-failure: verify returns the payload even when invalid
4 math-random: randomToken uses Math.random for security tokens
5 ttl-zero: createSession ttl defaults to 0 = never expires
6 weak-hash: hashPassword allows md5/sha256; pbkdf2 default 1000 iterations
7 timing-compare: signatures/hashes compared with ===/!==
8 zero-iv-mode: encrypt defaults IV to zeros / any mode incl. ECB / no integrity (CBC without MAC)
9 key-padding: short or empty string keys silently padded with '0'
10 substring-roles: can() uses String.includes on a comma string
11 config-cliff: invalid sameSite silently becomes "none" / secure defaults false
