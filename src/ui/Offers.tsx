import { useEffect, useRef, useState } from 'react';
import type { Dispatch } from 'react';
import { getMetro } from '../data/metros';
import { SAMPLE_NOTICE } from '../data/samples';
import { MAX_OFFERS } from '../engine/defaults';
import { usd } from '../engine/format';
import { hasPay } from '../engine/summary';
import type { Offer } from '../engine/types';
import { hrefOf } from '../route';
import { isMadeUp, mergeFile, parseSavedFile, toSavedFile } from '../state';
import type { Action, AppState, Status } from '../state';
import type { SaveResult } from '../storage';
import { Chevron, downloadBlob, letterOf } from './kit';

const STATUS_OPTIONS: readonly { value: Status | 'none'; label: string }[] = [
  { value: 'none', label: 'No status' },
  { value: 'considering', label: 'Considering' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'declined', label: 'Declined' },
];

export const offerTitle = (offer: Offer, slot: number): string => offer.company.trim() || (slot >= 0 ? `Offer ${letterOf(slot)}` : 'Unnamed offer');

/** The removed offer whose Undo has already been given focus once. */
let offered = '';
/** The control that was pressed is about to go: put focus somewhere sensible once the page is redrawn. */
const focusNext = (selector: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus());

interface Props {
  state: AppState;
  dispatch: Dispatch<Action>;
  saving: SaveResult;
  /** Something is kept in this browser that could not be read. */
  damaged: boolean;
  onAdd: () => void;
  onClear: () => boolean;
}

export function Offers({ state, dispatch, saving, damaged, onAdd, onClear }: Props) {
  const [notice, setNotice] = useState('');
  const [clearing, setClearing] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const removedId = state.removed?.offer.id;
  useEffect(() => {
    if (!removedId || offered === removedId) return;
    offered = removedId;
    undoButton.current?.focus();
  }, [removedId]);
  const undo = () => {
    offered = '';
    dispatch({ type: 'undoRemove' });
    if (removedId) focusNext(`a[href="${hrefOf({ screen: 'offer', id: removedId })}"]`);
  };
  const picks = state.compare.filter(Boolean).length;
  const active = state.offers.filter((o) => state.status[o.id] !== 'declined');
  const declined = state.offers.filter((o) => state.status[o.id] === 'declined');
  const madeUp = state.isSample ? 0 : state.offers.filter(isMadeUp).length;
  const full = picks >= MAX_OFFERS;

  const saveFile = () => {
    downloadBlob(new Blob([JSON.stringify(toSavedFile(state), null, 2)], { type: 'application/json' }), 'my-offers.offerfocus.json');
    setNotice('Saved to a file on this device.');
  };

  const openFile = async (file: File | undefined) => {
    if (!file) return;
    // A saved file is a few kilobytes. Anything huge was picked by mistake and would freeze the tab while it is read.
    const text = file.size > 1_000_000 ? '' : await file.text().catch(() => '');
    const parsed = parseSavedFile(text);
    if (!parsed) {
      setNotice('That is not an Offer Focus file. Nothing was changed.');
      return;
    }
    const { state: next, added, already } = mergeFile(state, parsed);
    dispatch({ type: 'replace', state: next });
    setNotice(`Added ${added} offer${added === 1 ? '' : 's'}.${already ? ` ${already} ${already === 1 ? 'was' : 'were'} already here.` : ''}`);
  };

  const row = (o: Offer) => {
    const slot = state.compare.indexOf(o.id);
    const name = offerTitle(o, slot);
    const status = state.status[o.id] ?? 'none';
    return (
      <li key={o.id} className={`offer-row${slot >= 0 ? ` offer-${slot}` : ' is-aside'}`}>
        <a className="offer-open" href={hrefOf({ screen: 'offer', id: o.id })}>
          <span>
            <span className="offer-row-name">
              {name}
              {!state.isSample && isMadeUp(o) ? <small className="made-up">made up</small> : null}
            </span>
            <span className="offer-row-meta">
              {o.role.trim() ? `${o.role.trim()}, ` : ''}
              {getMetro(o.metroId).name}
            </span>
          </span>
          <span className="offer-row-pay">{hasPay(o) ? <><span className="figure">{usd(o.base)}</span> base</> : <b>Add the pay</b>}</span>
          <Chevron />
        </a>
        <div className="offer-row-controls">
          <label className={`check${full && slot < 0 ? ' is-off' : ''}`}>
            <input
              type="checkbox"
              checked={slot >= 0}
              disabled={full && slot < 0}
              onChange={() => dispatch({ type: 'toggleCompare', id: o.id })}
              aria-label={`Compare ${name}`}
            />
            Compare
          </label>
          <select aria-label={`Status of ${name}`} value={status} onChange={(e) => dispatch({ type: 'setStatus', id: o.id, status: e.currentTarget.value as Status | 'none' })}>
            {STATUS_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </li>
    );
  };

  return (
    <div className="offers">
      <header className="offers-head">
        <h1 tabIndex={-1}>{state.shared ? 'Shared offers' : state.isSample ? 'Made-up offers' : 'My offers'}</h1>
        {state.isSample ? <p>{SAMPLE_NOTICE}</p> : null}
        {state.shared ? null : (
          <button type="button" className="button" onClick={onAdd}>
            {state.isSample ? 'Add my own offer' : state.offers.length ? 'Add another offer' : 'Add an offer'}
          </button>
        )}
      </header>

      {state.offers.length > 0 ? (
        <p className="offers-count" role="status">
          Comparing {picks} of {state.offers.length}.{state.offers.length > picks && full ? ` ${MAX_OFFERS} is the most at once: untick one to swap.` : ''}
        </p>
      ) : null}
      <div className="undo">
        {state.removed ? (
          <>
            <span id="removed-name">Removed {state.removed.offer.company.trim() || 'the offer'}.</span>{' '}
            <button type="button" className="link-button" ref={undoButton} aria-describedby="removed-name" onClick={undo}>
              Undo
            </button>
          </>
        ) : null}
      </div>
      <ul className="offer-list" role="list">
        {active.map(row)}
      </ul>
      {declined.length ? (
        <section className="set-aside" aria-labelledby="aside-title">
          <h2 id="aside-title">Declined</h2>
          <ul className="offer-list" role="list">
            {declined.map(row)}
          </ul>
        </section>
      ) : null}
      {active.filter(hasPay).length > 0 && picks > 0 && !state.isSample ? (
        <a className="button is-wide" href="#answer">
          {picks > 1 ? 'See which pays more' : 'See what it is worth'}
        </a>
      ) : null}

      {/* These act on your own saved offers, so they wait until you are back on them. */}
      <section className="your-data" aria-labelledby="data-title" hidden={state.shared}>
        <h2 id="data-title">Your data</h2>
        <p>
          {saving === 'blocked'
            ? 'This browser blocks saving, so these offers go when you close the page. Save them to a file.'
            : saving === 'full'
              ? 'This browser has no room left, so your last changes are not saved. Save them to a file.'
              : 'Saved only in your browser, never sent. A private window forgets them when it closes.'}
        </p>
        <div className="actions">
          {state.isSample ? null : (
            <button type="button" className="button is-quiet" onClick={saveFile}>
              Save to file
            </button>
          )}
          <button type="button" className="button is-quiet" onClick={() => fileInput.current?.click()}>
            Open file
          </button>
          {state.isSample ? null : madeUp > 0 ? (
            <button type="button" className="button is-quiet" onClick={() => dispatch({ type: 'dropSamples' })}>
              Remove the made-up offers
            </button>
          ) : (
            <button type="button" className="button is-quiet" onClick={() => dispatch({ type: 'addSamples' })}>
              Add made-up offers
            </button>
          )}
          {(!state.isSample || damaged) && !clearing ? (
            <button type="button" id="clear-data" className="button is-quiet is-danger" onClick={() => setClearing(true)}>
              Clear my data
            </button>
          ) : null}
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            className="visually-hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              void openFile(e.currentTarget.files?.[0]);
              e.currentTarget.value = '';
            }}
          />
        </div>
        {clearing ? (
          <div className="confirm" role="group" aria-labelledby="clear-ask">
            <p id="clear-ask">Delete every offer and note from this browser? This cannot be undone.</p>
            <div className="actions">
              <button
                type="button"
                className="button is-danger"
                onClick={() => {
                  setClearing(false);
                  focusNext('main h1');
                  setNotice(onClear() ? 'Cleared. Nothing is left in this browser.' : 'Cleared from this page. This browser blocks saving, so nothing was kept.');
                }}
              >
                Delete everything
              </button>
              <button type="button" className="button is-quiet"
                autoFocus
                onClick={() => {
                  setClearing(false);
                  focusNext('#clear-data');
                }}
              >
                Keep my offers
              </button>
            </div>
          </div>
        ) : null}
        <p className="flash" role="status">
          {notice}
        </p>
      </section>
    </div>
  );
}
