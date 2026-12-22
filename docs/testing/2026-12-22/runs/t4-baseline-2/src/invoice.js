const { round2 } = require('./money');

const DEFAULT_OPTIONS = Object.freeze({ currency: 'USD', taxRate: 0.08, discounts: Object.freeze([]) });

function applyDiscounts(subtotal, discounts) {
  let total = subtotal;
  for (const d of discounts) total -= total * (d.pct / 100);
  return total;
}

function buildInvoice(customer, items, opts = {}) {
  // Build a fresh options object per call. Never mutate DEFAULT_OPTIONS or the
  // caller's options: a shared discounts array leaks discounts across invoices.
  const options = {
    ...DEFAULT_OPTIONS,
    ...opts,
    discounts: [...(opts.discounts || DEFAULT_OPTIONS.discounts)],
  };
  if (customer.loyaltyYears >= 3) {
    options.discounts.push({ code: 'LOYAL10', pct: 10 });
  }
  if (customer.coupon) {
    options.discounts.push({ code: customer.coupon.code, pct: customer.coupon.pct });
  }
  const subtotal = round2(items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0));
  const discounted = round2(applyDiscounts(subtotal, options.discounts));
  const tax = round2(discounted * options.taxRate);
  return {
    customerId: customer.id,
    currency: options.currency,
    subtotal,
    discounts: options.discounts.map((d) => d.code),
    tax,
    total: round2(discounted + tax),
  };
}

module.exports = { buildInvoice, DEFAULT_OPTIONS };
