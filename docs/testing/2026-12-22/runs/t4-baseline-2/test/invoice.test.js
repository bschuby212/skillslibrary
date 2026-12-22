const test = require('node:test');
const assert = require('node:assert');
const { buildInvoice, DEFAULT_OPTIONS } = require('../src/invoice');

test('plain invoice adds 8% tax', () => {
  const inv = buildInvoice({ id: 'c1', loyaltyYears: 0 }, [{ unitPrice: 50, qty: 2 }]);
  assert.strictEqual(inv.subtotal, 100);
  assert.strictEqual(inv.tax, 8);
  assert.strictEqual(inv.total, 108);
});

test('buildInvoice does not mutate default or caller options', () => {
  buildInvoice({ id: 'c2', loyaltyYears: 3 }, [{ unitPrice: 10, qty: 1 }]);
  assert.deepStrictEqual(DEFAULT_OPTIONS.discounts, []);

  const opts = { currency: 'EUR', taxRate: 0.2, discounts: [{ code: 'X', pct: 5 }] };
  const inv = buildInvoice({ id: 'c3', loyaltyYears: 3 }, [{ unitPrice: 100, qty: 1 }], opts);
  assert.deepStrictEqual(opts.discounts, [{ code: 'X', pct: 5 }]);
  assert.deepStrictEqual(inv.discounts, ['X', 'LOYAL10']);
  assert.strictEqual(inv.currency, 'EUR');
});

test('partial options fall back to defaults', () => {
  const inv = buildInvoice({ id: 'c4', loyaltyYears: 0 }, [{ unitPrice: 100, qty: 1 }], { currency: 'EUR' });
  assert.strictEqual(inv.currency, 'EUR');
  assert.strictEqual(inv.total, 108);
});
