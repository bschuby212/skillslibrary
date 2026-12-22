<!-- Final reply from the run. Turns: 16 · cost: $0.17 · duration: 41s · model: claude-opus-5-5 -->

Fixed. All 5 tests pass with `node --test`, including 3 new ones that failed before the fix.

## Root cause
The bug is in `src/invoice.js`. When `buildInvoice` was called without an `options` argument, it used the module-level `DEFAULT_OPTIONS` object. It then added discounts straight into `options.discounts`:

```js
options.discounts.push({ code: 'LOYAL10', pct: 10 });          // loyalty
options.discounts.push({ code: customer.coupon.code, ... });    // coupon
```

That means every call that relied on the defaults was adding to **the same shared array**, and nothing ever emptied it. `generateBatch` calls `buildInvoice(c, items)` once per customer, so each customer also got every discount from the customers sorted before them. For example, a non-loyal customer sorted after a loyal one also got `LOYAL10`. That's why an invoice generated on its own looked right but the same invoice in a batch didn't.

It wasn't only a batch problem: the array was shared across the whole running process. So single invoices could also pick up discounts left over from earlier calls. And a caller who passed their own `options` object had it changed too.

## Fix
In `src/invoice.js`, `buildInvoice` now makes its own copy of the options on every call, including a new `discounts` array:

```js
function buildInvoice(customer, items, opts = {}) {
  const options = {
    ...DEFAULT_OPTIONS,
    ...opts,
    discounts: [...(opts.discounts || DEFAULT_OPTIONS.discounts)],
  };
  ...
```

I also froze `DEFAULT_OPTIONS` and its `discounts` array. If someone reintroduces this mistake later, it will throw an error instead of quietly giving discounts away. A side effect: passing only some options (e.g. just `{ taxRate }`) now fills in the rest from the defaults. Before, that crashed because `options.discounts` was undefined.

## Verification
I wrote the tests first and ran them against the original code. 3 failed, which reproduced the bug:
- **`test/batch.test.js`**: a batch of a loyal customer, a coupon customer and a plain customer. Each must get only their own discounts and the right total (97.20, 86.40, 108.00). Before the fix, the coupon and plain customers got the earlier customers' discounts.
- **`test/invoice.test.js`**:
  - `buildInvoice` must not change `DEFAULT_OPTIONS` or the caller's `options`, and reusing the same `options` object must not carry discounts over to the next call.
  - Passing only some options must fall back to the defaults.

After the fix, all 5 tests (the 2 existing ones plus the 3 new ones) pass.
