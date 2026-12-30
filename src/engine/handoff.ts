import { isKnownMetro } from '../data/metros';

/**
 * A job tracker can open Offer Focus with offer names in the address, so the
 * offers do not have to be typed twice:
 *
 *   #offers?c=<company>&r=<role>&m=<city id>&c1=...&r1=...&m1=...   (up to 4 offers)
 *
 * Only names travel this way, never pay: the reader takes no other keys, drops any value that
 * looks like money, and the app clears the address as soon as it has read it.
 */
export interface OfferName {
  company: string;
  role: string;
  metroId: string;
}

const MAX = 4;
const LENGTH = 60;
/** A run of 4+ digits, a dollar sign, "1,200", or a number followed by % or a lone k ("120k", not "7 Kings"). */
const PAY_SHAPED = /\d{4,}|\$|\d,\d{3}|\d\s*(?:%|k\b)/i;

function clean(raw: string | null): string {
  if (!raw) return '';
  // Control characters and angle brackets never belong in a company name or a role.
  // eslint-disable-next-line no-control-regex
  const text = raw.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
  if (PAY_SHAPED.test(text)) return '';
  return text.slice(0, LENGTH).trim();
}

function decode(query: string): URLSearchParams {
  const params = new URLSearchParams();
  for (const part of query.split('&')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq);
    let value = '';
    try {
      value = decodeURIComponent(part.slice(eq + 1).replace(/\+/g, ' '));
    } catch {
      value = '';
    }
    params.set(key, value);
  }
  return params;
}

export function readOfferNames(hash: string): OfferName[] {
  const match = /^#offers\?(.*)$/.exec(hash);
  if (!match) return [];
  const params = decode(match[1] ?? '');
  const out: OfferName[] = [];
  for (let i = 0; i < MAX + 1 && out.length < MAX; i++) {
    const suffix = i === 0 ? '' : String(i);
    const company = clean(params.get(`c${suffix}`));
    const role = clean(params.get(`r${suffix}`));
    const metro = clean(params.get(`m${suffix}`));
    if (!company && !role) continue;
    out.push({ company, role, metroId: metro && isKnownMetro(metro) ? metro : '' });
  }
  return out;
}
