<!-- Final reply from the run. Turns: 10 · cost: $0.15 · duration: 33s · model: claude-opus-5-5 -->

Fixed. All 5 tests pass: the 2 that were already there and 3 new regression tests.

**Root cause** (`src/invoice.js`)
`buildInvoice` used `options = DEFAULT_OPTIONS` as its default, and that one object is shared across the whole module. It then added discounts with `options.discounts.push(...)`, which changed the shared `DEFAULT_OPTIONS.discounts` list. So every discount given to one customer (`LOYAL10` or a coupon) stayed in the list and was applied to every later invoice in the same process.

In a batch, customers are sorted by id, so anyone after a loyal or coupon customer got that customer's discounts too. Generating an invoice on its own usually ran in a fresh process with an empty list, which is why the total looked right. The same mutation also changed any `options` object a caller passed in.

**Fix**
- `buildInvoice` now builds a new options object on every call: defaults, then the caller's options on top, then a **copy** of the discounts list. Neither the defaults nor the caller's object is changed any more.
- `DEFAULT_OPTIONS` and its discounts list are now frozen, so any code that later tries to change them throws an error instead of silently leaking discounts.
- Side effect: passing only some options (e.g. `{ currency: 'EUR' }`) now fills in the missing ones from the defaults. Before, that would have crashed on the missing `discounts` or produced `NaN` tax.

**Verification**
I wrote the regression tests first and ran them against the original code. 3 failed, which reproduced the bug:
- **Batch leak:** a batch of a loyal customer with a coupon followed by a plain customer. The second customer must get no discounts and a total of 108, and running the same batch twice must give identical results. Before the fix, the second customer got `LOYAL10` and `SAVE20`.
- **No mutation:** `DEFAULT_OPTIONS` and caller-supplied options must be unchanged after a call.
- **Partial options:** passing only some options still gives the correct total.

After the fix, `node --test` passes 5/5.

The TODO in `money.js` about EUR half-cent rounding has nothing to do with this bug, so I didn't change it.
