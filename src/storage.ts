import { isBlankOffer, parseSavedFile, toSavedFile } from './state';
import type { AppState, Kept } from './state';

/**
 * Offers are kept in this browser, under one key, in the same format as "Save to file". This is
 * the only file that touches browser storage, and nothing in it goes over the network. Storage can
 * be switched off, full, or hold something unreadable, so every call can fail and says how.
 */
export const STORAGE_KEY = 'offer-focus';

export type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Open = () => Box;
export const browser: Open = () => window.localStorage;

export type SaveResult = 'saved' | 'nothing' | 'blocked' | 'full';

export function readSaved(open: Open = browser): { data: Kept | null; problem: 'blocked' | 'damaged' | null } {
  let raw: string | null;
  try {
    raw = open().getItem(STORAGE_KEY);
  } catch {
    return { data: null, problem: 'blocked' };
  }
  if (raw === null) return { data: null, problem: null };
  const data = parseSavedFile(raw);
  return data ? { data, problem: null } : { data: null, problem: 'damaged' };
}

/** Keep your offers. The made-up sample and a comparison from a link are never written, and an emptied list is taken away. */
export function writeSaved(state: AppState, open: Open = browser): SaveResult {
  if (state.isSample || state.shared) return 'nothing';
  const empty = state.offers.every(isBlankOffer);
  try {
    if (empty) open().removeItem(STORAGE_KEY);
    else open().setItem(STORAGE_KEY, JSON.stringify(toSavedFile(state)));
  } catch (error) {
    const name = error instanceof Error || error instanceof DOMException ? error.name : '';
    return /quota/i.test(name) ? 'full' : 'blocked';
  }
  return empty ? 'nothing' : 'saved';
}

/** True if the copy in this browser is gone. */
export function clearSaved(open: Open = browser): boolean {
  try {
    open().removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
