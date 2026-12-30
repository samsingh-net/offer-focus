import { useId, useState } from 'react';
import type { Dispatch } from 'react';
import { EQUITY_KEYS, OFFER_KEYS, letterQuestions, pick, readLetter } from '../engine/letter';
import type { LetterResult } from '../engine/letter';
import { letterFlags } from '../engine/plan';
import type { Ask } from '../engine/plan';
import type { Equity, Offer } from '../engine/types';
import type { Action } from '../state';
import { AskList, FIRST_QUESTIONS, MoreQuestions } from './Plan';
import { copyText, todayIso, useFlash } from './kit';

/**
 * Paste the text of an offer letter and fill the open offer from it. The text is read by
 * pattern matching in this tab; it is never sent or kept, and it is cleared once used.
 */
export function LetterImport({
  offerId,
  dispatch,
  onFilled,
}: {
  offerId: string;
  dispatch: Dispatch<Action>;
  /** Called with the keys of the values filled, so the form can open their sections. */
  onFilled?: (keys: string[]) => void;
}) {
  const id = useId();
  const [text, setText] = useState('');
  const [result, setResult] = useState<LetterResult | null>(null);
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const [done, setDone] = useState('');
  // Questions for the recruiter about what the letter leaves open. They hold none of the letter's
  // words, so they stay after the letter text is cleared.
  const [asked, setAsked] = useState<string[]>([]);
  // Terms worth trying to change. They hold figures you filled in and none of the letter's words, so they stay too.
  const [kept, setKept] = useState<Ask[]>([]);
  const [copied, setCopied] = useFlash();

  const read = () => {
    const found = readLetter(text);
    setResult(found);
    setAsked(letterQuestions(found));
    setCopied('');
    setSkip(new Set());
    setDone('');
  };

  /** The ticked values, as fields of the offer. */
  const picked = () => {
    const chosen = (result?.finds ?? []).filter((f) => !skip.has(f.key));
    let offer: Partial<Offer> = {};
    let equity: Partial<Equity> = {};
    for (const f of chosen) {
      const ok = OFFER_KEYS[f.key];
      const ek = EQUITY_KEYS[f.key];
      if (ok) offer = { ...offer, ...pick(result!.offer, ok) };
      if (ek) equity = { ...equity, ...pick(result!.equity, ek) };
    }
    // A by-year split fixes the schedule length.
    if (equity.yearPercents && equity.vestYears === undefined) equity.vestYears = equity.yearPercents.length;
    if (equity.yearPercents && equity.vestYears !== equity.yearPercents.length) delete equity.yearPercents;
    return { chosen, offer, equity };
  };

  const fill = () => {
    if (!result) return;
    const { chosen, offer, equity } = picked();
    setKept(flags);
    if (Object.keys(offer).length) dispatch({ type: 'patchOffer', id: offerId, patch: offer });
    if (Object.keys(equity).length) dispatch({ type: 'patchEquity', id: offerId, patch: equity });
    onFilled?.(chosen.map((f) => f.key));
    setDone(`Filled ${chosen.length} field${chosen.length === 1 ? '' : 's'} from the letter, and cleared its text. Check each field below.`);
    setText('');
    setResult(null);
    // The Fill button is gone now: move focus to the message, just above the fields it filled.
    requestAnimationFrame(() => document.getElementById(`${id}-done`)?.focus());
  };

  const flags = result ? letterFlags(picked(), todayIso()) : kept;
  const count = result ? result.finds.filter((f) => !skip.has(f.key)).length : 0;

  return (
    <details className="letter-import no-print">
      <summary>
        <span className="letter-import-title">Fill from an offer letter</span>
        <span className="letter-import-sub">Paste its text. It is read here, never sent or saved.</span>
      </summary>
      <div className="letter-import-body">
        <label htmlFor={`${id}-text`} className="field-label">
          Offer letter text
        </label>
        <textarea
          id={`${id}-text`}
          rows={8}
          value={text}
          spellCheck={false}
          autoComplete="off"
          placeholder="Your annual base salary will be $120,000… You will receive a sign-on bonus of $15,000…"
          onChange={(e) => {
            setText(e.currentTarget.value);
            setResult(null);
            setAsked([]);
            setKept([]);
          }}
        />
        <div className="memo-actions">
          <button type="button" className="button" disabled={!text.trim()} onClick={read}>
            Read the letter
          </button>
          {text ? (
            <button
              type="button"
              className="button is-quiet"
              onClick={() => {
                setText('');
                setResult(null);
                setAsked([]);
                setKept([]);
                document.getElementById(`${id}-text`)?.focus();
              }}
            >
              Clear
            </button>
          ) : null}
          <span className="flash" id={`${id}-done`} tabIndex={-1}>
            {done}
          </span>
        </div>

        <p className="visually-hidden" role="status">
          {result ? `Found ${result.finds.length} value${result.finds.length === 1 ? '' : 's'} in the letter.` : done}
        </p>
        {result ? (
          <div className="letter-found">
            {result.finds.length === 0 ? (
              <p className="empty">Nothing recognisable was found. Type the numbers into the fields below instead.</p>
            ) : (
              <>
                <p className="letter-found-lead">
                  Found {result.finds.length} value{result.finds.length === 1 ? '' : 's'}. These are guesses from the wording, so check each one against its quote. Untick any that are wrong.
                </p>
                <ul className="letter-list">
                  {result.finds.map((f) => (
                    <li key={f.key}>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={!skip.has(f.key)}
                          onChange={(e) => {
                            const next = new Set(skip);
                            if (e.currentTarget.checked) next.delete(f.key);
                            else next.add(f.key);
                            setSkip(next);
                          }}
                        />
                        <span className="letter-label">{f.label}</span>
                        <span className="letter-value">{f.display}</span>
                      </label>
                      <q className="letter-quote">{f.quote}</q>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {result.notes.length ? (
              <ul className="letter-notes">
                {result.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            ) : null}
            {count ? (
              <div className="memo-actions">
                <button type="button" className="button" onClick={fill}>
                  Fill in {count} value{count === 1 ? '' : 's'}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
        {flags.length ? (
          <div className="letter-flags">
            <h3>Worth trying to change</h3>
            <AskList list={flags} />
            {flags.some((f) => f.say.includes('[')) ? <p className="field-hint">Fill in anything in [square brackets] before you use it.</p> : null}
          </div>
        ) : null}
        {asked.length ? (
          <div className="letter-ask">
            <h3>What to ask the recruiter</h3>
            <p>What this letter leaves out or leaves vague. Worth asking before you answer.</p>
            <ol>
              {asked.slice(0, FIRST_QUESTIONS).map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ol>
            {asked.length > FIRST_QUESTIONS ? (
              <MoreQuestions count={asked.length - FIRST_QUESTIONS}>
                <ol start={FIRST_QUESTIONS + 1}>
                  {asked.slice(FIRST_QUESTIONS).map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ol>
              </MoreQuestions>
            ) : null}
            <div className="memo-actions">
              <button
                type="button"
                className="button is-quiet"
                onClick={async () => setCopied((await copyText(asked.map((q, i) => `${i + 1}. ${q}`).join('\n'))) ? 'Copied.' : 'Could not copy. Select the questions and copy them by hand.')}
              >
                Copy the questions
              </button>
              {done ? (
                <a href="#next/ask" onClick={() => dispatch({ type: 'askAbout', id: offerId })}>What to ask for, from your numbers</a>
              ) : null}
              <span className="flash" role="status">
                {copied}
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </details>
  );
}
