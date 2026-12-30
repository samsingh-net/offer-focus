import { Fragment, useState } from 'react';
import type { CSSProperties } from 'react';
import { pairToExplain } from '../engine/answer';
import { usd, usdSigned } from '../engine/format';
import { WORTH_LABEL, bridge, priceNote } from '../engine/shown';
import type { Analysis } from '../engine/summary';
import { rank } from '../engine/summary';
import type { AppState } from '../state';
import { SourceLine } from './About';
import { Chevron, PER, Panel, useNarrow } from './kit';

/**
 * From the pay on paper to what it is worth, one line at a time, side by side. Every column adds
 * up to the total on the Answer screen (engine/shown.ts, tested).
 */
export function Ledger({ state, analysis }: { state: AppState; analysis: Analysis }) {
  const { period, scenario } = state;
  const lens = state.lens === 'paper' ? 'power' : state.lens;
  const narrow = useNarrow();
  const ranked = rank(analysis.rows, lens, period, scenario);
  const [picked, setPicked] = useState<string[]>(() => {
    const pair = pairToExplain(analysis.rows, state.lens, period, scenario);
    return pair ? [pair.leader, pair.other].flatMap((r) => (r ? [r.offer.id] : [])) : [];
  });
  const [open, setOpen] = useState<string[]>([]);

  // A phone fits two columns; the strip above them says which two.
  const choose = narrow && ranked.length > 2;
  const shown = choose ? ranked.filter((r) => picked.includes(r.row.offer.id)) : ranked;
  const columns = shown.map((r) => ({ ...r, b: bridge(r.row, lens, period, scenario) }));
  const first = columns[0];
  if (!first) return null;
  const tied = ranked.length > 1 && ranked[1]!.behind === 0;
  const cell = (r: (typeof columns)[number]) => `offer-${r.row.slot}${r.behind === 0 ? ' is-lead' : ''}`;
  const toggle = (key: string) => setOpen((now) => (now.includes(key) ? now.filter((k) => k !== key) : [...now, key]));

  return (
    <Panel id="ledger-title" title="Line by line" bare>
      {choose ? (
        <div className="picker" role="group" aria-label="Two offers to show">
          {ranked.map((r) => {
            const on = picked.includes(r.row.offer.id);
            return (
              <button
                key={r.row.offer.id}
                type="button"
                aria-pressed={on}
                className={on ? 'is-on' : undefined}
                onClick={() => setPicked((now) => (on ? now : [...now.slice(-1), r.row.offer.id]))}
              >
                {r.row.name}
              </button>
            );
          })}
        </div>
      ) : null}
      {/* Laid out as a grid, so the table roles are stated: some browsers drop them otherwise. */}
      <table className={`ledger${first.behind === 0 && columns.length > 1 ? ' has-lead' : ''}`} role="table" style={{ '--cols': columns.length } as CSSProperties}>
        <thead role="rowgroup">
          <tr role="row" className="ledger-heads">
            <th role="columnheader" scope="col">
              <span className="visually-hidden">Line</span>
            </th>
            {columns.map((r) => (
              <th key={r.row.offer.id} role="columnheader" scope="col" className={cell(r)}>
                {r.row.name}
                <small>{r.row.metroName}</small>
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          <tr role="row">
            <th role="rowheader" scope="row">
              On paper, {PER[period]}
            </th>
            {columns.map((r) => (
              <td key={r.row.offer.id} role="cell" className={cell(r)}>
                {usd(r.b.paper)}
              </td>
            ))}
          </tr>
          {first.b.steps.map((step, i) => {
            const labels = [...new Set(columns.flatMap((r) => r.b.steps[i]!.parts.map((p) => p.label)))];
            // Nothing to take off for anyone: no line.
            if (columns.every((r) => r.b.steps[i]!.amount === 0)) return null;
            const canOpen = labels.length > 0 || step.key === 'prices';
            const isOpen = open.includes(step.key);
            return (
              <Fragment key={step.key}>
                <tr role="row">
                  <th role="rowheader" scope="row">
                    {canOpen ? (
                      <button type="button" className="ledger-open" aria-expanded={isOpen} onClick={() => toggle(step.key)}>
                        {step.label}
                        <Chevron />
                      </button>
                    ) : (
                      step.label
                    )}
                  </th>
                  {columns.map((r) => (
                    <td key={r.row.offer.id} role="cell" className={`${cell(r)}${r.b.steps[i]!.amount < 0 ? ' is-minus' : ''}`}>
                      {usdSigned(r.b.steps[i]!.amount)}
                    </td>
                  ))}
                </tr>
                {isOpen
                  ? labels.map((label) => (
                      <tr role="row" key={label} className="ledger-part">
                        <th role="rowheader" scope="row">
                          {label}
                        </th>
                        {columns.map((r) => (
                          <td key={r.row.offer.id} role="cell" className={cell(r)}>
                            {usdSigned(r.b.steps[i]!.parts.find((p) => p.label === label)?.amount ?? 0)}
                          </td>
                        ))}
                      </tr>
                    ))
                  : null}
                {isOpen && step.key === 'prices' ? (
                  <tr role="row" className="ledger-part is-words">
                    <th role="rowheader" scope="row">
                      Why
                    </th>
                    {columns.map((r) => (
                      <td key={r.row.offer.id} role="cell" className={cell(r)}>
                        {priceNote(r.row.offer)}
                      </td>
                    ))}
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
          <tr role="row" className="ledger-total">
            <th role="rowheader" scope="row">
              {WORTH_LABEL[lens]}
            </th>
            {columns.map((r) => (
              <td key={r.row.offer.id} role="cell" className={cell(r)}>
                {usd(r.b.worth)}
                {ranked.length > 1 ? <small>{r.behind === 0 ? (tied ? 'Level' : 'The most') : `${usd(-r.behind)} less`}</small> : null}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="ledger-source">
        <SourceLine prices />
      </p>
    </Panel>
  );
}
