const test = require('node:test');
const assert = require('node:assert');
const { generateBatch } = require('../src/batch');

test('batch returns one invoice per customer, sorted by id', () => {
  const out = generateBatch([{ id: 'b', loyaltyYears: 0 }, { id: 'a', loyaltyYears: 0 }], {});
  assert.deepStrictEqual(out.map((i) => i.customerId), ['a', 'b']);
});

test('discounts from one customer do not leak to others in a batch', () => {
  const items = { a: [{ unitPrice: 100, qty: 1 }], b: [{ unitPrice: 100, qty: 1 }] };
  const customers = [
    { id: 'a', loyaltyYears: 5, coupon: { code: 'SAVE5', pct: 5 } },
    { id: 'b', loyaltyYears: 0 },
  ];
  const [a, b] = generateBatch(customers, items);
  assert.deepStrictEqual(a.discounts, ['LOYAL10', 'SAVE5']);
  assert.deepStrictEqual(b.discounts, []);
  assert.strictEqual(b.total, 108);
});
