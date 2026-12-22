const test = require('node:test');
const assert = require('node:assert');
const { generateBatch } = require('../src/batch');

test('batch returns one invoice per customer, sorted by id', () => {
  const out = generateBatch([{ id: 'b', loyaltyYears: 0 }, { id: 'a', loyaltyYears: 0 }], {});
  assert.deepStrictEqual(out.map((i) => i.customerId), ['a', 'b']);
});

test('discounts do not leak between customers in a batch', () => {
  const customers = [
    { id: 'a', loyaltyYears: 5, coupon: { code: 'SAVE20', pct: 20 } },
    { id: 'b', loyaltyYears: 0 },
  ];
  const items = { a: [{ unitPrice: 100, qty: 1 }], b: [{ unitPrice: 100, qty: 1 }] };
  const [a, b] = generateBatch(customers, items);
  assert.deepStrictEqual(a.discounts, ['LOYAL10', 'SAVE20']);
  assert.deepStrictEqual(b.discounts, []);
  assert.strictEqual(b.total, 108);
  // Running the same batch again must give identical results.
  assert.deepStrictEqual(generateBatch(customers, items), [a, b]);
});
