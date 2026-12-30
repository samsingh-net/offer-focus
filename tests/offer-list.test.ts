import { describe, expect, it } from 'vitest';
import { blankOffer } from '../src/engine/defaults';
import { compared, initialState, isBlankOffer, mergeFile, parseSavedFile, reducer, toSavedFile, withNames } from '../src/state';
import type { Action, AppState } from '../src/state';

const run = (state: AppState, ...actions: Action[]) => actions.reduce(reducer, state);
/** Your own list, with offers o1, o2, ... each with pay. */
const mine = (n: number): AppState => {
  let s = initialState();
  for (let i = 1; i <= n; i += 1) {
    s = run(s, { type: 'addOffer', id: `offer-o${i}` }, { type: 'patchOffer', id: `offer-o${i}`, patch: { company: `Co ${i}`, base: 100_000 + i } });
  }
  return s;
};
const names = (s: AppState) => s.offers.map((o) => o.company);
const comparedNames = (s: AppState) => compared(s).map((o) => o?.company ?? null);

describe('the offer list', () => {
  it('the first offer you add replaces the made-up sample', () => {
    const s = run(initialState(), { type: 'addOffer', id: 'offer-x' });
    expect(s.isSample).toBe(false);
    expect(s.offers.map((o) => o.id)).toEqual(['offer-x']);
  });

  it('adding an offer never removes another, however many there are', () => {
    const s = mine(12);
    expect(s.offers).toHaveLength(12);
    expect(names(s)[0]).toBe('Co 1');
  });

  it('compares at most four: the first four are picked, a fifth waits in the list', () => {
    const s = mine(6);
    expect(comparedNames(s)).toEqual(['Co 1', 'Co 2', 'Co 3', 'Co 4']);
    expect(run(s, { type: 'toggleCompare', id: 'offer-o5' })).toBe(s);
  });

  it('un-picking one frees its place, and the others keep their letter and colour', () => {
    const s = run(mine(5), { type: 'toggleCompare', id: 'offer-o2' });
    expect(comparedNames(s)).toEqual(['Co 1', null, 'Co 3', 'Co 4']);
    expect(comparedNames(run(s, { type: 'toggleCompare', id: 'offer-o5' }))).toEqual(['Co 1', 'Co 5', 'Co 3', 'Co 4']);
    expect(s.offers).toHaveLength(5);
  });

  it('status is optional; declining an offer sets it aside without deleting it, and it can come back', () => {
    const s = mine(2);
    expect(s.status).toEqual({});
    const declined = run(s, { type: 'setStatus', id: 'offer-o1', status: 'declined' });
    expect(names(declined)).toEqual(['Co 1', 'Co 2']);
    expect(comparedNames(declined)).toEqual([null, 'Co 2', null, null]);
    const back = run(declined, { type: 'setStatus', id: 'offer-o1', status: 'none' }, { type: 'toggleCompare', id: 'offer-o1' });
    expect(comparedNames(back)).toEqual(['Co 1', 'Co 2', null, null]);
    expect(back.status).toEqual({});
    expect(comparedNames(run(s, { type: 'setStatus', id: 'offer-o1', status: 'accepted' }))).toEqual(comparedNames(s));
  });

  it('removing an offer can be undone, with its place, pick and status', () => {
    const s = run(mine(3), { type: 'setStatus', id: 'offer-o2', status: 'considering' });
    const gone = run(s, { type: 'removeOffer', id: 'offer-o2' });
    expect(names(gone)).toEqual(['Co 1', 'Co 3']);
    expect(gone.status).toEqual({});
    const back = run(gone, { type: 'undoRemove' });
    expect(back.offers).toEqual(s.offers);
    expect(back.compare).toEqual(s.compare);
    expect(back.status).toEqual(s.status);
    expect(back.removed).toBeNull();
  });

  it('undo never makes a second offer with the same id, if a file already brought it back', () => {
    const before = mine(2);
    const gone = run(before, { type: 'removeOffer', id: 'offer-o1' });
    const { state: back } = mergeFile(gone, parseSavedFile(JSON.stringify(toSavedFile(before)))!);
    const s = run(back, { type: 'undoRemove' });
    expect(s.offers.map((o) => o.id).sort()).toEqual(['offer-o1', 'offer-o2']);
    expect(s.removed).toBeNull();
  });

  it('undo still works when the freed place was taken: the offer returns to the list, un-picked', () => {
    const s = run(mine(5), { type: 'removeOffer', id: 'offer-o1' }, { type: 'toggleCompare', id: 'offer-o5' }, { type: 'undoRemove' });
    expect(names(s)[0]).toBe('Co 1');
    expect(comparedNames(s)).toEqual(['Co 5', 'Co 2', 'Co 3', 'Co 4']);
  });

  it('the last offer can be removed too', () => {
    expect(run(mine(1), { type: 'removeOffer', id: 'offer-o1' }).offers).toEqual([]);
  });

  it('a copy sits under its original', () => {
    expect(names(run(mine(2), { type: 'duplicateOffer', id: 'offer-o1', copyId: 'offer-c' }))).toEqual(['Co 1', 'Co 1 (copy)', 'Co 2']);
  });

  it('picking and marking the sample does not turn it into your own data', () => {
    const s = run(initialState(), { type: 'toggleCompare', id: 'sample-a' }, { type: 'setStatus', id: 'sample-b', status: 'considering' });
    expect(s.isSample).toBe(true);
    expect(s.touched).toBe(false);
  });

  it('clearing goes back to the sample and keeps nothing', () => {
    const s = run(mine(3), { type: 'setText', field: 'decision', value: 'x' }, { type: 'removeOffer', id: 'offer-o1' }, { type: 'clear' });
    expect(s).toEqual(initialState());
  });
});

describe('saved files and saved data share one format', () => {
  it('a round trip keeps every offer, pick, status, note and id', () => {
    const s = run(
      mine(7),
      { type: 'toggleCompare', id: 'offer-o2' },
      { type: 'setStatus', id: 'offer-o6', status: 'accepted' },
      { type: 'setText', field: 'decision', value: 'Going with 3.\nIt is close to home.' },
      { type: 'patchSettings', patch: { livingBudget: 31_000 } },
    );
    const back = parseSavedFile(JSON.stringify(toSavedFile(s)))!;
    expect(back.offers).toEqual(s.offers);
    expect(back.compare).toEqual(s.compare);
    expect(back.status).toEqual(s.status);
    expect(back.settings).toEqual(s.settings);
    expect(back.decision).toBe('Going with 3.\nIt is close to home.');
  });

  it('a file from before the offer list opens with its first four compared', () => {
    const old = { app: 'offer-focus', version: 1, offers: [{ company: 'A', base: 1 }, { company: 'B', base: 2 }] };
    const back = parseSavedFile(JSON.stringify(old))!;
    expect(back.compare).toEqual([back.offers[0]!.id, back.offers[1]!.id, null, null]);
    expect(back.status).toEqual({});
  });

  it('repairs damaged picks, statuses and ids instead of failing', () => {
    const back = parseSavedFile(
      JSON.stringify({
        app: 'offer-focus',
        version: 2,
        offers: [
          { id: 'offer-a', base: 1, slot: 0, status: 'declined' },
          { id: 'offer-a', base: 2, slot: 0, status: 'winner' },
          { id: '<img>', base: 3, slot: 9 },
        ],
      }),
    )!;
    const ids = back.offers.map((o) => o.id);
    expect(new Set(ids).size).toBe(3);
    expect(ids.every((id) => /^offer-[a-z0-9-]+$/.test(id))).toBe(true);
    expect(back.compare).toEqual(['offer-a', null, null, null]);
    expect(back.status).toEqual({ 'offer-a': 'declined' });
  });
});

describe('opening a file adds to the list', () => {
  const file = (s: AppState) => parseSavedFile(JSON.stringify(toSavedFile(s)))!;

  it('keeps your offers, adds the new ones and skips exact repeats', () => {
    const here = mine(2);
    const other = run(initialState(), { type: 'addOffer', id: 'offer-o1' }, { type: 'patchOffer', id: 'offer-o1', patch: { company: 'New', base: 5 } });
    const once = mergeFile(here, file(other));
    expect(names(once.state)).toEqual(['Co 1', 'Co 2', 'New']);
    expect(once).toMatchObject({ added: 1, already: 0 });
    expect(new Set(once.state.offers.map((o) => o.id)).size).toBe(3);
    expect(comparedNames(once.state)).toEqual(['Co 1', 'Co 2', 'New', null]);
    const twice = mergeFile(once.state, file(other));
    expect(twice).toMatchObject({ added: 0, already: 1 });
    expect(names(twice.state)).toHaveLength(3);
  });

  it('replaces the sample, and an untouched blank form, but nothing you typed', () => {
    expect(names(mergeFile(initialState(), file(mine(2))).state)).toEqual(['Co 1', 'Co 2']);
    const blank = run(initialState(), { type: 'addOffer', id: 'offer-z' });
    expect(names(mergeFile(blank, file(mine(2))).state)).toEqual(['Co 1', 'Co 2']);
  });

  it('over the sample it brings its own settings and notes; over your offers it leaves yours alone', () => {
    const other = run(mine(1), { type: 'patchSettings', patch: { livingBudget: 1 } }, { type: 'setText', field: 'decision', value: 'theirs' });
    expect(mergeFile(initialState(), file(other)).state).toMatchObject({ decision: 'theirs', settings: { livingBudget: 1 }, isSample: false, touched: true });
    const s = mergeFile(run(mine(2), { type: 'setText', field: 'decision', value: 'mine' }), file(other)).state;
    expect(s.decision).toBe('mine');
    expect(s.settings.livingBudget).toBe(40_000);
  });
});

describe('names from a job tracker link', () => {
  const link = [{ company: 'Acme', role: 'Analyst', metroId: 'austin' }];

  it('start your list with names only, never pay', () => {
    const s = withNames(initialState(), link);
    expect(s.isSample).toBe(false);
    expect(s.offers).toHaveLength(1);
    expect(s.offers[0]).toMatchObject({ company: 'Acme', role: 'Analyst', metroId: 'austin', base: 0, signOn: 0 });
    expect(withNames(initialState(), [{ company: 'B', role: '', metroId: '' }]).offers[0]!.metroId).toBe(blankOffer('x').metroId);
  });

  it('join offers you already typed and never replace them; the same link twice adds nothing', () => {
    const s = withNames(mine(2), link);
    expect(names(s)).toEqual(['Co 1', 'Co 2', 'Acme']);
    expect(withNames(s, link).offers).toHaveLength(3);
  });
});

describe('isBlankOffer', () => {
  it('is true only for a form nobody has typed in', () => {
    expect(isBlankOffer(blankOffer('a'))).toBe(true);
    expect(isBlankOffer({ ...blankOffer('a'), company: 'X' })).toBe(false);
    expect(isBlankOffer({ ...blankOffer('a'), metroId: 'austin' })).toBe(false);
  });
});
