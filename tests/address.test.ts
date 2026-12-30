import { describe, expect, it } from 'vitest';
import { forwardTo, MAIN, takeOver } from '../src/address';
import { initialState, reducer, toSavedFile } from '../src/state';

const mine = [{ type: 'addOffer', id: 'offer-mine' } as const, { type: 'patchOffer', id: 'offer-mine', patch: { company: 'Mine & Co ü', base: 90_000 } } as const].reduce(reducer, initialState());
const file = JSON.stringify(toSavedFile(mine));
const box = (start: string | null) => {
  let v = start;
  return { getItem: () => v, setItem: (_: string, x: string) => void (v = x), removeItem: () => void (v = null) };
};

describe('the old address', () => {
  it('forwards, and hands saved offers over once', () => {
    const old = box(file);
    const to = forwardTo('samsingh.net', '', () => old)!;
    expect(to.startsWith(MAIN + '#move=')).toBe(true);
    const fresh = box(null);
    expect(takeOver(to.slice(MAIN.length), () => fresh)).toBe(true);
    expect(fresh.getItem()).toBe(file);
    expect(old.getItem()).toBe(file);
  });
  it('keeps deep links, and stays put everywhere else', () => {
    expect(forwardTo('samsingh.net', '#offers', () => box(file))).toBe(MAIN + '#offers');
    expect(forwardTo('samsingh.net', '', () => box(null))).toBe(MAIN);
    expect(forwardTo('samsingh.net', '', () => box('{broken'))).toBe(MAIN);
    for (const h of ['offerfocus.samsingh.net', 'localhost', '127.0.0.1']) expect(forwardTo(h, '', () => box(file))).toBeNull();
  });
  it('never replaces offers already saved here, and refuses damaged ones', () => {
    const own = box('{"mine":1}');
    takeOver('#move=' + encodeURIComponent(file), () => own);
    expect(own.getItem()).toBe('{"mine":1}');
    for (const bad of ['#move=', '#move=%', '#move=%7Bbroken']) {
      const b = box(null);
      expect(takeOver(bad, () => b)).toBe(true);
      expect(b.getItem()).toBeNull();
    }
    expect(takeOver('#offers', () => box(null))).toBe(false);
  });
});
