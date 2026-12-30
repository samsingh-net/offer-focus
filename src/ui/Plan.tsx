import { useEffect, useMemo, useState } from 'react';
import type { Dispatch, ReactNode } from 'react';
import { usd, usdShort } from '../engine/format';
import { SCRIPTED_ASKS, asks, callScript, questions, race } from '../engine/plan';
import type { Ask, Question } from '../engine/plan';
import { cashShown } from '../engine/shown';
import type { Analysis } from '../engine/summary';
import { LENS_LABEL, rank } from '../engine/summary';
import type { Action, AppState } from '../state';
import { Chevron, OfferName, Panel, copyText, todayIso, useFlash, useNarrow } from './kit';

interface Props {
  state: AppState;
  analysis: Analysis;
  dispatch: Dispatch<Action>;
}

/** Marker shapes by offer position, so identity never rests on colour alone. */
function Marker({ index, x, y, r = 5 }: { index: number; x: number; y: number; r?: number }) {
  if (index === 1) return <rect x={x - r} y={y - r} width={r * 2} height={r * 2} rx={1.5} className="mark" />;
  if (index === 2) return <path d={`M${x} ${y - r - 1}L${x + r + 1} ${y + r}L${x - r - 1} ${y + r}Z`} className="mark" />;
  if (index === 3) return <path d={`M${x} ${y - r - 1}L${x + r + 1} ${y}L${x} ${y + r + 1}L${x - r - 1} ${y}Z`} className="mark" />;
  return <circle cx={x} cy={y} r={r} className="mark" />;
}

/* ───────────── Four years: who leads each year, and cash kept after tax and rent ───────────── */

export function FourYears({ state, analysis }: Props) {
  const { rows } = analysis;
  const { lens, scenario } = state;
  const [active, setActive] = useState<number | null>(null);
  const narrow = useNarrow();
  const r = useMemo(() => race(rows, lens, scenario), [rows, lens, scenario]);
  const byId = new Map(rows.map((row) => [row.offer.id, row]));
  const flows = rows.map((row) => cashShown(row.results[scenario], row.offer));
  const anyRent = rows.some((row) => row.offer.rentMonthly > 0);
  const missingRent = rows.filter((row) => !(row.offer.rentMonthly > 0));

  if (rows.length === 0) return null;
  // One offer: there is no race to report, only the cash it leaves you.
  const solo = rows.length === 1 ? { name: rows[0]!.name, flow: flows[0]! } : null;

  // Chart geometry (viewBox units; the SVG scales to its box).
  // On a phone the chart is drawn at phone size, so its text stays readable.
  const W = narrow ? 340 : 720;
  const H = narrow ? 230 : 250;
  const pad = narrow ? { l: 46, r: 70, t: 12, b: 28 } : { l: 56, r: 92, t: 14, b: 30 };
  const values = flows.flatMap((f) => f.map((y) => y.cumulative));
  const lo = Math.min(0, ...values);
  const hi = Math.max(1, ...values);
  const x = (year: number) => pad.l + (year / 4) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const ticks = niceTicks(lo, hi, 4);

  // End labels, nudged apart so they never overlap.
  const ends = flows
    .map((f, i) => ({
      i,
      v: f[3]?.cumulative ?? 0,
      py: y(f[3]?.cumulative ?? 0),
    }))
    .sort((a, b) => a.py - b.py);
  for (let k = 1; k < ends.length; k++) {
    const prev = ends[k - 1]!;
    const cur = ends[k]!;
    if (cur.py - prev.py < 20) cur.py = prev.py + 20;
  }

  const crossover = r.crossover;
  const passer = crossover ? byId.get(crossover.passerId) : undefined;
  const passed = crossover ? byId.get(crossover.passedId) : undefined;
  const firstLeader = byId.get(r.years[0]?.cumulativeLeaderId ?? '');
  const sameEveryYear = r.years.every((yl) => yl.leaderId === r.years[0]?.leaderId && Math.round(yl.margin) > 0);
  const margins = r.years.map((yl) => yl.margin);
  const minMargin = Math.min(...margins);
  const maxMargin = Math.max(...margins);
  const keptTop = flows.map((f, i) => ({ i, v: f[3]?.cumulative ?? 0 })).sort((a, b) => b.v - a.v)[0];
  // Only compare cash kept when every offer is measured the same way (all with rent, or none).
  const keptLeader = keptTop && (missingRent.length === 0 || !anyRent) ? { name: rows[keptTop.i]!.name, v: keptTop.v } : null;

  return (
    <Panel id="four-title" title="Four years, year by year" bare>
      <p className="race-lead">
        {solo ? (
          <>
            After tax{anyRent ? ' and rent' : ''}, <b>{solo.name}</b> leaves you {usd(solo.flow[0]?.kept ?? 0)} in year 1 and{' '}
            {usd(solo.flow[1]?.kept ?? 0)} in year 2. That adds up to {usd(solo.flow[3]?.cumulative ?? 0)} over four years.
          </>
        ) : crossover && passer && passed ? (
          <>
            <b>{passed.name}</b> is ahead at first, but <b>{passer.name}</b> passes it in <b>year {crossover.year}</b> on the running total.
          </>
        ) : firstLeader ? (
          <>
            <b>{firstLeader.name}</b> stays ahead on the running total all four years
            {sameEveryYear ? (
              <>
                , and leads in every single year by {usd(minMargin)} to {usd(maxMargin)}.
              </>
            ) : (
              '.'
            )}
          </>
        ) : null}
      </p>

      {sameEveryYear || solo ? null : (
        <ol className="race">
          {r.years.map((yl) => {
            const lead = byId.get(yl.leaderId);
            const level = Math.round(yl.margin) === 0;
            return (
              <li key={yl.year} className={lead ? `offer-${lead.slot}` : undefined}>
                <span className="race-year">Year {yl.year}</span>
                {level ? (
                  <span className="race-name">Level</span>
                ) : (
                  <>
                    <span className="race-name">
                      {lead ? <OfferName row={lead} /> : null}
                    </span>
                    <span className="race-margin">by {usd(yl.margin)}</span>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <figure className="cash-chart">
        <figcaption>
          <b>Cash kept after tax{anyRent ? ' and rent' : ''}, running total</b>
          {keptLeader && !solo ? (
            <span className="cash-note">
              The dollars in your account, before city prices. {keptLeader.name} keeps the most: {usd(keptLeader.v)} over four years.
            </span>
          ) : null}
          {anyRent && missingRent.length ? (
            <span className="cash-note">
              No rent entered for {missingRent.map((m) => m.name).join(', ')}, so none is taken off.
            </span>
          ) : !anyRent ? (
            <span className="cash-note">Add your rent to an offer to take it off here.</span>
          ) : (
            <span className="cash-note">
              Rent held at the amount you typed. Stock in a private company is left out until it can be sold.
            </span>
          )}
        </figcaption>
        <ul className="legend" aria-hidden="true">
          {rows.map((row) => (
            <li key={row.offer.id} className={`offer-${row.slot}`}>
              <svg viewBox="-7 -7 14 14" width="14" height="14" className="legend-mark">
                <Marker index={row.slot} x={0} y={0} r={4.5} />
              </svg>
              {row.letter}. {row.name}
            </li>
          ))}
        </ul>
        <div
          className="cash-plot"
          role="group"
          tabIndex={0}
          aria-label="Chart of cash kept over four years. Use the left and right arrow keys to read each year."
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') setActive((a) => Math.min(4, (a ?? 0) + 1));
            else if (e.key === 'ArrowLeft') setActive((a) => Math.max(1, (a ?? 2) - 1));
            else if (e.key === 'Escape') setActive(null);
            else return;
            e.preventDefault();
          }}
          onBlur={() => setActive(null)}
        >
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            {ticks.map((t) => (
              <g key={t} className={t === 0 ? 'axis-zero' : 'grid'}>
                <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} />
                <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end">
                  {usdShort(t)}
                </text>
              </g>
            ))}
            {[0, 1, 2, 3, 4].map((yr) => (
              <text key={yr} className="x-label" x={x(yr)} y={H - 8} textAnchor="middle">
                {yr === 0 ? 'Start' : `Y${yr}`}
              </text>
            ))}
            {active ? <line className="crosshair" x1={x(active)} x2={x(active)} y1={pad.t} y2={H - pad.b} /> : null}
            {flows.map((f, i) => {
              const pts = [{ yr: 0, v: 0 }, ...f.map((d) => ({ yr: d.year, v: d.cumulative }))];
              return (
                <g key={rows[i]!.offer.id} className={`series offer-${rows[i]!.slot}`}>
                  <polyline points={pts.map((p) => `${x(p.yr)},${y(p.v)}`).join(' ')} />
                  {pts.slice(1).map((p) => (
                    <Marker key={p.yr} index={rows[i]!.slot} x={x(p.yr)} y={y(p.v)} r={active === p.yr ? 6 : 4.5} />
                  ))}
                </g>
              );
            })}
            {ends.map((e) => (
              <text key={e.i} className="end-label" x={W - pad.r + 10} y={e.py} dy="0.32em">
                {rows[e.i]!.letter} {usdShort(e.v)}
              </text>
            ))}
            {[1, 2, 3, 4].map((yr) => (
              <rect
                key={yr}
                className="hit"
                x={x(yr) - (W - pad.l - pad.r) / 8}
                width={(W - pad.l - pad.r) / 4}
                y={pad.t}
                height={H - pad.t - pad.b}
                onMouseEnter={() => setActive(yr)}
                onMouseLeave={() => setActive(null)}
              />
            ))}
          </svg>
          {active ? (
            <div className="tip cash-tip" role="tooltip" style={{ left: `${(x(active) / W) * 100}%` }}>
              <strong>By the end of year {active}</strong>
              {flows
                .map((f, i) => ({ i, d: f[active - 1] }))
                .sort((a, b) => (b.d?.cumulative ?? 0) - (a.d?.cumulative ?? 0))
                .map(({ i, d }) => (
                  <span key={i} className={`tip-line offer-${rows[i]!.slot}`}>
                    <span className="chip" aria-hidden="true">
                      {rows[i]!.letter}
                    </span>
                    {rows[i]!.name}
                    <b>{usd(d?.cumulative ?? 0)}</b>
                  </span>
                ))}
            </div>
          ) : null}
        </div>
        <p className="visually-hidden" role="status">
          {active
            ? `End of year ${active}: ${flows.map((f, i) => `${rows[i]!.name} ${usd(f[active - 1]?.cumulative ?? 0)}`).join('; ')}`
            : ''}
        </p>
      </figure>

      <details className="table-view">
        <summary>Show as a table</summary>
        <p className="swipe-hint">Swipe the table sideways to see every offer.</p>
        <div className="table-scroll is-wide">
          <table>
            <thead>
              <tr>
                <th scope="col">Year</th>
                {rows.map((row) => (
                  <th scope="col" key={row.offer.id}>
                    {row.letter}. {row.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[0, 1, 2, 3].map((k) => (
                <tr key={k}>
                  <th scope="row">Year {k + 1}</th>
                  {flows.map((f, i) => (
                    <td key={rows[i]!.offer.id}>
                      {usd(f[k]?.afterTax ?? 0)} after tax
                      {f[k]?.rent ? ` − ${usd(f[k]!.rent)} rent` : ''} = <b>{usd(f[k]?.kept ?? 0)}</b>
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="total-row">
                <th scope="row">4 years</th>
                {flows.map((f, i) => (
                  <td key={rows[i]!.offer.id}>{usd(f[3]?.cumulative ?? 0)}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </Panel>
  );
}

function niceTicks(lo: number, hi: number, count: number): number[] {
  const span = hi - lo || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-6; t += step) out.push(Math.round(t));
  if (!out.includes(0) && lo <= 0) out.push(0);
  return out;
}

/* ───────────── Negotiation helper: what to ask for, a call script, questions ───────────── */

/** An ask with its reason and the words for it, unless the call script below already says them. */
export function AskList({ list, scripted = 0 }: { list: Ask[]; scripted?: number }) {
  return (
    <ol className="asks">
      {list.map((a, i) => (
        <li key={a.id}>
          <b>{a.ask}</b>
          <span>{a.why}</span>
          {i >= scripted ? <q>{a.say}</q> : null}
        </li>
      ))}
    </ol>
  );
}

function QuestionList({ list }: { list: Question[] }) {
  return (
    <ul className="asks is-questions">
      {list.map((q) => (
        <li key={q.ask}>
          {q.ask}
          {q.why ? <span>{q.why}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** Questions shown before the rest are folded away. */
export const FIRST_QUESTIONS = 4;

export function MoreQuestions({ count, children }: { count: number; children: ReactNode }) {
  return (
    <details className="panel is-more">
      <summary>
        <span className="more-title">
          {count} more question{count === 1 ? '' : 's'}
        </span>
        <Chevron />
      </summary>
      {children}
    </details>
  );
}

export function Negotiate({ state, analysis, dispatch }: Props) {
  const rows = analysis.rows;
  // Start on the offer whose letter led here, or on the runner-up after tax and cost of living: the offer you would most likely ask to improve.
  const [targetId, setTargetId] = useState(
    () => rows.find((r) => r.offer.id === state.askAbout)?.offer.id ?? rank(rows, 'power', 'avg', 'base')[1]?.row.offer.id ?? rows[0]?.offer.id ?? '',
  );
  // Only the visit from the letter opens on that offer.
  useEffect(() => () => dispatch({ type: 'askAbout' }), [dispatch]);
  const [flash, setFlash] = useFlash();
  const target = rows.find((r) => r.offer.id === targetId) ?? rows[0];
  if (!target) return null;
  const others = rows.filter((r) => r.offer.id !== target.offer.id);
  // On paper ignores tax and prices, so asks are measured after tax and cost of living (as in Where it stands).
  const lens = state.lens === 'paper' ? 'power' : state.lens;
  const list = asks(target, others, state.settings, lens, todayIso());
  const script = callScript(target, list);
  const qs = questions(target.offer);

  return (
    <Panel id="ask-title" title="Asks and questions" lead="From your numbers and a few public rules. Ask for one or two things, and check every figure first." bare>
      <div className="email-controls">
        <label>
          Negotiating with
          <select value={target.offer.id} onChange={(e) => setTargetId(e.currentTarget.value)}>
            {rows.map((r) => (
              <option key={r.offer.id} value={r.offer.id}>
                {r.letter}. {r.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={`ask-grid offer-${target.slot}`}>
        <div>
          <h3>Asks, strongest first</h3>
          {list.length === 0 ? (
            <p className="empty">
              Nothing stands out: {target.name} already matches or beats the others {LENS_LABEL[lens].toLowerCase()}. You can still ask the
              questions.
            </p>
          ) : (
            <AskList list={list} scripted={SCRIPTED_ASKS} />
          )}
        </div>
        <div>
          <h3>Questions for the recruiter</h3>
          <QuestionList list={qs.slice(0, FIRST_QUESTIONS)} />
          {qs.length > FIRST_QUESTIONS ? (
            <MoreQuestions count={qs.length - FIRST_QUESTIONS}>
              <QuestionList list={qs.slice(FIRST_QUESTIONS)} />
            </MoreQuestions>
          ) : null}
        </div>
      </div>
      <h3>A call script</h3>
      <pre className="script">{script}</pre>
      {script.includes('[') ? <p className="field-hint">Fill in anything in [square brackets] before you use it.</p> : null}
      <div className="memo-actions">
        <button
          type="button"
          className="button"
          onClick={async () => {
            setFlash((await copyText(script)) ? 'Script copied' : 'Copy failed. Select the text instead.');
          }}
        >
          Copy script
        </button>
        <span className="flash" role="status">
          {flash}
        </span>
      </div>
    </Panel>
  );
}
