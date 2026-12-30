import { useState } from 'react';
import { COMMUTE_WEEKS_PER_YEAR, RENT_RULE_OF_THUMB, commute, earlyExit, marketGap, matchVestingWarning, rentCheck, repaymentOwed } from '../engine/extras';
import { getMetro } from '../data/metros';
import { dollars, pct, usd } from '../engine/format';
import type { Analysis } from '../engine/summary';
import type { AppState } from '../state';
import { Segmented } from './fields';
import { OfferName, Panel } from './kit';

interface Props {
  state: AppState;
  analysis: Analysis;
}

/* ───────────── If you leave early (repayment + match vesting) ───────────── */

const MONTHS = [
  { value: '6', label: '6 mo' },
  { value: '12', label: '1 yr' },
  { value: '18', label: '18 mo' },
  { value: '24', label: '2 yr' },
  { value: '36', label: '3 yr' },
] as const;
type MonthKey = (typeof MONTHS)[number]['value'];

export function LeavingEarly({ analysis }: Props) {
  // Opens on a year; if nothing is owed by then on any offer, on the first time something is.
  const [months, setMonths] = useState<MonthKey>(() => {
    const owed = (k: MonthKey) => analysis.rows.some((row) => {
      const x = earlyExit(row.offer, row.results.base, Number(k));
      return x.repayment + x.matchForfeited > 0;
    });
    return (['12', '6'] as const).find(owed) ?? '12';
  });
  const m = Number(months);
  const clause = analysis.rows.some((r) => repaymentOwed(r.offer, 0) > 0);
  const california = analysis.rows.some((r) => getMetro(r.offer.metroId).state === 'ca' && repaymentOwed(r.offer, 0) > 0);
  const rows = analysis.rows.map((row) => ({ row, exit: earlyExit(row.offer, row.results.base, m) }));
  const warnings = analysis.rows.map((r) => ({ r, w: matchVestingWarning(r.offer) })).filter((x) => x.w);

  return (
    <Panel id="leave-title" title="If you leave early" lead="Sign-on or relocation you pay back, plus 401(k) match that is not yours yet." bare>
      <div className="control-row">
        <span className="control-label" aria-hidden="true">
          You leave after
        </span>
        <Segmented label="You leave after" value={months} options={MONTHS} onChange={setMonths} />
      </div>
      <div className="table-scroll">
        <table role="table" className="checks-table">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">Leaving after {MONTHS.find((x) => x.value === months)?.label}</th>
              <th role="columnheader" scope="col">Pay back</th>
              <th role="columnheader" scope="col">Match lost</th>
              <th role="columnheader" scope="col">Cost of leaving</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map(({ row, exit }) => (
              <tr role="row" key={row.offer.id} className={`offer-${row.slot}`}>
                <th role="rowheader" scope="row">
                  <OfferName row={row} />
                  <small>
                    {repaymentOwed(row.offer, 0) > 0
                      ? `${row.offer.repayMode === 'full' ? 'Full' : 'Prorated'} repayment within ${row.offer.repayMonths} months`
                      : 'No repayment clause entered'}
                    {' · '}
                    {row.offer.matchVesting === 'immediate'
                      ? 'match vests at once'
                      : `match: ${row.offer.matchVestYears}-year ${row.offer.matchVesting}`}
                  </small>
                </th>
                <td role="cell" data-label="Pay back">{usd(exit.repayment)}</td>
                <td role="cell" data-label="Match lost">{usd(exit.matchForfeited)}</td>
                <td role="cell" data-label="Cost of leaving">
                  <strong>{usd(dollars(exit.repayment) + dollars(exit.matchForfeited))}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {warnings.length ? (
        <ul className="warnings">
          {warnings.map(({ r, w }) => (
            <li key={r.offer.id}>
              {r.name}: {w}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="field-hint">
        Before tax. Tax withheld on a repaid bonus, and unvested stock you would give up, are not counted.
        {clause ? ' Prorated means you owe less each month you stay. Check your letter: if it asks for the full amount, change that in the offer.' : ''}
        {california
          ? " Law firms report (Cooley and Morgan Lewis, Oct 2026) that California's limits on sign-on repayment (AB 692) cover agreements made on or after January 1, 2027, not earlier ones. Under them, repayment is prorated, without interest, over at most two years."
          : ''}
      </p>
    </Panel>
  );
}

/* ───────────── Rent and commute ───────────── */

export function CityCosts({ analysis }: Props) {
  const rows = analysis.rows.map((row) => ({
    row,
    rent: rentCheck(row.offer, row.results.base),
    trip: commute(row.offer),
  }));
  const any = rows.some((r) => r.rent || r.trip);

  return (
    <Panel id="city-title" title="Rent and commute" lead="Your own figures for each city, against year-1 pay." more>
      {!any ? (
        <p className="empty">Add your rent or commute to an offer to see this.</p>
      ) : (
        <div className="table-scroll">
          <table role="table" className="checks-table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">Year 1</th>
                <th role="columnheader" scope="col">Rent a month</th>
                <th role="columnheader" scope="col">Of base pay</th>
                <th role="columnheader" scope="col">Of take-home</th>
                <th role="columnheader" scope="col">Commute a year</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {rows.map(({ row, rent, trip }) => (
                <tr role="row" key={row.offer.id} className={`offer-${row.slot}`}>
                  <th role="rowheader" scope="row">
                    <OfferName row={row} />
                    <small>{row.metroName}</small>
                  </th>
                  <td role="cell" data-label="Rent a month">{rent ? usd(row.offer.rentMonthly) : '-'}</td>
                  <td role="cell" data-label="Of base pay">
                    {rent ? (
                      <span className={rent.overRuleOfThumb ? 'flag' : undefined}>
                        {pct(rent.shareOfGross * 100)}
                        {rent.overRuleOfThumb ? <span className="flag-text"> above the 30% rule of thumb</span> : null}
                      </span>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td role="cell" data-label="Of take-home">{rent && Number.isFinite(rent.shareOfTakeHome) ? pct(rent.shareOfTakeHome * 100) : '-'}</td>
                  <td role="cell" data-label="Commute a year">
                    {trip ? (
                      <>
                        {Math.round(trip.hoursPerYear)} hours
                        <small>{usd(trip.costPerYear)}</small>
                      </>
                    ) : (
                      '-'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="field-hint">
        "Rent under {Math.round(RENT_RULE_OF_THUMB * 100)}% of gross pay" is a common rule of thumb, not an official limit.
        Commuting hours assume {COMMUTE_WEEKS_PER_YEAR} working weeks a year (an estimate). Take-home is year-1 after-tax pay,
        including any sign-on. Your yearly spending in Left over already includes rent and transport, so neither is taken
        off again here.
      </p>
    </Panel>
  );
}

/* ───────────── Market check (negotiation) ───────────── */

export function MarketCheck({ state, analysis }: Props) {
  const rows = analysis.rows
    .map((row) => ({ row, gap: marketGap(row.offer, state.settings) }))
    .filter((x) => x.gap);

  return (
    <Panel
      id="market-title"
      title="Offered base against your market figure"
      lead="Offer Focus has no salary data. Bring a figure from a public source, such as the BLS wage statistics or the Department of Labor's H-1B disclosures, and add it to an offer."
      bare
    >
      {rows.length === 0 ? (
        <p className="empty">
          No market figure yet. Open an offer and fill in "Market check". <a href="#offers">My offers</a>
        </p>
      ) : (
        <div className="table-scroll">
          <table role="table" className="checks-table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">Base salary</th>
                <th role="columnheader" scope="col">Offered</th>
                <th role="columnheader" scope="col">Market</th>
                <th role="columnheader" scope="col">Gap</th>
                <th role="columnheader" scope="col">Worth after tax</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {rows.map(({ row, gap }) =>
                gap ? (
                  <tr role="row" key={row.offer.id} className={`offer-${row.slot}`}>
                    <th role="rowheader" scope="row">
                      <OfferName row={row} />
                      <small>{gap.source || 'No source named'}</small>
                    </th>
                    <td role="cell" data-label="Offered">{usd(row.offer.base)}</td>
                    <td role="cell" data-label="Market">{usd(gap.market)}</td>
                    <td role="cell" data-label="Gap">
                      {gap.gap > 0 ? usd(gap.gap) : 'At or above'}
                      {gap.gap > 0 ? <small>{pct(gap.gapPct * 100, 1)} below</small> : null}
                    </td>
                    <td role="cell" data-label="Worth after tax">{gap.gap > 0 ? `${usd(gap.afterTaxValue)} a year` : '-'}</td>
                  </tr>
                ) : null,
              )}
            </tbody>
          </table>
        </div>
      )}
      <p className="field-hint">
        Worth after tax is the extra year-1 take-home pay if the base rose to the market figure, with bonus and match following
        base. An offer below the market figure gets a ready email.
      </p>
    </Panel>
  );
}
