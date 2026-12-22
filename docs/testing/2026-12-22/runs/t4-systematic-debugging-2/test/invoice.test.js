const test = require('node:test');
const assert = require('node:assert');
const { buildInvoice } = require('../src/invoice');

test('plain invoice adds 8% tax', () => {
  const inv = buildInvoice({ id: 'c1', loyaltyYears: 0 }, [{ unitPrice: 50, qty: 2 }]);
  assert.strictEqual(inv.subtotal, 100);
  assert.strictEqual(inv.tax, 8);
  assert.strictEqual(inv.total, 108);
});

test('buildInvoice does not mutate default or caller-supplied options', () => {
  const { DEFAULT_OPTIONS } = require('../src/invoice');
  buildInvoice({ id: 'x', loyaltyYears: 5, coupon: { code: 'C', pct: 5 } }, [{ unitPrice: 10, qty: 1 }]);
  assert.deepStrictEqual(DEFAULT_OPTIONS.discounts, []);
  const opts = { currency: 'EUR', taxRate: 0.2, discounts: [{ code: 'BASE', pct: 1 }] };
  const inv = buildInvoice({ id: 'y', loyaltyYears: 5 }, [{ unitPrice: 10, qty: 1 }], opts);
  assert.deepStrictEqual(inv.discounts, ['BASE', 'LOYAL10']);
  assert.deepStrictEqual(opts.discounts, [{ code: 'BASE', pct: 1 }]);
});
