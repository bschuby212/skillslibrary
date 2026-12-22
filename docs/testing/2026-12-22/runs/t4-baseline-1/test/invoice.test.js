const test = require('node:test');
const assert = require('node:assert');
const { buildInvoice } = require('../src/invoice');

test('plain invoice adds 8% tax', () => {
  const inv = buildInvoice({ id: 'c1', loyaltyYears: 0 }, [{ unitPrice: 50, qty: 2 }]);
  assert.strictEqual(inv.subtotal, 100);
  assert.strictEqual(inv.tax, 8);
  assert.strictEqual(inv.total, 108);
});

test('buildInvoice does not mutate defaults or caller options', () => {
  const { DEFAULT_OPTIONS } = require('../src/invoice');
  buildInvoice({ id: 'x', loyaltyYears: 4 }, [{ unitPrice: 10, qty: 1 }]);
  assert.deepStrictEqual(DEFAULT_OPTIONS.discounts, []);

  const opts = { currency: 'EUR', taxRate: 0.2, discounts: [{ code: 'PROMO', pct: 5 }] };
  const inv = buildInvoice({ id: 'y', loyaltyYears: 4 }, [{ unitPrice: 10, qty: 1 }], opts);
  assert.deepStrictEqual(inv.discounts, ['PROMO', 'LOYAL10']);
  assert.deepStrictEqual(opts.discounts, [{ code: 'PROMO', pct: 5 }]);
  const again = buildInvoice({ id: 'z', loyaltyYears: 0 }, [{ unitPrice: 10, qty: 1 }], opts);
  assert.deepStrictEqual(again.discounts, ['PROMO']);
});

test('partial options fall back to defaults', () => {
  const inv = buildInvoice({ id: 'p', loyaltyYears: 0 }, [{ unitPrice: 100, qty: 1 }], { taxRate: 0.1 });
  assert.strictEqual(inv.currency, 'USD');
  assert.deepStrictEqual(inv.discounts, []);
  assert.strictEqual(inv.total, 110);
});
