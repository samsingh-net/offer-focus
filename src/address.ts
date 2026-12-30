import { parseSavedFile } from './state';
import { STORAGE_KEY } from './storage';
import type { Box } from './storage';

/**
 * Offer Focus has one main address. The older one, samsingh.net/offer-focus/, still opens it.
 *
 * Browsers keep saved offers per address, so a plain redirect would make them look lost. The old
 * address therefore hands them over once, in the part of the link after "#", which is never sent
 * to a server. The new address takes them only if this browser has none of its own there.
 */
export const OLD_HOST = 'samsingh.net';
export const MAIN = 'https://offerfocus.samsingh.net/';
const MOVE = '#move=';

const saved = (open: () => Box): string | null => {
  try {
    return open().getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

/** Where the old address sends a visitor, or null when this is not the old address. */
export function forwardTo(host: string, hash: string, open: () => Box): string | null {
  if (host !== OLD_HOST) return null;
  const raw = saved(open);
  // A shared comparison or another deep link wins: the saved offers move on a later, plain visit.
  return MAIN + (hash || (raw && parseSavedFile(raw) ? MOVE + encodeURIComponent(raw) : ''));
}

/** Take in offers handed over by the old address. True when the address held some and must be cleared. */
export function takeOver(hash: string, open: () => Box): boolean {
  if (!hash.startsWith(MOVE)) return false;
  try {
    const raw = decodeURIComponent(hash.slice(MOVE.length));
    if (parseSavedFile(raw) && open().getItem(STORAGE_KEY) === null) open().setItem(STORAGE_KEY, raw);
  } catch {
    // Damaged, or storage is blocked: the old address still has its copy.
  }
  return true;
}
