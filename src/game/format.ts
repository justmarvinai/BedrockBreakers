const SUFFIX = ['', 'K', 'M', 'B', 'T'];

/** How big numbers are written: 1.2K / 3.4M (letters), 1.2e3 (scientific), 12.3e3 (engineering). */
export type Notation = 'letters' | 'scientific' | 'engineering';

/** The player's choice (a setting of the interface; nothing in the rules depends on it). */
let notation: Notation = 'letters';

export function setNotation(n: Notation): void {
  notation = n;
}

/**
 * Numbers the way an incremental game shows them. Letters (the default):
 *   999, 1.2K, 3.4M, 5.6B, 7.8T, then scientific from 1e15: 1.0e15.
 * Scientific: 999, then 1.2e3. Engineering: 999, then 1.2e3, 12.3e3, 123.4e3, 1.2e6.
 * Values are rounded down so the display never promises more than there is.
 */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return value > 0 ? 'MAX' : '0';
  const sign = value < 0 ? '-' : '';
  const n = Math.abs(value);
  if (n < 1000) {
    if (Number.isInteger(n) || n >= 100) return sign + Math.floor(n);
    const t = Math.floor(n * 10) / 10;
    return sign + (Number.isInteger(t) ? `${t}` : t.toFixed(1));
  }
  if (notation === 'scientific' || (notation === 'letters' && n >= 1e15)) return sign + scientific(n);
  return sign + tiered(n, notation === 'letters');
}

/** 1.2e15: one decimal, rounded down. */
function scientific(n: number): string {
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
  return `${mant.toFixed(1)}e${exp}`;
}

/** 1.2K / 12.3M with letters (up to T), or 1.2e3 / 12.3e6 in steps of three. */
function tiered(n: number, letters: boolean): string {
  const top = letters ? SUFFIX.length - 1 : Infinity;
  let tier = Math.min(top, Math.floor(Math.log10(n) / 3));
  let scaled = Math.floor((n / Math.pow(1000, tier)) * 10) / 10;
  if (scaled >= 1000 && tier < top) {
    scaled = 1;
    tier++;
  } else if (scaled < 1) {
    // log10 rounding put us one tier too high
    tier--;
    scaled = Math.floor((n / Math.pow(1000, tier)) * 10) / 10;
  }
  return `${scaled.toFixed(1)}${letters ? SUFFIX[tier] : `e${tier * 3}`}`;
}

/** A cash amount: "$12", "$1.2K". Fractions of a dollar are not shown. */
export function formatCash(value: number): string {
  return `$${formatNumber(Math.floor(value))}`;
}
