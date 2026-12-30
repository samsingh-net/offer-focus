import { useId, useState } from 'react';
import type { CSSProperties, Dispatch, ReactNode } from 'react';
import { checks, headline } from '../engine/answer';
import { usd } from '../engine/format';
import type { Analysis, LensKey, Ranked } from '../engine/summary';
import { LENS_HELP, LENS_KEYS, PERIOD_KEYS, PERIOD_LABEL, SCENARIO_LABEL, rank, skippedNote } from '../engine/summary';
import { SCENARIO_KEYS } from '../engine/types';
import { cityName } from '../engine/shown';
import { hrefOf } from '../route';
import type { Action, AppState } from '../state';
import { NumberField, Segmented } from './fields';
import { MEASURED, PER, Questions } from './kit';

interface Props {
  state: AppState;
  analysis: Analysis;
  dispatch: Dispatch<Action>;
  /** The top bar, drawn on the answer's own colour. */
  top: ReactNode;
  onAdd: () => void;
}

/** Which offer pays more: the answer first, in the winner's colour, then how each offer got there. */
export function Answer({ state, analysis, dispatch, top, onAdd }: Props) {
  const { lens, period, scenario, settings } = state;
  const [measuring, setMeasuring] = useState(false);
  const measureId = useId();
  const ranked = rank(analysis.rows, lens, period, scenario);
  const says = headline(ranked, lens, period, scenario, settings);

  if (!says) {
    const first = state.offers[0];
    return (
      <div className="answer">
        <section className="hero is-level">
          {top}
          <div className="hero-text">
            <h1 tabIndex={-1}>Which offer pays you more?</h1>
            <p className="hero-by">Type a base salary for at least one offer to find out.</p>
            <div className="hero-actions">
              {first ? (
                <a className="button is-hero" href={hrefOf({ screen: 'offer', id: first.id })}>
                  Enter the pay
                </a>
              ) : (
                <button type="button" className="button is-hero" onClick={onAdd}>
                  Add an offer
                </button>
              )}
              <button type="button" className="hero-link" onClick={() => {
                  dispatch({ type: 'addSamples' });
                  requestAnimationFrame(() => document.querySelector<HTMLElement>('main h1')?.focus());
                }}
              >
                Show made-up offers
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const long = says.title.length > 60 ? ' is-longest' : says.title.length > 34 ? ' is-long' : '';
  const list = checks(analysis.rows, lens, period, scenario, settings);
  return (
    <div className="answer">
      <section className={`hero ${says.slot === null ? 'is-level' : `offer-${says.slot}`}`}>
        {top}
        <div className="hero-text">
          {state.isSample ? <p className="hero-kicker">Which job offer pays more? A made-up example:</p> : null}
          <div aria-live="polite" aria-atomic="true">
            <h1 tabIndex={-1} className={`hero-title${long}`}>
              {says.title}
            </h1>
            <p className="hero-by">
              {says.strong ? <b>{says.strong}</b> : null}
              {says.rest}
            </p>
          </div>
          <div className="hero-actions">
            {state.isSample ? (
              <button type="button" className="button is-hero" onClick={onAdd}>
                Add my offers
              </button>
            ) : (
              <a className="button is-hero" href="#offers">
                {state.shared ? 'See the offers' : analysis.rows.length > 1 ? 'Change my offers' : 'Add a second offer'}
              </a>
            )}
            <button type="button" className="hero-link" aria-expanded={measuring} aria-controls={measureId} onClick={() => setMeasuring(!measuring)}>
              {measuring ? 'Done measuring' : 'Measure it another way'}
            </button>
          </div>
          <div id={measureId} hidden={!measuring}>
            {measuring ? <Measure state={state} analysis={analysis} dispatch={dispatch} /> : null}
          </div>
        </div>
      </section>

      <div className="answer-side">
        <Ranking ranked={ranked} state={state} analysis={analysis} />
        <section className="checks" aria-labelledby="checks-title">
          <h2 id="checks-title">Check before you decide</h2>
          <Questions
            items={[
              ...list.map((c) => ({ href: hrefOf({ screen: 'check', id: c.id }), question: c.question, answer: c.answer })),
              { href: hrefOf({ screen: 'step', id: 'ask' }), question: 'What should I ask for?', answer: 'Your strongest asks, and what to say' },
            ]}
          />
        </section>
      </div>
    </div>
  );
}

/** Left: on paper. Right: on the measure in use. The lines show who moved. */
function Ranking({ ranked, state, analysis }: { ranked: Ranked[]; state: AppState; analysis: Analysis }) {
  const { lens, period, scenario } = state;
  const paper = rank(analysis.rows, 'paper', period, scenario);
  const from = new Map(paper.map((r, i) => [r.row.offer.id, i]));
  const n = ranked.length;
  const mid = (i: number) => i * 56 + 28;
  const per = PER[period];
  const plain = lens === 'paper';
  const tied = n > 1 && ranked[1]!.behind === 0;
  const place = (i: number) => ({ '--at': i }) as CSSProperties;
  return (
    <section className={`ranking${plain ? ' is-plain' : ''}`} aria-labelledby="ranking-title">
      <h2 id="ranking-title" className="visually-hidden">
        Every offer, best first
      </h2>
      <div className="ranking-heads" aria-hidden="true">
        {plain ? null : (
          <span>
            On paper, <span className="nowrap">{per}</span>
          </span>
        )}
        <span>{plain ? `On paper, ${per}` : MEASURED[lens]}</span>
      </div>
      <div className="bump" style={{ '--n': n } as CSSProperties}>
        {plain ? null : (
          <>
            <svg viewBox={`0 0 66 ${n * 56}`} preserveAspectRatio="none" aria-hidden="true">
              {/* The leader's line is drawn last, over the others. */}
              {[...ranked].reverse().map((r) => {
                const a = mid(from.get(r.row.offer.id)!);
                const b = mid(ranked.indexOf(r));
                return <path key={r.row.offer.id} className={`offer-${r.row.slot}${r.behind === 0 ? ' is-lead' : ''}`} vectorEffect="non-scaling-stroke" d={`M4 ${a}C33 ${a} 33 ${b} 62 ${b}`} />;
              })}
            </svg>
            {paper.map((r, i) => (
              <span key={r.row.offer.id} className={`bump-from figure offer-${r.row.slot}`} style={place(i)} aria-hidden="true">
                {usd(r.value)}
              </span>
            ))}
          </>
        )}
        <ol role="list">
          {ranked.map((r, i) => (
            <li key={r.row.offer.id} className={`bump-to offer-${r.row.slot}${r.behind === 0 && n > 1 && !tied ? ' is-lead' : ''}`} style={place(i)}>
              <span className="bump-name">
                <span>{r.row.name}</span>
                <small>{cityName(r.row.metroName)}</small>
              </span>
              <span className="figure">
                <span className="visually-hidden">
                  {MEASURED[lens]}, {per}:{' '}
                </span>
                {usd(r.value)}
                {plain ? null : <span className="visually-hidden">. On paper: {usd(paper[from.get(r.row.offer.id)!]!.value)}</span>}
              </span>
            </li>
          ))}
        </ol>
      </div>
      {analysis.skipped.length > 0 ? (
        <p className="ranking-skipped">
          {skippedNote(analysis.skipped)} <a href={hrefOf({ screen: 'offer', id: analysis.skipped[0]!.id })}>Add the pay</a>
        </p>
      ) : null}
    </section>
  );
}

const LENS_NAME: Record<LensKey, string> = { ...MEASURED, left: 'Left over' };

function Measure({ state, analysis, dispatch }: Pick<Props, 'state' | 'analysis' | 'dispatch'>) {
  const { lens, period, scenario, settings } = state;
  const growth = settings.scenarioGrowthPct;
  return (
    <div className="measure">
      <Segmented
        label="What to measure"
        className="is-tiles"
        value={lens}
        options={LENS_KEYS.map((k) => ({ value: k, label: LENS_NAME[k] }))}
        onChange={(v) => dispatch({ type: 'setLens', lens: v })}
      />
      <p className="measure-help">{LENS_HELP[lens]}</p>
      {lens === 'left' ? (
        <NumberField
          label="Your yearly spending"
          prefix="$"
          suffix="a year"
          money
          max={1_000_000}
          value={settings.livingBudget}
          onChange={(livingBudget) => dispatch({ type: 'patchSettings', patch: { livingBudget } })}
          hint="Rent, food, everything, in average US prices. Each city reprices it."
        />
      ) : null}
      <p className="control-label" aria-hidden="true">
        Which years
      </p>
      <Segmented
        label="Which years"
        value={period}
        options={PERIOD_KEYS.map((p) => ({ value: p, label: p === 'avg' ? 'Average' : p.toUpperCase(), title: PERIOD_LABEL[p] }))}
        onChange={(p) => dispatch({ type: 'setPeriod', period: p })}
      />
      {analysis.rows.some((r) => r.offer.equity.kind !== 'none') ? (
        <>
          <p className="control-label" aria-hidden="true">
            Share price
          </p>
          <Segmented
            label="Share price"
            value={scenario}
            options={SCENARIO_KEYS.map((s) => ({ value: s, label: `${SCENARIO_LABEL[s]}${growth[s] === 0 ? '' : ` ${Math.abs(growth[s])}%`}`, title: `${growth[s]}% a year` }))}
            onChange={(s) => dispatch({ type: 'setScenario', scenario: s })}
          />
        </>
      ) : null}
    </div>
  );
}
