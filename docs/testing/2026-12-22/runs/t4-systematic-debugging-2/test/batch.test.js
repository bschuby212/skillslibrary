const test = require('node:test');
const assert = require('node:assert');
const { generateBatch } = require('../src/batch');

test('batch returns one invoice per customer, sorted by id', () => {
  const out = generateBatch([{ id: 'b', loyaltyYears: 0 }, { id: 'a', loyaltyYears: 0 }], {});
  assert.deepStrictEqual(out.map((i) => i.customerId), ['a', 'b']);
});

test('discounts from one customer do not leak to others in a batch', () => {
  const customers = [
    { id: 'a', loyaltyYears: 5 },
    { id: 'b', loyaltyYears: 0, coupon: { code: 'WELCOME5', pct: 5 } },
    { id: 'c', loyaltyYears: 0 },
  ];
  const items = {
    a: [{ unitPrice: 100, qty: 1 }],
    b: [{ unitPrice: 100, qty: 1 }],
    c: [{ unitPrice: 100, qty: 1 }],
  };
  const [a, b, c] = generateBatch(customers, items);
  assert.deepStrictEqual(a.discounts, ['LOYAL10']);
  assert.strictEqual(a.total, 97.2);
  assert.deepStrictEqual(b.discounts, ['WELCOME5']);
  assert.strictEqual(b.total, 102.6);
  assert.deepStrictEqual(c.discounts, []);
  assert.strictEqual(c.total, 108);
});
