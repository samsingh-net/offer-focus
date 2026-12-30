import { describe, expect, it } from 'vitest';
import { STORAGE_KEY, clearSaved, readSaved, writeSaved } from '../src/storage';
import type { Box } from '../src/storage';
import { initialState, parseSavedFile, reducer, toSavedFile } from '../src/state';

function box(start: Record<string, string> = {}) {
  const map = new Map(Object.entries(start));
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  } satisfies Box & { map: Map<string, string> };
}
const blocked = () => {
  throw new DOMException('denied', 'SecurityError');
};
const typed = () =>
  [
    { type: 'addOffer', id: 'offer-a' } as const,
    { type: 'patchOffer', id: 'offer-a', patch: { company: 'Mine', base: 90_000 } } as const,
  ].reduce(reducer, initialState());

describe('saving in this browser', () => {
  it('writes one key and reads the same offers back', () => {
    const b = box();
    expect(writeSaved(typed(), () => b)).toBe('saved');
    expect([...b.map.keys()]).toEqual([STORAGE_KEY]);
    const back = readSaved(() => b);
    expect(back.problem).toBeNull();
    expect(back.data!.offers).toEqual(typed().offers);
  });

  it('never writes the made-up sample or an untouched blank form', () => {
    const b = box();
    expect(writeSaved(initialState(), () => b)).toBe('nothing');
    expect(writeSaved(reducer(initialState(), { type: 'addOffer', id: 'offer-a' }), () => b)).toBe('nothing');
    expect(b.map.size).toBe(0);
  });

  it('takes the data away when you clear, or when the last offer goes', () => {
    const b = box({ other: 'left alone' });
    writeSaved(typed(), () => b);
    clearSaved(() => b);
    expect([...b.map.keys()]).toEqual(['other']);
    writeSaved(typed(), () => b);
    expect(writeSaved(reducer(typed(), { type: 'removeOffer', id: 'offer-a' }), () => b)).toBe('nothing');
    expect([...b.map.keys()]).toEqual(['other']);
  });

  it('says so when storage is blocked, and does not throw', () => {
    expect(writeSaved(typed(), blocked)).toBe('blocked');
    expect(readSaved(blocked)).toEqual({ data: null, problem: 'blocked' });
    expect(() => clearSaved(blocked)).not.toThrow();
    expect(clearSaved(blocked)).toBe(false);
  });

  it('says so when storage is full, and keeps the last good copy', () => {
    const b = box();
    writeSaved(typed(), () => b);
    const before = b.map.get(STORAGE_KEY);
    const full = { ...b, setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } };
    expect(writeSaved(reducer(typed(), { type: 'patchOffer', id: 'offer-a', patch: { base: 1 } }), () => full)).toBe('full');
    expect(b.map.get(STORAGE_KEY)).toBe(before);
  });

  it('starts empty on a first visit', () => {
    expect(readSaved(() => box())).toEqual({ data: null, problem: null });
  });

  it('reports data it cannot read, and leaves it in place', () => {
    const b = box({ [STORAGE_KEY]: '{"app":"offer-focus","offers":[' });
    expect(readSaved(() => b)).toEqual({ data: null, problem: 'damaged' });
    expect(b.map.has(STORAGE_KEY)).toBe(true);
  });

  it('opens data saved before a field existed, with that field at its default', () => {
    const old = JSON.parse(JSON.stringify(toSavedFile(typed())));
    delete old.offers[0].hoursPerWeek;
    delete old.offers[0].exitYears;
    delete old.offers[0].slot;
    delete old.version;
    delete old.decision;
    const back = readSaved(() => box({ [STORAGE_KEY]: JSON.stringify(old) }));
    expect(back.data!.offers[0]).toMatchObject({ company: 'Mine', base: 90_000, hoursPerWeek: 40, exitYears: 5 });
    expect(back.data!.compare[0]).toBe('offer-a');
  });

  it('data from a newer version still opens', () => {
    const next = { ...toSavedFile(typed()), version: 99, somethingNew: { a: 1 } };
    expect(parseSavedFile(JSON.stringify(next))!.offers[0]!.company).toBe('Mine');
  });
});
