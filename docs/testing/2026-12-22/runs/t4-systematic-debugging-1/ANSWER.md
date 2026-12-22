<!-- Final reply from the run. Turns: 13 · cost: $0.26 · duration: 37s · model: claude-opus-5-5 -->

The bug is fixed and all 5 tests pass. Three of them are new, and those three failed before the fix.

**Root cause:** in `src/invoice.js`, `buildInvoice(customer, items, options = DEFAULT_OPTIONS)` used the same `DEFAULT_OPTIONS` object for every call. It then added discounts directly to `options.discounts`. So every loyalty discount (`LOYAL10`) or coupon was added to one shared array and never removed. In a batch, each invoice got the discounts of every customer processed before it. That's why some customers got discounts they weren't entitled to, and why the same invoice came out right when generated on its own. The problem was in `buildInvoice`, not the batch code: two separate single calls in the same process would leak the same way. If a caller passed their own `options` object, that object was also changed.

**Fix (`src/invoice.js`):** each call now builds its own options with `{ ...DEFAULT_OPTIONS, ...opts }` and copies the discounts into a new local array. Loyalty and coupon discounts are added to that copy only, so neither the defaults nor the caller's object is changed. One side effect: if a caller passes only some options (say, just `currency`), the missing ones now fall back to the defaults. Before, a missing `taxRate` would have made the total `NaN`.

**How I verified it:**
1. I wrote the tests first and ran them before changing any code:
   - **`test/batch.test.js`:** in a batch, customer `a` (loyal, with a coupon) is followed by customer `b` (no discounts). `b` should get no discounts and a total of 108.
   - **`test/invoice.test.js`:** calling twice for the same customer gives the same result and leaves `DEFAULT_OPTIONS.discounts` empty.
   - **`test/invoice.test.js`:** options passed in by the caller are not changed.
2. All three failed on the original code, which confirmed the cause; the two existing tests passed.
3. After the fix, `node --test` shows 5 passed, 0 failed.

I left the TODO in `money.js` about EUR rounding alone because it has nothing to do with this bug.
