import { describe, expect, it } from 'vitest';
import { analyse, rank } from '../src/engine/summary';
import { readShareHash, shareHash } from '../src/share';
import { compared, fromKept, initialState, mergeFile, reducer } from '../src/state';
import { writeSaved } from '../src/storage';

const sample = initialState();
const answer = (s: Parameters<typeof compared>[0]) =>
  rank(analyse(compared(s), fromKept(s as never).settings).rows, 'power', 'avg', 'base').map((r) => [r.row.slot, Math.round(r.value)]);
const text = (hash: string) => atob(hash.replace('#shared=', '').replace(/-/g, '+').replace(/_/g, '/'));

describe('a link that carries a comparison', () => {
  it('gives the reader the same answer, to the dollar', () => {
    const link = readShareHash(shareHash(sample, 'afterTax', { hideNames: true }))!;
    expect(answer(link.kept)).toEqual(answer(sample));
    expect(link.lens).toBe('afterTax');
  });

  it('stays short enough to paste anywhere', () => {
    expect(shareHash(sample, 'power', { hideNames: false }).length).toBeLessThan(4000);
  });

  it('leaves out names unless asked, and never holds dates, ratings, notes, status or the market figure', () => {
    const id = sample.offers[0]!.id;
    const full = [
      { type: 'patchOffer', id, patch: { company: 'Zzyzx', deadline: '2026-12-31', startDate: '2027-02-01', marketBase: 123456, marketSource: 'my friend', ratings: { scope: 5, brand: 4, learning: 3, exit: 2 } } } as const,
      { type: 'setText', field: 'decision', value: 'secret plan' } as const,
      { type: 'setStatus', id, status: 'accepted' } as const,
    ].reduce(reducer, sample);
    const hidden = text(shareHash(full, 'power', { hideNames: true }));
    for (const word of ['Zzyzx', '2026-12-31', '2027-02-01', '123456', 'my friend', 'ratings', 'secret plan', 'accepted']) expect(hidden).not.toContain(word);
    expect(text(shareHash(full, 'power', { hideNames: false }))).toContain('Zzyzx');
  });

  it('carries only the compared offers and keeps their places', () => {
    const id = sample.compare[1]!;
    const link = readShareHash(shareHash(reducer(sample, { type: 'toggleCompare', id }), 'power', { hideNames: true }))!;
    expect(link.kept.offers).toHaveLength(3);
    expect(link.kept.compare.map(Boolean)).toEqual([true, false, true, true]);
  });

  it('says so when the offers are our made-up sample, and only then', () => {
    expect(readShareHash(shareHash(sample, 'power', { hideNames: true }))!.madeUp).toBe(true);
    const real = reducer(sample, { type: 'patchOffer', id: sample.compare[0]!, patch: { base: 91_234 } });
    expect(readShareHash(shareHash(real, 'power', { hideNames: true }))!.madeUp).toBe(false);
  });

  it('keeps names in any script', () => {
    const named = reducer(sample, { type: 'patchOffer', id: sample.offers[0]!.id, patch: { company: 'Ünïcode 株式会社' } });
    expect(readShareHash(shareHash(named, 'power', { hideNames: false }))!.kept.offers[0]!.company).toBe('Ünïcode 株式会社');
  });

  it('refuses links that are cut short, huge, or not ours', () => {
    const good = shareHash(sample, 'power', { hideNames: true });
    for (const bad of ['#shared=', good.slice(0, -40), '#shared=%%%', '#shared=' + 'A'.repeat(50_000), '#offers', '#shared=' + btoa('{"v":9,"offers":[]}')]) expect(readShareHash(bad)).toBeNull();
  });

  it('cannot smuggle in values the form would not accept', () => {
    const hash = '#shared=' + btoa(JSON.stringify({ v: 1, offers: [{ base: -5, company: 'x'.repeat(900), metroId: '__proto__', equity: { vestYears: 99 }, slot: 0 }] }));
    const o = readShareHash(hash)!.kept.offers[0]!;
    expect(o.base).toBe(0);
    expect(o.company.length).toBeLessThanOrEqual(80);
    expect(o.equity.vestYears).toBeLessThanOrEqual(6);
  });

  it('is never written to this browser, and keeping a copy adds to your own offers', () => {
    const link = readShareHash(shareHash(sample, 'power', { hideNames: true }))!;
    const shown = { ...fromKept(link.kept), shared: true };
    const touched: string[] = [];
    const box = { getItem: () => null, setItem: (k: string) => void touched.push(k), removeItem: (k: string) => void touched.push(k) };
    expect(writeSaved(shown, () => box)).toBe('nothing');
    expect(touched).toEqual([]);
    const mine = [{ type: 'addOffer', id: 'offer-mine' } as const, { type: 'patchOffer', id: 'offer-mine', patch: { company: 'Mine', base: 90_000 } } as const].reduce(reducer, initialState());
    const both = mergeFile(mine, link.kept).state;
    expect(both.offers).toHaveLength(5);
    expect(both.offers[0]).toEqual(mine.offers[0]);
    expect(both.shared).toBe(false);
  });
});
