const test = require('node:test');
const assert = require('node:assert');
const { generateBatch } = require('../src/batch');

test('batch returns one invoice per customer, sorted by id', () => {
  const out = generateBatch([{ id: 'b', loyaltyYears: 0 }, { id: 'a', loyaltyYears: 0 }], {});
  assert.deepStrictEqual(out.map((i) => i.customerId), ['a', 'b']);
});

test('discounts do not leak between customers in a batch', () => {
  const customers = [
    { id: 'a', loyaltyYears: 5 },
    { id: 'b', loyaltyYears: 0, coupon: { code: 'SAVE20', pct: 20 } },
    { id: 'c', loyaltyYears: 0 },
  ];
  const one = [{ unitPrice: 100, qty: 1 }];
  const [a, b, c] = generateBatch(customers, { a: one, b: one, c: one });
  assert.deepStrictEqual(a.discounts, ['LOYAL10']);
  assert.strictEqual(a.total, 97.2);
  assert.deepStrictEqual(b.discounts, ['SAVE20']);
  assert.strictEqual(b.total, 86.4);
  assert.deepStrictEqual(c.discounts, []);
  assert.strictEqual(c.total, 108);
});
