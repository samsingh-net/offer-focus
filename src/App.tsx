import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { CHECK_IDS, checks } from './engine/answer';
import { readOfferNames } from './engine/handoff';
import { analyse, insights as buildInsights } from './engine/summary';
import { FEEDBACK } from './feedback';
import { hrefOf, parentOf, readRoute } from './route';
import type { Route } from './route';
import { isShareHash, readShareHash } from './share';
import { compared, fromKept, initialState, mergeFile, newId, reducer, withNames } from './state';
import type { AppState } from './state';
import { STORAGE_KEY, clearSaved, readSaved, writeSaved } from './storage';
import type { SaveResult } from './storage';
import { About } from './ui/About';
import { Answer } from './ui/Answer';
import { Detail } from './ui/Detail';
import { NextStep, Step } from './ui/NextStep';
import { OfferEditor } from './ui/OfferEditor';
import { Offers, offerTitle } from './ui/Offers';

const NAV: readonly { route: Route; label: string }[] = [
  { route: { screen: 'offers' }, label: 'My offers' },
  { route: { screen: 'answer' }, label: 'Answer' },
  { route: { screen: 'next' }, label: 'Next step' },
];

const TITLE = document.title;

/** A comparison from a link, or null when the address holds none that can be read. */
function fromLink(hash: string): AppState | null {
  const link = readShareHash(hash);
  return link && { ...fromKept(link.kept), lens: link.lens, shared: true, sharedSample: link.madeUp, touched: false };
}

export function App() {
  // What this browser kept from last time, read once.
  const [kept] = useState(() => readSaved());
  const [state, dispatch] = useReducer(reducer, undefined, () => {
    const link = fromLink(window.location.hash);
    if (link) return link;
    const start = kept.data ? fromKept(kept.data) : initialState();
    // Offer names from a job tracker link join the list. The effect below clears them from the address.
    const names = readOfferNames(window.location.hash);
    const lens = readRoute(window.location.hash)?.lens;
    const named = names.length > 0 ? withNames(start, names) : start;
    return lens ? { ...named, lens } : named;
  });
  const [route, setRoute] = useState<Route>(() => readRoute(window.location.hash)?.route ?? { screen: 'answer' });
  const [saving, setSaving] = useState<SaveResult>('nothing');
  const [damaged, setDamaged] = useState(kept.problem === 'damaged');
  const [badLink, setBadLink] = useState(() => isShareHash(window.location.hash) && !readShareHash(window.location.hash));

  const slots = useMemo(() => compared(state), [state.offers, state.compare]);
  const analysis = useMemo(() => analyse(slots, state.settings), [slots, state.settings]);
  const insights = useMemo(() => buildInsights(analysis), [analysis]);

  // Listeners are set once, so they read the newest state and screen through refs.
  const current = useRef(state);
  current.current = state;
  const here = useRef(route);
  here.current = route;

  /* Keep your offers in this browser, each time something you typed or chose changes. */
  useEffect(() => {
    // An unreadable copy is left alone until you say so: it may be from a newer version.
    if (!damaged) setSaving(writeSaved(current.current));
  }, [damaged, state.offers, state.compare, state.status, state.settings, state.decision, state.changeMind, state.isSample, state.shared]);

  /* Another tab changed the saved offers: show the same ones here, so neither tab overwrites the other. */
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY && e.key !== null) return;
      if (current.current.shared) return;
      const next = readSaved();
      if (next.problem) return;
      setDamaged(false);
      dispatch({ type: 'replace', state: next.data ? fromKept(next.data, current.current) : initialState() });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  /* Only when saving fails: warn before a reload or close throws away typed offers. */
  const atRisk = state.touched && !state.isSample && !state.shared && (damaged || saving === 'blocked' || saving === 'full');
  useEffect(() => {
    if (!atRisk) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [atRisk]);

  /* ───────────── Screens and their addresses ───────────── */

  const scrolls = useRef(new Map<string, number>());
  useEffect(() => {
    // The first address may be empty, old, or hold names from a link: replace it with the screen's own.
    window.history.scrollRestoration = 'manual';
    window.history.replaceState(null, '', hrefOf(here.current));
    const onHash = () => {
      const { hash } = window.location;
      if (isShareHash(hash)) {
        // A link opened in a tab that is already here. The numbers leave the address at once.
        const link = fromLink(hash);
        setBadLink(!link);
        if (link) dispatch({ type: 'replace', state: link });
        window.history.replaceState(null, '', '#answer');
        setRoute({ screen: 'answer' });
        return;
      }
      const names = readOfferNames(hash);
      if (names.length > 0) dispatch({ type: 'replace', state: withNames(current.current, names) });
      const next = readRoute(hash);
      if (!next) {
        window.history.replaceState(null, '', hrefOf(here.current));
        return;
      }
      if (next.lens) dispatch({ type: 'setLens', lens: next.lens });
      if (hash !== hrefOf(next.route)) window.history.replaceState(null, '', hrefOf(next.route));
      if (hrefOf(next.route) === hrefOf(here.current)) return;
      scrolls.current.set(hrefOf(here.current), window.scrollY);
      setRoute(next.route);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // A link to an offer that is gone shows the list; a question with nothing to compare shows the answer.
  const offer = route.screen === 'offer' ? state.offers.find((o) => o.id === route.id) : undefined;
  const empty = analysis.rows.length === 0;
  const gone = route.screen === 'offer' && !offer;
  const shown: Route = gone ? { screen: 'offers' } : empty && ['check', 'next', 'step'].includes(route.screen) ? { screen: 'answer' } : route;
  useEffect(() => {
    if (!gone) return;
    window.history.replaceState(null, '', '#offers');
    setRoute({ screen: 'offers' });
  }, [gone]);

  const title =
    shown.screen === 'check'
      ? checks(analysis.rows, state.lens, state.period, state.scenario, state.settings).find((c) => c.id === shown.id)?.question
      : shown.screen === 'offer' && offer
        ? offerTitle(offer, state.compare.indexOf(offer.id))
        : shown.screen === 'about'
          ? 'How it works'
          : shown.screen === 'answer'
            ? null
            : (NAV.find((n) => n.route.screen === (parentOf(shown) ?? shown).screen)?.label ?? null);
  useEffect(() => {
    document.title = title ? `${title} · Offer Focus` : TITLE;
  }, [title]);

  // Going in: start at the top, on the heading. Coming back: return to the row that was tapped.
  const last = useRef(shown);
  useLayoutEffect(() => {
    const from = last.current;
    last.current = shown;
    if (hrefOf(from) === hrefOf(shown)) return;
    const up = parentOf(from);
    const opener = up && hrefOf(up) === hrefOf(shown) ? document.querySelector<HTMLElement>(`main a[href="${hrefOf(from)}"]`) : null;
    if (opener) {
      window.scrollTo({ top: scrolls.current.get(hrefOf(shown)) ?? 0, behavior: 'instant' });
      opener.focus({ preventScroll: true });
    } else if (!(shown.screen === 'about' && shown.sources)) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
    }
  });

  const add = () => {
    const id = newId();
    dispatch({ type: 'addOffer', id });
    window.location.hash = hrefOf({ screen: 'offer', id });
  };
  const clear = () => {
    const cleared = clearSaved();
    dispatch({ type: 'clear' });
    setDamaged(false);
    return cleared;
  };

  /* Leaving a comparison someone sent: back to your own offers, with or without a copy of theirs. */
  const leaveLink = (copy: boolean) => {
    const saved = readSaved();
    if (saved.problem === 'damaged') setDamaged(true);
    const mine = saved.data ? fromKept(saved.data, state) : initialState();
    const { offers, compare, status, settings, decision, changeMind } = state;
    dispatch({ type: 'replace', state: copy ? mergeFile(mine, { offers, compare, status, settings, decision, changeMind }).state : mine });
    const next: Route = { screen: copy ? 'offers' : 'answer' };
    window.history.replaceState(null, '', hrefOf(next));
    setRoute(next);
    requestAnimationFrame(() => document.querySelector<HTMLElement>('main h1')?.focus());
  };

  const section = (parentOf(shown) ?? shown).screen;
  const nav = NAV.map((n) => (
    <a key={n.label} href={hrefOf(n.route)} aria-current={n.route.screen === shown.screen ? 'page' : n.route.screen === section ? 'true' : undefined}>
      {n.label}
    </a>
  ));
  const top = (
    <header className="topbar no-print">
      <a className="wordmark" href="#answer" aria-label="Offer Focus, answer">
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="3" />
          <circle cx="16" cy="16" r="5" fill="currentColor" />
        </svg>
        Offer Focus
      </a>
      <nav className="tabs" aria-label="Main">
        {nav}
      </nav>
      {state.isSample ? <span className="sample-tag">Sample</span> : null}
    </header>
  );

  const problem = damaged && !state.shared
    ? `The offers kept in this browser could not be read${atRisk ? ', so your new ones are not saved' : ''}.`
    : atRisk
    ? saving === 'full'
      ? 'This browser has no room left, so your last changes are not saved.'
      : 'This browser blocks saving, so your offers go when you close the page.'
    : '';
  const props = { state, analysis, insights, dispatch };

  return (
    <div className="app" data-screen={shown.screen}>
      <button type="button" className="skip no-print" onClick={() => document.querySelector<HTMLElement>('main h1')?.focus()}>
        Skip to the content
      </button>
      {shown.screen === 'answer' ? null : top}
      <main>
        {state.shared ? (
          <div className="shared-bar no-print" role="region" aria-label="Shared comparison">
            <p>
              <b>Someone shared this comparison with you.</b>{state.sharedSample ? ' These are made-up sample offers, not real pay.' : ''} Nothing here is saved{kept.data ? ', and your own offers are untouched' : ''}.
            </p>
            <div className="actions">
              <button type="button" className="button is-small" onClick={() => leaveLink(true)}>
                Keep a copy
              </button>
              <button type="button" className="link-button" onClick={() => leaveLink(false)}>
                {kept.data ? 'Back to my offers' : 'Close it'}
              </button>
            </div>
          </div>
        ) : null}
        {badLink ? (
          <p className="problem no-print" role="alert">
            That shared link is cut short or damaged, so there is nothing to show. Ask for it again.{' '}
            <button type="button" className="link-button" onClick={() => setBadLink(false)}>
              Close
            </button>
          </p>
        ) : null}
        {problem ? (
          <p className="problem no-print" role="alert">
            {problem}{' '}
            {damaged ? (
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  clearSaved();
                  setDamaged(false);
                }}
              >
                Replace the old copy
              </button>
            ) : shown.screen === 'offers' ? null : (
              <a href="#offers">See your data</a>
            )}
          </p>
        ) : null}
        {shown.screen === 'answer' ? <Answer {...props} top={top} onAdd={add} /> : null}
        {shown.screen === 'check' && CHECK_IDS.includes(shown.id) ? <Detail id={shown.id} {...props} /> : null}
        {shown.screen === 'offers' ? <Offers state={state} dispatch={dispatch} saving={saving} damaged={damaged} onAdd={add} onClear={clear} /> : null}
        {shown.screen === 'offer' && offer ? <OfferEditor key={offer.id} offer={offer} state={state} dispatch={dispatch} onAdd={add} /> : null}
        {shown.screen === 'next' ? <NextStep {...props} /> : null}
        {shown.screen === 'step' ? <Step id={shown.id} {...props} /> : null}
        {shown.screen === 'about' ? <About sources={shown.sources === true} /> : null}
      </main>
      <footer className="foot no-print">
        <p>
          Saved only in your browser, never sent. Estimates, not tax advice: single filer, 2027 federal and 2026 state rules.
        </p>
        <p className="foot-links">
          <a href="#about">How it works</a>
          <a href="#about/sources">Sources</a>
          <a href="https://samsingh.net/">Made by Sam Singh</a>
          {FEEDBACK ? (
            <a href={FEEDBACK} target="_blank" rel="noopener noreferrer">
              Send feedback<span className="visually-hidden"> (opens another site; your offers are not included)</span>
            </a>
          ) : null}
        </p>
      </footer>
      <nav className="tabbar no-print" aria-label="Main">
        {nav}
      </nav>
    </div>
  );
}
