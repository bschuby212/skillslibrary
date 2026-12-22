<!-- Final reply from the run. Turns: 17 · cost: $0.19 · duration: 41s · model: claude-opus-5-5 -->

I found and fixed the cause: one customer's discounts were being carried over into the next customer's invoice. All 4 tests pass, including the 2 new ones.

**Root cause** (`src/invoice.js`): when no options are passed in, `buildInvoice` uses a single shared `DEFAULT_OPTIONS` object that lives for the whole module. It added each customer's loyalty or coupon discount straight into the `discounts` list on that object. A batch calls `buildInvoice` once per customer without passing options, so the list kept growing. Every customer after the first one who qualified also got that discount. A single invoice on its own came out right, as long as no earlier call in the same process had added a discount to the shared list.

I reproduced it before changing anything. In a batch, customer `a` (5 loyalty years) gets `LOYAL10` correctly. Then customer `b` (0 years) also gets `LOYAL10` and is billed 97.20 instead of 108.00. Afterwards the shared defaults still contained the `LOYAL10` entry.

**Fix:** `buildInvoice` now starts each invoice with its own copy of the discounts (`const discounts = [...(options.discounts || [])]`). It adds the loyalty and coupon discounts to that copy and uses it for both the total and the discount codes it returns. It no longer changes `options` at all, which also covers callers who pass in their own options object and reuse it.

**Verification:** I wrote the tests first and confirmed they failed against the original code, then made the fix and re-ran:
- `test/batch.test.js`: a batch with a loyal customer, a customer with a coupon and a plain customer. Each one gets only their own discounts and the right total (97.20, 102.60, 108.00).
- `test/invoice.test.js`: `buildInvoice` leaves both the shared defaults and a caller's options unchanged, while keeping any base discounts the caller passed in.
- `node --test` now gives 4 passed, 0 failed.
