/** Display formatting. All money is shown in whole US dollars. */

const USD = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const NUM = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** The whole-dollar figure the page shows for a value. Take gaps between shown totals from these, not from cents. */
export function dollars(value: number): number {
  // `|| 0` avoids "-$0" and turns NaN into 0.
  return Number.isFinite(value) ? Math.round(value) || 0 : 0;
}

export function usd(value: number): string {
  return USD.format(dollars(value));
}

/** Signed difference, e.g. "+$12,400" or "-$3,100". */
export function usdSigned(value: number): string {
  if (!Number.isFinite(value)) return '$0';
  const rounded = Math.round(value);
  if (rounded === 0) return '$0';
  return `${rounded > 0 ? '+' : '-'}${USD.format(Math.abs(rounded))}`;
}

/** Short form for tight spaces: $182k, $1.2M. */
export function usdShort(value: number): string {
  if (!Number.isFinite(value)) return '$0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 999_500) return `${sign}$${(abs / 1_000_000).toFixed(abs >= 9_950_000 ? 0 : 1)}M`;
  if (abs < 0.5) return '$0';
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000)}k`;
  return `${sign}$${Math.round(abs)}`;
}

export function num(value: number): string {
  return NUM.format(Number.isFinite(value) ? value : 0);
}

export function pct(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return '0%';
  return `${value.toFixed(digits)}%`;
}

/** "Mar 2, 2027" from an ISO date, or '' if it is not a valid date. */
export function dateLabel(iso: string): string {
  const t = parseIsoDate(iso);
  if (t === null) return '';
  return new Date(t).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/** Milliseconds for a real yyyy-mm-dd calendar date, or null (rejects 2027-02-31 and partial dates). */
export function parseIsoDate(iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const t = Date.parse(`${iso}T00:00:00Z`);
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== iso) return null;
  return t;
}

/** Parse what a person types into a money box: "$120,000", "120k", "1.2m". */
export function parseMoney(text: string): number {
  const cleaned = text.trim().toLowerCase().replace(/^\$\s*/, '');
  if (cleaned === '') return 0;
  // Digits with optional, correctly placed thousands commas; optional decimals; optional k or m.
  const match = /^(-?(?:\d{1,3}(?:,\d{3})+|\d+)?(?:\.\d+)?)\.?\s?(k|m)?$/.exec(cleaned);
  const digits = match?.[1] ?? '';
  if (!match || !/\d/.test(digits)) return Number.NaN;
  const value = Number(digits.replace(/,/g, ''));
  const scale = match[2] === 'k' ? 1_000 : match[2] === 'm' ? 1_000_000 : 1;
  return value * scale;
}
