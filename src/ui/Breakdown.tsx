import { useState } from 'react';
import type { Dispatch } from 'react';
import { dollars, usd, usdShort } from '../engine/format';
import { computeOffer } from '../engine/comp';
import { equityStory, yearNotes } from '../engine/plan';
import type { Analysis, Row } from '../engine/summary';
import { PERIOD_LABEL, SCENARIO_LABEL, metric } from '../engine/summary';
import type { ScenarioKey, YearResult } from '../engine/types';
import { SCENARIO_KEYS } from '../engine/types';
import type { Action, AppState } from '../state';
import { taxShown, yearParts } from '../engine/shown';
import { SourceLine } from './About';
import { NumberField } from './fields';
import { OfferName, Panel } from './kit';

interface Props {
  state: AppState;
  analysis: Analysis;
  dispatch: Dispatch<Action>;
}

/* ───────────────────────── Year by year ───────────────────────── */

const PARTS = [
  { key: 'base', label: 'Base salary' },
  { key: 'cash', label: 'Bonus and one-time cash' },
  { key: 'equity', label: 'Stock' },
  { key: 'benefits', label: 'Match and benefits' },
] as const;

const partOf = (y: { parts: ReturnType<typeof yearParts> }, key: (typeof PARTS)[number]['key']) => y.parts.find((p) => p.key === key)!.amount;

/** Sentences about each offer, under a chart or table. Offers with nothing to say are left out. */
function PlainNotes({ title, items }: { title?: string; items: { row: Row; notes: string[] }[] }) {
  const shown = items.filter((item) => item.notes.length > 0);
  if (shown.length === 0) return null;
  return (
    <div className="plain-notes">
      {title ? <h3>{title}</h3> : null}
      <ul role="list">
        {shown.map(({ row, notes }) => (
          <li key={row.offer.id} className={`offer-${row.slot}`}>
            <span className="plain-notes-name">
              <OfferName row={row} />
            </span>
            {notes.map((note, i) => (
              <span key={i} className="plain-note">
                {note}
              </span>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function YearByYear({ state, analysis }: Props) {
  const { scenario } = state;
  const rows = analysis.rows;
  const max = Math.max(1, ...rows.flatMap((r) => r.results[scenario].years.map((y) => y.totalComp)));
  const [hover, setHover] = useState<{ id: string; year: number } | null>(null);
  const H = 132;
  const noted = rows.map((row) => ({ row, notes: yearNotes(row.offer, row.results[scenario]) }));

  return (
    <Panel id="yby-title" title="What each year is made of" lead="Pay on paper in each of your first four years." more>
      <ul className="legend" aria-label="What each shade means">
        {PARTS.map((p) => (
          <li key={p.key}>
            <span className={`swatch part-${p.key}`} aria-hidden="true" />
            {p.label}
          </li>
        ))}
      </ul>
      <div className="multiples">
        {rows.map((row) => {
          const years = row.results[scenario].years.map((y) => ({ ...y, parts: yearParts(y) }));
          return (
            <figure key={row.offer.id} className={`multiple offer-${row.slot}`}>
              <figcaption>
                <OfferName row={row} />
              </figcaption>
              <div className="columns" role="group" aria-label={`${row.name}, total compensation by year. Use the left and right arrow keys to move between years.`}>
                {years.map((y) => {
                  const active = hover?.id === row.offer.id && hover.year === y.year;
                  return (
                    <button
                      type="button"
                      key={y.year}
                      // One tab stop per chart; the arrow keys move between its four years.
                      tabIndex={y.year === 1 ? 0 : -1}
                      className={`column${active ? ' is-active' : ''}`}
                      onMouseEnter={() => setHover({ id: row.offer.id, year: y.year })}
                      onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover({ id: row.offer.id, year: y.year })}
                      onBlur={() => setHover(null)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setHover(null);
                        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                        const next = step > 0 ? e.currentTarget.nextElementSibling : step < 0 ? e.currentTarget.previousElementSibling : null;
                        if (next instanceof HTMLElement) {
                          e.preventDefault();
                          next.focus();
                        }
                      }}
                      aria-label={`Year ${y.year}: ${usd(y.totalComp)}. ${PARTS.map((p) => `${p.label} ${usd(partOf(y, p.key))}`).join(', ')}`}
                    >
                      <span className="column-total">{usdShort(y.totalComp)}</span>
                      <span className="stack" style={{ height: `${(y.totalComp / max) * H}px` }}>
                        {[...PARTS].reverse().map((p) => {
                          const v = partOf(y, p.key);
                          return v > 0 ? (
                            <span key={p.key} className={`seg part-${p.key}`} style={{ flexGrow: v }} />
                          ) : null;
                        })}
                      </span>
                      <span className="column-label">Y{y.year}</span>
                      {active ? (
                        <span className="tip" role="tooltip">
                          <strong>
                            Year {y.year}: {usd(y.totalComp)}
                          </strong>
                          {PARTS.map((p) => (
                            <span key={p.key} className="tip-line">
                              <span className={`swatch part-${p.key}`} aria-hidden="true" />
                              {p.label}
                              <b>{usd(partOf(y, p.key))}</b>
                            </span>
                          ))}
                          <span className="tip-line tip-total">
                            After tax<b>{usd(y.afterTax)}</b>
                          </span>
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </figure>
          );
        })}
      </div>

      <PlainNotes title="What changes from year to year" items={noted} />

      <details className="table-view">
        <summary>Show as a table</summary>
        <p className="swipe-hint">Swipe the table sideways to see every offer.</p>
        <div className="table-scroll is-wide">
          <table>
            <thead>
              <tr>
                <th scope="col">Year</th>
                {rows.map((r) => (
                  <th scope="col" key={r.offer.id} colSpan={2}>
                    {r.letter}. {r.name}
                  </th>
                ))}
              </tr>
              <tr className="subhead">
                <th scope="col">
                  <span className="visually-hidden">Line</span>
                </th>
                {rows.map((r) => (
                  <SubHead key={r.offer.id} />
                ))}
              </tr>
            </thead>
            <tbody>
              {[0, 1, 2, 3].map((i) => (
                <tr key={i}>
                  <th scope="row">Year {i + 1}</th>
                  {rows.map((r) => {
                    const y = r.results[scenario].years[i];
                    return y ? <Cells key={r.offer.id} a={y.totalComp} b={y.afterTax} /> : null;
                  })}
                </tr>
              ))}
              <tr className="total-row">
                <th scope="row">4 years</th>
                {rows.map((r) => (
                  <Cells
                    key={r.offer.id}
                    a={r.results[scenario].years.reduce((sum, y) => sum + dollars(y.totalComp), 0)}
                    b={r.results[scenario].years.reduce((sum, y) => sum + dollars(y.afterTax), 0)}
                  />
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </Panel>
  );
}

function SubHead() {
  return (
    <>
      <th scope="col">Total comp</th>
      <th scope="col">After tax</th>
    </>
  );
}

function Cells({ a, b }: { a: number; b: number }) {
  return (
    <>
      <td>{usd(a)}</td>
      <td>{usd(b)}</td>
    </>
  );
}

/* ───────────────────────── Where the money goes ───────────────────────── */

function periodYear(row: Row, state: AppState): YearResult {
  const years = row.results[state.scenario].years;
  const index = state.period === 'avg' ? 0 : Number(state.period.slice(1)) - 1;
  return years[index] as YearResult;
}

export function TaxBreakdown({ state, analysis }: Props) {
  const label = state.period === 'avg' ? 'Year 1' : PERIOD_LABEL[state.period];
  return (
    <Panel id="tax-title" title="Every tax, and how it was worked out" lead={<>{label}. Open an offer to see each line. <SourceLine /></>} more>
      <div className="tax-list">
        {analysis.rows.map((row) => {
          const y = periodYear(row, state);
          const t = taxShown(y);
          const rate = ((t.federal + t.payroll + t.state) / Math.max(1, t.taxable)) * 100;
          const segs = [
            { key: 'keep', label: 'You keep', value: t.afterTax },
            { key: 'federal', label: 'Federal income tax', value: t.federal },
            { key: 'fica', label: 'Social Security and Medicare', value: t.payroll },
            { key: 'state', label: 'State and city', value: t.state },
          ];
          return (
            <details key={row.offer.id} className={`tax-item offer-${row.slot}`}>
              <summary>
                <span className="tax-head">
                  <span className="chip" aria-hidden="true">
                    {row.letter}
                  </span>
                  <span className="tax-name">
                    {row.name}
                    <small>{row.metroName}</small>
                  </span>
                  <span className="tax-keep">
                    <span className="figure">{usd(t.afterTax)}</span>
                    <small>kept of {usd(t.taxable)}</small>
                  </span>
                </span>
                <span className="split" role="img" aria-label={segs.map((s) => `${s.label} ${usd(s.value)}`).join(', ')}>
                  {segs.map((s) =>
                    s.value > 0 ? <span key={s.key} className={`split-seg split-${s.key}`} style={{ flexGrow: s.value }} title={`${s.label}: ${usd(s.value)}`} /> : null,
                  )}
                </span>
                <span className="split-key">
                  <span>
                    <i className="split-dot split-federal" />
                    Federal {usd(t.federal)}
                  </span>
                  <span>
                    <i className="split-dot split-fica" />
                    Payroll {usd(t.payroll)}
                  </span>
                  <span>
                    <i className="split-dot split-state" />
                    State and city {usd(t.state)}
                  </span>
                  <span className="split-rate">{rate.toFixed(1)}% of pay goes to tax</span>
                </span>
              </summary>
              <table className="tax-lines">
                <tbody>
                  <tr>
                    <th scope="row">
                      Taxable pay
                      <small>
                        Cash pay{y.equity - y.illiquidEquity > 0 ? ', sellable stock' : ''}
                        {y.esppGain > 0 ? ', ESPP gain' : ''}
                        {y.healthPremium > 0 ? `, less ${usd(y.healthPremium)} of health premiums` : ''}.
                      </small>
                    </th>
                    <td>{usd(t.taxable)}</td>
                  </tr>
                  {t.lines.map((line) => (
                    <tr key={line.id}>
                      <th scope="row">
                        {line.label}
                        <small>{line.note}</small>
                      </th>
                      <td>{line.amount > 0 ? `-${usd(line.amount)}` : usd(0)}</td>
                    </tr>
                  ))}
                  <tr className="total-row">
                    <th scope="row">After-tax pay</th>
                    <td>{usd(t.afterTax)}</td>
                  </tr>
                  {y.match > 0 ? (
                    <tr className="aside-row">
                      <th scope="row">
                        Employer 401(k) match
                        <small>Goes into your retirement account. Not spendable now, so not counted above.</small>
                      </th>
                      <td>+{usd(y.match)}</td>
                    </tr>
                  ) : null}
                  {y.hsa > 0 ? (
                    <tr className="aside-row">
                      <th scope="row">
                        Employer HSA money
                        <small>Goes into your health savings account, untaxed (IRS Publication 969). For health costs, so not counted above.</small>
                      </th>
                      <td>+{usd(y.hsa)}</td>
                    </tr>
                  ) : null}
                  {y.illiquidEquity > 0 ? (
                    <tr className="aside-row">
                      <th scope="row">
                        Paper equity
                        <small>Cannot be sold yet, so not taxed or counted above.</small>
                      </th>
                      <td>+{usd(y.illiquidEquity)}</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
              {row.results[state.scenario].warnings.length > 0 ? (
                <ul className="warnings">
                  {row.results[state.scenario].warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              ) : null}
            </details>
          );
        })}
      </div>
    </Panel>
  );
}

/* ───────────────────────── Equity scenarios ───────────────────────── */

export function EquityScenarios({ state, analysis, dispatch }: Props) {
  const rows = analysis.rows.filter((r) => r.offer.equity.kind !== 'none');
  const growth = state.settings.scenarioGrowthPct;
  const setGrowth = (key: ScenarioKey, value: number) =>
    dispatch({ type: 'patchSettings', patch: { scenarioGrowthPct: { ...growth, [key]: value } } });
  const max = Math.max(1, ...rows.map((r) => r.results.up.totals.equity), ...rows.map((r) => r.results.base.totals.equity));

  return (
    <>
      <Panel id="equity-title" title="Try a share price" bare>
        <PriceSlider state={state} analysis={analysis} />
      </Panel>
      <Panel id="cases-title" title="What the stock pays: down, flat, up" lead="What-ifs you set, not forecasts: the share price changes by the same percent every year." more>
        <div className="scenario-inputs">
          {SCENARIO_KEYS.map((key) => (
            <NumberField
              key={key}
              label={SCENARIO_LABEL[key]}
              suffix="% a year"
              value={growth[key]}
              min={-100}
              max={300}
              onChange={(v) => setGrowth(key, v)}
            />
          ))}
        </div>
        <div className="table-scroll">
          <table role="table" className="equity-table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">Equity vesting over 4 years</th>
                {SCENARIO_KEYS.map((k) => (
                  <th role="columnheader" scope="col" key={k}>
                    {SCENARIO_LABEL[k]}
                    <small>
                      {growth[k] > 0 ? '+' : ''}
                      {growth[k]}%
                    </small>
                  </th>
                ))}
                <th role="columnheader" scope="col" className="range-col">
                  Range
                </th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {rows.map((row) => {
                const lo = Math.min(...SCENARIO_KEYS.map((k) => row.results[k].totals.equity));
                const hi = Math.max(...SCENARIO_KEYS.map((k) => row.results[k].totals.equity));
                const mid = row.results.base.totals.equity;
                return (
                  <tr role="row" key={row.offer.id} className={`offer-${row.slot}`}>
                    <th role="rowheader" scope="row">
                      <OfferName row={row} />
                      <small>
                        {row.offer.equity.kind === 'options' ? 'Options' : 'RSUs'}
                        {row.offer.equity.liquid ? '' : ', cannot be sold yet'}
                      </small>
                    </th>
                    {SCENARIO_KEYS.map((k) => (
                      <td role="cell" key={k} data-label={`${SCENARIO_LABEL[k]}, ${growth[k] > 0 ? '+' : ''}${growth[k]}% a year`}>
                        {usd(row.results[k].totals.equity)}
                      </td>
                    ))}
                    <td role="cell" className="range-col" data-label="Range">
                      <span className="range" aria-hidden="true">
                        <span className="range-bar" style={{ left: `${(lo / max) * 100}%`, width: `${Math.max(1, ((hi - lo) / max) * 100)}%` }} />
                        <span className="range-mid" style={{ left: `${(mid / max) * 100}%` }} />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel id="story-title" title="Each grant in plain words" more>
        <PlainNotes items={rows.map((row) => ({ row, notes: equityStory(row.offer, row.results, growth) }))} />
      </Panel>
    </>
  );
}

/**
 * One share price you choose, tried on every offer at once: grants, cliffs, back-loading
 * and refreshers all follow it. A what-if, not a forecast.
 */
function PriceSlider({ state, analysis }: { state: AppState; analysis: Analysis }) {
  const [pct, setPct] = useState(state.settings.scenarioGrowthPct.down);
  const settings = { ...state.settings, scenarioGrowthPct: { ...state.settings.scenarioGrowthPct, base: pct } };
  const results = analysis.rows.map((row) => {
    const r = computeOffer(row.offer, settings, 'base');
    return { row, equity: r.totals.equity, power: metric(r, 'power', 'avg'), flat: row.results.base.totals.equity };
  });
  const leader = [...results].sort((a, b) => dollars(b.power) - dollars(a.power) || a.row.slot - b.row.slot)[0];
  const price4 = 100 * (1 + pct / 100) ** 4;
  return (
    <div className="price-slider">
      <label htmlFor="price-pct" className="price-label">
        Share price: <b>{pct > 0 ? '+' : ''}{pct}% a year</b>
        <span>A what-if, not a forecast. A $100 share becomes {usd(price4)} by year 4.</span>
      </label>
      <input
        id="price-pct"
        type="range"
        min={-50}
        max={50}
        step={5}
        value={pct}
        aria-valuetext={`${pct}% a year`}
        onChange={(e) => setPct(Number(e.currentTarget.value))}
      />
      <div className="price-scale" aria-hidden="true">
        <span>−50%</span>
        <span>0</span>
        <span>+50%</span>
      </div>
      <ul className="price-results">
        {[...results].sort((a, b) => dollars(b.power) - dollars(a.power) || a.row.slot - b.row.slot).map((x) => (
          <li key={x.row.offer.id} className={`offer-${x.row.slot}`}>
            <span className="price-name">
              <OfferName row={x.row} />
            </span>
            <span className="price-num">
              {usd(x.equity)} <small>stock, 4 years</small>
            </span>
            <span className="price-num">
              {usd(x.power)} <small>a year, after tax and cost of living</small>
            </span>
          </li>
        ))}
      </ul>
      {leader ? (
        <p className="price-lead" role="status">
          At {pct > 0 ? '+' : ''}{pct}% a year, <b>{leader.row.name}</b> leads after tax and cost of living.
        </p>
      ) : null}
    </div>
  );
}
