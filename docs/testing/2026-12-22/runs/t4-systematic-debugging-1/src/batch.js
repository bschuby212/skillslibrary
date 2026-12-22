const { buildInvoice } = require('./invoice');

// Generates invoices for many customers, sorted by customer id.
function generateBatch(customers, itemsByCustomer) {
  return [...customers]
    .sort((a, b) => String(a.id).localeCompare(String(b.id)))
    .map((c) => buildInvoice(c, itemsByCustomer[c.id] || []));
}

module.exports = { generateBatch };
