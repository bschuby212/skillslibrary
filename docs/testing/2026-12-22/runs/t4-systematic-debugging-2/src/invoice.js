const { round2 } = require('./money');

const DEFAULT_OPTIONS = { currency: 'USD', taxRate: 0.08, discounts: [] };

function applyDiscounts(subtotal, discounts) {
  let total = subtotal;
  for (const d of discounts) total -= total * (d.pct / 100);
  return total;
}

function buildInvoice(customer, items, options = DEFAULT_OPTIONS) {
  // Build a per-invoice discount list; never mutate `options` (it may be the
  // shared DEFAULT_OPTIONS or a caller's object reused across a batch).
  const discounts = [...(options.discounts || [])];
  if (customer.loyaltyYears >= 3) {
    discounts.push({ code: 'LOYAL10', pct: 10 });
  }
  if (customer.coupon) {
    discounts.push({ code: customer.coupon.code, pct: customer.coupon.pct });
  }
  const subtotal = round2(items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0));
  const discounted = round2(applyDiscounts(subtotal, discounts));
  const tax = round2(discounted * options.taxRate);
  return {
    customerId: customer.id,
    currency: options.currency,
    subtotal,
    discounts: discounts.map((d) => d.code),
    tax,
    total: round2(discounted + tax),
  };
}

module.exports = { buildInvoice, DEFAULT_OPTIONS };
