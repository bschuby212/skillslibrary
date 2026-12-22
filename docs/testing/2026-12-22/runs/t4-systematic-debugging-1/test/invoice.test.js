const test = require('node:test');
const assert = require('node:assert');
const { buildInvoice } = require('../src/invoice');

test('plain invoice adds 8% tax', () => {
  const inv = buildInvoice({ id: 'c1', loyaltyYears: 0 }, [{ unitPrice: 50, qty: 2 }]);
  assert.strictEqual(inv.subtotal, 100);
  assert.strictEqual(inv.tax, 8);
  assert.strictEqual(inv.total, 108);
});

test('repeated calls give the same result and do not mutate defaults', () => {
  const { DEFAULT_OPTIONS } = require('../src/invoice');
  const loyal = { id: 'c2', loyaltyYears: 4 };
  const first = buildInvoice(loyal, [{ unitPrice: 100, qty: 1 }]);
  const second = buildInvoice(loyal, [{ unitPrice: 100, qty: 1 }]);
  assert.deepStrictEqual(second, first);
  assert.deepStrictEqual(DEFAULT_OPTIONS.discounts, []);
});

test('caller-supplied options are not mutated', () => {
  const opts = { currency: 'USD', taxRate: 0.08, discounts: [{ code: 'X', pct: 1 }] };
  buildInvoice({ id: 'c3', loyaltyYears: 3 }, [{ unitPrice: 10, qty: 1 }], opts);
  assert.deepStrictEqual(opts.discounts, [{ code: 'X', pct: 1 }]);
});
