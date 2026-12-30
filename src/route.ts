import { CHECK_IDS } from './engine/answer';
import type { CheckId } from './engine/answer';
import { LENS_KEYS } from './engine/summary';
import type { LensKey } from './engine/summary';

/**
 * Every screen has an address, so Back works and a screen can be linked. The address names a
 * screen (and, for the editor, an offer's random id). It never holds anything you typed.
 */
export const STEP_IDS = ['ask', 'market', 'emails', 'career', 'memo', 'card'] as const;
export type StepId = (typeof STEP_IDS)[number];

export type Route =
  | { screen: 'answer' }
  | { screen: 'check'; id: CheckId }
  | { screen: 'offers' }
  | { screen: 'offer'; id: string }
  | { screen: 'next' }
  | { screen: 'step'; id: StepId }
  | { screen: 'about'; sources?: true };

export function hrefOf(route: Route): string {
  switch (route.screen) {
    case 'check':
      return `#answer/${route.id}`;
    case 'offer':
      return `#offers/${route.id}`;
    case 'step':
      return `#next/${route.id}`;
    case 'about':
      return route.sources ? '#about/sources' : '#about';
    default:
      return `#${route.screen}`;
  }
}

/** The screen above this one, or null at the top level. */
export function parentOf(route: Route): Route | null {
  if (route.screen === 'check') return { screen: 'answer' };
  if (route.screen === 'offer') return { screen: 'offers' };
  if (route.screen === 'step') return { screen: 'next' };
  return null;
}

/** null: not one of our addresses, so stay on the current screen. */
export function readRoute(hash: string): { route: Route; lens: LensKey | null } | null {
  // "#offers?c=..." carries offer names from a job tracker; the screen is the part before "?".
  const [first, second] = hash.replace(/^#/, '').split('?')[0]!.split('/');
  const at = (route: Route, lens: LensKey | null = null) => ({ route, lens });
  switch (first) {
    case 'answer': {
      if (!second) return at({ screen: 'answer' });
      const id = CHECK_IDS.find((c) => c === second);
      return id ? at({ screen: 'check', id }) : null;
    }
    case 'offers':
      if (!second) return at({ screen: 'offers' });
      return /^[a-z0-9-]+$/.test(second) ? at({ screen: 'offer', id: second }) : null;
    case 'next': {
      if (!second) return at({ screen: 'next' });
      const id = STEP_IDS.find((s) => s === second);
      return id ? at({ screen: 'step', id }) : null;
    }
    case 'about':
      return at(second === 'sources' ? { screen: 'about', sources: true } : { screen: 'about' });
    // Addresses from before round 7, in shared links and bookmarks.
    case 'compare':
      return at({ screen: 'answer' }, LENS_KEYS.find((k) => k === second) ?? null);
    case 'decide':
      return at({ screen: 'next' });
    default:
      return null;
  }
}
