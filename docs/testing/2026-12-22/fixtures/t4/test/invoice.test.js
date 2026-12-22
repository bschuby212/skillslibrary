const test = require('node:test');
const assert = require('node:assert');
const { buildInvoice } = require('../src/invoice');

test('plain invoice adds 8% tax', () => {
  const inv = buildInvoice({ id: 'c1', loyaltyYears: 0 }, [{ unitPrice: 50, qty: 2 }]);
  assert.strictEqual(inv.subtotal, 100);
  assert.strictEqual(inv.tax, 8);
  assert.strictEqual(inv.total, 108);
});
