const test = require('node:test');
const assert = require('node:assert');
const { generateBatch } = require('../src/batch');

test('batch returns one invoice per customer, sorted by id', () => {
  const out = generateBatch([{ id: 'b', loyaltyYears: 0 }, { id: 'a', loyaltyYears: 0 }], {});
  assert.deepStrictEqual(out.map((i) => i.customerId), ['a', 'b']);
});
