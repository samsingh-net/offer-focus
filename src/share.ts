import { blankEquity, blankOffer } from './engine/defaults';
import { LENS_KEYS } from './engine/summary';
import type { LensKey } from './engine/summary';
import type { Offer } from './engine/types';
import { compared, isMadeUp, parseSavedFile } from './state';
import type { Kept } from './state';

/**
 * A link that carries a comparison: "#shared=<text>".
 *
 * Nothing is uploaded. The offers are written into the part of the address after "#", which browsers
 * keep to themselves and never send to a server. So whoever has the link has the numbers, and nobody
 * else does. The link holds only what the answer needs. It leaves out dates, status, ratings, notes and
 * your market figure, and it leaves out company names unless you turn them on.
 */
const KEY = '#shared=';
const VERSION = 1;
/** Four full offers come to about 2,500 characters. Anything far longer is not one of our links. */
const MAX_LENGTH = 12_000;

/** Never put into a link. */
const PRIVATE: readonly (keyof Offer)[] = ['id', 'startDate', 'deadline', 'marketBase', 'marketSource', 'ratings'];

const encode = (text: string): string => {
  let bytes = '';
  for (const b of new TextEncoder().encode(text)) bytes += String.fromCharCode(b);
  return btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const decode = (text: string): string => {
  const bytes = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes, (c) => c.charCodeAt(0)));
};

/** Only what differs from an empty form, so the link stays short. */
const changed = (value: object, blank: object): Record<string, unknown> =>
  Object.fromEntries(Object.entries(value).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify((blank as Record<string, unknown>)[k])));

export function shareHash(state: Kept, lens: LensKey, options: { hideNames: boolean }): string {
  const offers = compared(state).flatMap((o, slot) => {
    if (!o) return [];
    const { equity, ...rest } = changed(o, blankOffer('')) as Record<string, unknown> & { equity?: object };
    for (const key of PRIVATE) delete rest[key];
    if (options.hideNames) delete rest.company;
    return [{ ...rest, ...(equity ? { equity: changed(equity, blankEquity()) } : {}), slot }];
  });
  const { scenarioGrowthPct, livingBudget } = state.settings;
  // Our fictional sample says so in the link, or the reader would take its pay for real.
  const picked = compared(state).filter((o) => o !== null);
  const madeUp = picked.length > 0 && picked.every(isMadeUp);
  return KEY + encode(JSON.stringify({ v: VERSION, lens, offers, settings: { scenarioGrowthPct, livingBudget }, ...(madeUp ? { madeUp } : {}) }));
}

export const isShareHash = (hash: string): boolean => hash.startsWith(KEY);

/** null: cut short, damaged or not ours. Every value goes through the same reader as a saved file. */
export function readShareHash(hash: string): { kept: Kept; lens: LensKey; madeUp: boolean } | null {
  const text = hash.slice(KEY.length);
  if (!isShareHash(hash) || text.length > MAX_LENGTH) return null;
  try {
    const data = JSON.parse(decode(text)) as { v?: unknown; lens?: unknown; offers?: unknown; settings?: unknown; madeUp?: unknown };
    if (data.v !== VERSION || !Array.isArray(data.offers)) return null;
    const offers = data.offers.slice(0, 4).map((raw, i) => {
      const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const blank = blankOffer(`offer-shared-${i + 1}`);
      const equity = o.equity && typeof o.equity === 'object' ? o.equity : {};
      return { ...blank, ...o, id: blank.id, startDate: '', deadline: '', equity: { ...blankEquity(), ...equity }, status: null };
    });
    const kept = parseSavedFile(JSON.stringify({ app: 'offer-focus', version: 2, offers, settings: data.settings, decision: '', changeMind: '' }));
    return kept && { kept, lens: LENS_KEYS.find((k) => k === data.lens) ?? 'power', madeUp: data.madeUp === true };
  } catch {
    return null;
  }
}
