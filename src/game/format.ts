const SUFFIX = ['', 'K', 'M', 'B', 'T'];

/**
 * Numbers the way an incremental game shows them:
 *   999, 1.2K, 3.4M, 5.6B, 7.8T, then scientific from 1e15: 1.0e15.
 * Values are rounded down so the display never promises more than there is.
 */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return value > 0 ? 'MAX' : '0';
  const sign = value < 0 ? '-' : '';
  let n = Math.abs(value);
  if (n < 1000) {
    if (Number.isInteger(n) || n >= 100) return sign + Math.floor(n);
    const t = Math.floor(n * 10) / 10;
    return sign + (Number.isInteger(t) ? `${t}` : t.toFixed(1));
  }
  if (n >= 1e15) {
    let exp = Math.floor(Math.log10(n));
    let mant = Math.floor((n / Math.pow(10, exp)) * 10) / 10;
    // guard the two float edges: 9.99.. reading as 10.0, and 1e15 reading as 0.9
    if (mant >= 10) {
      mant = 1;
      exp++;
    } else if (mant < 1) {
      mant = 9.9;
      exp--;
    }
    return `${sign}${mant.toFixed(1)}e${exp}`;
  }
  let tier = Math.min(SUFFIX.length - 1, Math.floor(Math.log10(n) / 3));
  let scaled = Math.floor((n / Math.pow(1000, tier)) * 10) / 10;
  if (scaled >= 1000 && tier < SUFFIX.length - 1) {
    scaled = 1;
    tier++;
  } else if (scaled < 1) {
    // log10 rounding put us one tier too high
    tier--;
    scaled = Math.floor((n / Math.pow(1000, tier)) * 10) / 10;
  }
  return `${sign}${scaled.toFixed(1)}${SUFFIX[tier]}`;
}

/** A cash amount: "$12", "$1.2K". Fractions of a dollar are not shown. */
export function formatCash(value: number): string {
  return `$${formatNumber(Math.floor(value))}`;
}
