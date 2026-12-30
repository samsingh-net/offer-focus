import { exitWhatIf, perHourLeader, timeValue } from '../engine/extras';
import { usd } from '../engine/format';
import type { Analysis } from '../engine/summary';
import type { AppState } from '../state';
import { OfferName, Panel } from './kit';

interface Props {
  state: AppState;
  analysis: Analysis;
}

const cents = (v: number) => `$${v.toFixed(2)}`;

/** A dash that screen readers hear as "not entered". */
function Missing() {
  return (
    <>
      <span aria-hidden="true">-</span>
      <span className="visually-hidden">not entered</span>
    </>
  );
}

/* ───────────── Your time: pay per hour ───────────── */

export function YourTime({ analysis }: Props) {
  const rows = analysis.rows.map((row) => ({ row, time: timeValue(row.offer, row.results.base) }));
  const lead = perHourLeader(rows.map((r) => (r.time ? r.time.powerPerHour : null)));
  const leader = lead ? rows[lead.index] : undefined;

  return (
    <Panel id="time-title" title="Your time" lead="Year-1 pay for each hour you give the job, commuting included." bare>
      {!rows.some((r) => r.time) ? (
        <p className="empty">Enter a base salary to see this.</p>
      ) : (
        <>
          {leader ? (
            <p className="race-lead">
              {lead?.tie ? (
                <>Per hour after tax and cost of living, the offers are about the same: within 5% of each other.</>
              ) : (
                <>
                  <strong>{leader.row.name}</strong> pays the most for each hour of your time after tax and cost of living:{' '}
                  {cents(leader.time?.powerPerHour ?? 0)} an hour.
                </>
              )}
            </p>
          ) : null}
          <div className="table-scroll">
            {/* Stacked on a phone, so the table roles are stated: some browsers drop them otherwise. */}
            <table role="table" className="checks-table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col">Offer</th>
                  <th role="columnheader" scope="col">Hours a year</th>
                  <th role="columnheader" scope="col">After tax, an hour</th>
                  <th role="columnheader" scope="col">After cost of living, an hour</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {rows.map(({ row, time }) => (
                  <tr role="row" key={row.offer.id} className={`offer-${row.slot}`}>
                    <th role="rowheader" scope="row">
                      <OfferName row={row} />
                      <small>{row.offer.hoursPerWeek} hours a week</small>
                    </th>
                    <td role="cell" data-label="Hours a year">
                      {time ? (
                        <>
                          {Math.round(time.workHours + time.commuteHours).toLocaleString('en-US')}
                          <small>{time.commuteHours > 0 ? `${Math.round(time.commuteHours)} of them commuting` : 'no commute counted'}</small>
                        </>
                      ) : (
                        <Missing />
                      )}
                    </td>
                    <td role="cell" data-label="After tax, an hour">{time ? cents(time.afterTaxPerHour) : <Missing />}</td>
                    <td role="cell" data-label="After cost of living, an hour" className="is-key">
                      {time ? cents(time.powerPerHour) : <Missing />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="field-hint">
        An estimate from your own hours, time off and commute (in each offer, "Your time, rent and commute"). Hours a year are 52 weeks
        less your paid time off and holidays; commuting is counted on office days in those weeks. Year-1 pay includes any sign-on bonus. "After cost of living"
        restates it in US-average prices.
      </p>
    </Panel>
  );
}

/* ───────────── Startup exit what-if ───────────── */

export function StartupExit({ analysis }: Props) {
  const rows = analysis.rows
    .map((row) => ({ row, what: exitWhatIf(row.offer) }))
    .filter((x) => x.what !== null);
  if (rows.length === 0) return null;
  const outcomes = rows[0]?.what?.outcomes ?? [];

  return (
    <Panel
      id="exit-title"
      title="If the startup is sold: a what-if"
      lead="Stock you cannot sell pays nothing until the company is sold or goes public. These are three examples, not forecasts, and none of them is in any total."
      more
    >
      <div className="table-scroll">
        <table role="table" className="checks-table">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">Your vested stock at the exit</th>
              {outcomes.map((o) => (
                <th role="columnheader" scope="col" key={o.key}>
                  {o.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map(({ row, what }) => (
              <tr role="row" key={row.offer.id} className={`offer-${row.slot}`}>
                <th role="rowheader" scope="row">
                  <OfferName row={row} />
                  <small>
                    {Math.round((what?.vestedShare ?? 0) * 100)}% vested after {row.offer.exitYears} year{row.offer.exitYears === 1 ? '' : 's'}; you keep{' '}
                    {Math.round((what?.keepShare ?? 0) * 1000) / 10}% after {row.offer.exitRounds} round{row.offer.exitRounds === 1 ? '' : 's'}
                  </small>
                </th>
                {(what?.outcomes ?? []).map((o) => (
                  <td role="cell" key={o.key} data-label={o.label}>
                    {usd(o.value)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="field-hint">
        Before any tax. Options are counted at the exit price less the strike. Not modelled: investors who are paid back first (liquidation preferences), the
        tax when you sell, and option rules such as AMT. Ask the company and a tax professional about these. Change the rounds, dilution and years in the offer,
        under "Stock details".
      </p>
    </Panel>
  );
}
