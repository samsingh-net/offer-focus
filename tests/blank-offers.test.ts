import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, blankOffer } from '../src/engine/defaults';
import { analyse, insights, rank, skippedNote } from '../src/engine/summary';
import type { Offer } from '../src/engine/types';

const offer = (id: string, over: Partial<Offer>): Offer => ({ ...blankOffer(id), metroId: 'austin', ...over });

describe('offers with no pay typed yet are left out of the comparison', () => {
  it('compares only the offers that have a base salary', () => {
    const a = analyse([offer('a', { company: 'Northwind', base: 120_000 }), offer('b', {})], DEFAULT_SETTINGS);
    expect(a.rows.map((r) => r.name)).toEqual(['Northwind']);
    expect(rank(a.rows, 'paper', 'avg', 'base')).toHaveLength(1);
  });

  it('names the offers it left out, so the page can say so', () => {
    const a = analyse([offer('a', { base: 120_000 }), offer('b', {}), offer('c', { company: 'Birch' })], DEFAULT_SETTINGS);
    expect(a.skipped).toEqual([
      { id: 'b', letter: 'B', name: 'Offer B' },
      { id: 'c', letter: 'C', name: 'Birch' },
    ]);
  });

  it('keeps each offer on its own letter and colour slot when an earlier one is blank', () => {
    const a = analyse([offer('a', {}), offer('b', { base: 90_000 }), offer('c', { base: 95_000 })], DEFAULT_SETTINGS);
    expect(a.rows.map((r) => [r.letter, r.slot, r.name])).toEqual([
      ['B', 1, 'Offer B'],
      ['C', 2, 'Offer C'],
    ]);
  });

  it('never says a real offer leads a blank one', () => {
    const a = analyse([offer('a', { company: 'Northwind', base: 120_000 }), offer('b', {})], DEFAULT_SETTINGS);
    expect(insights(a).sentences.join(' ')).not.toMatch(/Offer B/);
  });

  it('does not measure a start-date gap against a blank offer', () => {
    const a = analyse(
      [offer('a', { base: 120_000, startDate: '2027-08-02' }), offer('b', { startDate: '2027-06-01' })],
      DEFAULT_SETTINGS,
    );
    expect(a.gaps).toEqual([]);
  });

  it('leaves nothing out when every offer has pay', () => {
    const a = analyse([offer('a', { base: 1 }), offer('b', { base: 2 })], DEFAULT_SETTINGS);
    expect(a.rows).toHaveLength(2);
    expect(a.skipped).toEqual([]);
  });
});

describe('the note that says which offers were left out', () => {
  const s = (letter: string, name = `Offer ${letter}`) => ({ id: letter, letter, name });

  it('says nothing when nothing was left out', () => {
    expect(skippedNote([])).toBe('');
  });

  it('names one offer', () => {
    expect(skippedNote([s('B')])).toBe('Offer B has no base salary yet, so it is not compared.');
  });

  it('names two or more offers', () => {
    expect(skippedNote([s('B'), s('C', 'Birch')])).toBe('Offer B and Birch have no base salary yet, so they are not compared.');
    expect(skippedNote([s('B'), s('C'), s('D')])).toBe('Offer B, Offer C and Offer D have no base salary yet, so they are not compared.');
  });
});
