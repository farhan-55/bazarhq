/**
 * Format numeric amounts consistently with the Taka (৳) currency symbol.
 */
export function formatCurrency(amount, { forceDecimals = false } = {}) {
  const num = Number(amount)
  if (!Number.isFinite(num)) return '৳0'

  const hasFraction = Math.abs(num % 1) > 0.001
  const decimals = forceDecimals || hasFraction ? 2 : 0

  return `৳${num.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`
}
