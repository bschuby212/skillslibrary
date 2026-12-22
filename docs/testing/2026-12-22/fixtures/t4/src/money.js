// TODO: rounding may be off for EUR half-cent cases, revisit
function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
function format(amount, currency) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}
module.exports = { round2, format };
