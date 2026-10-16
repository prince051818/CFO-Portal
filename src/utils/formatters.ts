/**
 * Indian Rupee & Financial Utilities for UpVolt
 */

/**
 * Formats monetary paise integer into formatted Indian Rupee string (e.g. ₹1,41,600.00)
 */
export function formatINR(paise: number, includeDecimals = true): string {
  if (isNaN(paise) || paise === null || paise === undefined) return '₹0.00';
  const rupees = paise / 100;
  
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: includeDecimals ? 2 : 0,
    maximumFractionDigits: includeDecimals ? 2 : 0
  }).format(rupees);
}

/**
 * Parses user input string (e.g. "1,41,600" or "₹141600.50") into integer paise
 */
export function parseINRToPaise(input: string | number): number {
  if (typeof input === 'number') return Math.round(input * 100);
  if (!input) return 0;
  const cleaned = input.toString().replace(/[^0-9.-]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : Math.round(num * 100);
}

/**
 * Formats ISO date or datetime string into Indian readable format (e.g. "15 Oct 2026")
 */
export function formatDate(dateStr: string): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateStr;
  }
}
