import { useState } from 'react';
import type { Dispatch, ReactNode } from 'react';
import { METROS_BY_NAME, getMetro } from '../data/metros';
import { IRS_LIMITS_2027 } from '../data/taxRules';
import { signOnWithholdingNote } from '../engine/comp';
import { matchVestingWarning } from '../engine/extras';
import { SECTIONS, filledCount, sectionsForLetter } from '../engine/sections';
import type { SectionKey } from '../engine/sections';
import { usd as usdPlain } from '../engine/format';
import type { Equity, MatchVesting, Offer, RepayMode, VestFrequency, WorkMode } from '../engine/types';
import { evenYearPercents, isValidYearPercents, vestedFractionByYear } from '../engine/vesting';
import { hasPay } from '../engine/summary';
import { isMadeUp, newId } from '../state';
import type { Action, AppState } from '../state';
import { hrefOf } from '../route';
import { DateField, NumberField, SelectField, TextField } from './fields';
import { LetterImport } from './LetterImport';
import { Frame } from './kit';
import { offerTitle } from './Offers';

const METRO_OPTIONS = METROS_BY_NAME.map((m) => ({ value: m.id, label: m.name }));

const EQUITY_OPTIONS = [
  { value: 'none', label: 'No equity' },
  { value: 'rsu', label: 'Stock (RSUs)' },
  { value: 'options', label: 'Stock options' },
] as const;

const FREQUENCY_OPTIONS: readonly { value: VestFrequency; label: string }[] = [
  { value: 'monthly', label: 'Every month' },
  { value: 'quarterly', label: 'Every 3 months' },
  { value: 'semiannual', label: 'Every 6 months' },
  { value: 'annual', label: 'Once a year' },
];

const REPAY_OPTIONS: readonly { value: RepayMode; label: string }[] = [
  { value: 'prorated', label: 'The unserved share (prorated)' },
  { value: 'full', label: 'All of it' },
];

const MATCH_VESTING_OPTIONS: readonly { value: MatchVesting; label: string }[] = [
  { value: 'immediate', label: 'At once' },
  { value: 'cliff', label: 'All at once after a wait (cliff)' },
  { value: 'graded', label: 'In steps each year (graded)' },
];

const WORK_OPTIONS: readonly { value: WorkMode; label: string }[] = [
  { value: 'onsite', label: 'In the office' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'remote', label: 'Remote' },
];

type Shape = 'even' | 'back' | 'front' | 'custom';
const SHAPES: Record<Exclude<Shape, 'even' | 'custom'>, number[]> = {
  back: [5, 15, 40, 40],
  front: [40, 30, 20, 10],
};
const SHAPE_OPTIONS: readonly { value: Shape; label: string }[] = [
  { value: 'even', label: 'Even each year' },
  { value: 'back', label: 'Back-loaded 5 / 15 / 40 / 40' },
  { value: 'front', label: 'Front-loaded 40 / 30 / 20 / 10' },
  { value: 'custom', label: 'Custom percentages' },
];

function shapeOf(equity: Equity): Shape {
  const p = equity.yearPercents;
  if (!p) return 'even';
  for (const [key, preset] of Object.entries(SHAPES) as [Exclude<Shape, 'even' | 'custom'>, number[]][]) {
    if (p.length === preset.length && p.every((v, i) => v === preset[i])) return key;
  }
  return 'custom';
}

interface Props {
  offer: Offer;
  state: AppState;
  dispatch: Dispatch<Action>;
  onAdd: () => void;
}

/** One offer's form: the essentials first, everything else in closed sections. */
export function OfferEditor({ offer, state, dispatch, onAdd }: Props) {
  // The letter reader opens the sections it filled.
  const [open, setOpen] = useState<SectionKey[]>([]);
  const onToggle = (key: SectionKey, isOpen: boolean) =>
    setOpen((now) => (now.includes(key) === isOpen ? now : isOpen ? [...now, key] : now.filter((k) => k !== key)));
  const slot = state.compare.indexOf(offer.id);
  const sample = isMadeUp(offer);
  const others = state.offers.filter((o) => o.id !== offer.id && hasPay(o)).length;
  const patch = (p: Partial<Offer>) => dispatch({ type: 'patchOffer', id: offer.id, patch: p });
  const patchEquity = (p: Partial<Equity>) => dispatch({ type: 'patchEquity', id: offer.id, patch: p });
  const e = offer.equity;
  const metro = getMetro(offer.metroId);
  // Keep "Custom" selected while typing, even if the numbers match a preset for a moment,
  // and keep the raw text so decimals such as 12.5 can be typed.
  const [customMode, setCustomMode] = useState(false);
  const [rawPercents, setRawPercents] = useState<string[] | null>(null);
  const shape: Shape = customMode && e.yearPercents ? 'custom' : shapeOf(e);
  const fractions = vestedFractionByYear(e, 4);
  const percentsInvalid = e.yearPercents !== null && !isValidYearPercents(e);
  const withholding = signOnWithholdingNote(offer);

  const setShape = (next: Shape) => {
    setCustomMode(next === 'custom');
    setRawPercents(null);
    if (next === 'even') patchEquity({ yearPercents: null });
    else if (next === 'custom') {
      patchEquity({ yearPercents: evenYearPercents(e.vestYears) });
    } else patchEquity({ yearPercents: [...SHAPES[next]], vestYears: 4 });
  };

  const setVestYears = (years: number) => {
    const vestYears = Math.min(6, Math.max(1, Math.round(years)));
    patchEquity({
      vestYears,
      yearPercents: e.yearPercents && e.yearPercents.length !== vestYears ? null : e.yearPercents,
    });
  };

  const section = (key: SectionKey, children: ReactNode) => {
    const s = SECTIONS.find((x) => x.key === key);
    if (!s) return null;
    const { filled, total } = filledCount(offer, key);
    return (
      <details className="form-section" open={open.includes(key)} onToggle={(ev) => onToggle(key, ev.currentTarget.open)}>
        <summary>
          <span className="form-section-title">{s.title}</span>
          <span className={`form-section-count${filled > 0 ? ' is-filled' : ''}`}>
            {filled} of {total} filled
          </span>
        </summary>
        <div className="form-section-body">{children}</div>
      </details>
    );
  };

  return (
    <Frame back="#offers" backLabel="My offers" title={offerTitle(offer, slot)} answer={sample ? 'A made-up offer. Change anything to see what happens.' : undefined}>
      {sample ? null : <LetterImport offerId={offer.id} dispatch={dispatch} onFilled={(keys) => setOpen((now) => [...new Set([...now, ...sectionsForLetter(keys)])])} />}
      <form id="offer-form" className="offer-form" aria-label="Offer details" onSubmit={(e) => e.preventDefault()}>
      <div className="essentials">
        <p className="essentials-lead">City and base salary are enough for a first answer.</p>
        <div className="pair">
          <TextField label="Company" value={offer.company} onChange={(company) => patch({ company })} placeholder="Company name" />
          <SelectField
            label="City"
            value={offer.metroId}
            options={METRO_OPTIONS}
            onChange={(metroId) => patch({ metroId })}
            hint={`${metro.stateName} tax rules. Prices here are ${metro.rpp >= 100 ? `${(metro.rpp - 100).toFixed(1)}% above` : `${(100 - metro.rpp).toFixed(1)}% below`} the US average, so each dollar buys ${metro.rpp >= 100 ? 'less' : 'more'}.`}
          />
        </div>
        <NumberField label="Base salary" prefix="$" suffix="a year" money value={offer.base} onChange={(base) => patch({ base })} max={10_000_000} />
        <div className="pair">
          <NumberField label="Target bonus" suffix="% of base" value={offer.bonusPct} onChange={(bonusPct) => patch({ bonusPct })} max={500} />
          <NumberField label="Sign-on bonus" prefix="$" money value={offer.signOn} onChange={(signOn) => patch({ signOn })} max={10_000_000} />
        </div>
        {withholding ? <p className="field-hint">{withholding}</p> : null}
        <SelectField
          label="Stock"
          value={e.kind}
          options={EQUITY_OPTIONS}
          onChange={(kind) => patchEquity({ kind })}
          hint={
            e.kind === 'rsu'
              ? 'RSUs are shares the company gives you over time. You get them as they vest.'
              : e.kind === 'options'
                ? 'Options let you buy shares at the strike price. They are only worth the amount the share value is above it.'
                : 'Pick a type if the letter mentions stock, RSUs or options.'
          }
        />
        {e.kind === 'rsu' ? (
          <NumberField label="Grant value" prefix="$" money value={e.grantValue} onChange={(grantValue) => patchEquity({ grantValue })} max={100_000_000} hint={`The total in the letter, not the yearly amount. Spread over ${e.vestYears} year${e.vestYears === 1 ? '' : 's'}: change that in "Stock details".`} />
        ) : null}
        {e.kind === 'options' ? (
          <>
            <NumberField label="Number of options" money value={e.optionCount} onChange={(optionCount) => patchEquity({ optionCount })} max={1_000_000_000} />
            <div className="pair">
              <NumberField label="Strike price" prefix="$" value={e.strikePrice} onChange={(strikePrice) => patchEquity({ strikePrice })} max={100_000} />
              <NumberField label="Share value now" prefix="$" value={e.sharePrice} onChange={(sharePrice) => patchEquity({ sharePrice })} max={100_000} hint="Latest 409A or preferred price." />
            </div>
          </>
        ) : null}
        <div className="pair">
          <TextField label="Role (optional)" value={offer.role} onChange={(role) => patch({ role })} placeholder="Job title" />
          <DateField label="Start date (optional)" value={offer.startDate} onChange={(startDate) => patch({ startDate })} />
        </div>
      </div>

      <div className="form-sections">
        {e.kind !== 'none'
          ? section(
              'equity',
              <>
                <SelectField
                  label="Can you sell the shares as they vest?"
                  value={e.liquid ? 'yes' : 'no'}
                  options={[
                    { value: 'yes', label: 'Yes, public company' },
                    { value: 'no', label: 'No, private company' },
                  ]}
                  onChange={(v) => patchEquity({ liquid: v === 'yes' })}
                  hint={e.liquid ? 'Sellable stock is counted as pay, and taxed, in the year it vests.' : 'You cannot spend this yet. It is shown as paper value and left out of after-tax pay.'}
                />
                <div className="pair">
                  <NumberField label="Vests over" suffix="years" value={e.vestYears} onChange={setVestYears} min={1} max={6} />
                  <NumberField label="Cliff" suffix="months" value={e.cliffMonths} onChange={(cliffMonths) => patchEquity({ cliffMonths: Math.round(cliffMonths) })} max={72} />
                </div>
                <p className="field-hint">
                  Vesting is when the stock becomes yours. A cliff is a wait before any of it does: with a 12-month cliff you get nothing in the first year if you
                  leave early, then the first year's share all at once.
                </p>
                <SelectField label="Vest dates" value={e.frequency} options={FREQUENCY_OPTIONS} onChange={(frequency) => patchEquity({ frequency })} />
                <SelectField label="Schedule" value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
                {shape === 'custom' && e.yearPercents ? (
                  <fieldset className={`percent-row${percentsInvalid ? ' is-invalid' : ''}`}>
                    <legend>Percent vesting in each year</legend>
                    <div className="percent-inputs">
                      {e.yearPercents.map((value, i) => (
                        <label key={i}>
                          <span>Y{i + 1}</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={rawPercents?.[i] ?? String(value)}
                            aria-label={`Year ${i + 1} percent`}
                            aria-invalid={percentsInvalid || undefined}
                            aria-describedby={percentsInvalid ? 'percent-sum' : undefined}
                            onBlur={() => setRawPercents(null)}
                            onChange={(ev) => {
                              const typed = ev.currentTarget.value;
                              const raw = rawPercents ?? (e.yearPercents as number[]).map(String);
                              setRawPercents(raw.map((r, j) => (j === i ? typed : r)));
                              const parsed = typed.trim() === '' ? 0 : Number(typed);
                              const next = [...(e.yearPercents as number[])];
                              next[i] = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
                              patchEquity({ yearPercents: next });
                            }}
                          />
                        </label>
                      ))}
                    </div>
                    <p className="field-hint" id="percent-sum" role="status">
                      {percentsInvalid ? `These add up to ${e.yearPercents.reduce((a, b) => a + b, 0)}%. They need to add up to 100%. An even schedule is used until they do.` : ''}
                    </p>
                  </fieldset>
                ) : null}
                <p className="vest-summary">Vests {fractions.map((f) => `${Math.round(f * 100)}%`).join(' / ')} across years 1 to 4.</p>
                {e.kind === 'rsu' ? (
                  <div className="pair">
                    <NumberField label="Refresher each year" prefix="$" money value={e.refresherValue} onChange={(refresherValue) => patchEquity({ refresherValue })} max={100_000_000} hint="Only if your letter promises an amount. Leave at 0 otherwise." />
                    <NumberField label="Each refresher vests over" suffix="years" value={e.refresherVestYears} onChange={(v) => patchEquity({ refresherVestYears: Math.min(6, Math.max(1, Math.round(v))) })} min={1} max={6} />
                  </div>
                ) : null}
                {!e.liquid ? (
                  <fieldset className="exit-inputs">
                    <legend>If the company is sold or goes public (a what-if)</legend>
                    <p className="field-hint">
                      Used only for the startup what-if, never in the totals. The starting values are examples, not forecasts: change them to what you were told.
                    </p>
                    <div className="trio">
                      <NumberField label="Funding rounds first" value={offer.exitRounds} onChange={(v) => patch({ exitRounds: Math.min(6, Math.max(0, Math.round(v))) })} max={6} />
                      <NumberField label="Each round gives away" suffix="%" value={offer.exitDilutionPct} onChange={(v) => patch({ exitDilutionPct: Math.min(90, v) })} max={90} />
                      <NumberField label="Years to the exit" value={offer.exitYears} onChange={(v) => patch({ exitYears: Math.min(15, Math.max(1, Math.round(v))) })} min={1} max={15} />
                    </div>
                  </fieldset>
                ) : null}
              </>,
            )
          : null}

        {section(
          'cash',
          <>
            <DateField label="Decide by" value={offer.deadline} onChange={(deadline) => patch({ deadline })} />
            <div className="pair">
              <NumberField label="Sign-on paid in year 2" prefix="$" money value={offer.signOnYear2} onChange={(signOnYear2) => patch({ signOnYear2 })} max={10_000_000} />
              <NumberField label="Relocation cash" prefix="$" money value={offer.relocation} onChange={(relocation) => patch({ relocation })} max={10_000_000} hint="Treated as taxable pay in year 1." />
            </div>
            <NumberField label="Assumed raise" suffix="% a year" value={offer.raisePct} onChange={(raisePct) => patch({ raisePct })} max={100} hint="Your assumption. Leave at 0 to compare offers as written." />
            <NumberField label="Repay the sign-on if you leave within" suffix="months" value={offer.repayMonths} onChange={(v) => patch({ repayMonths: Math.round(v) })} max={60} hint="From the letter's repayment (clawback) clause. 0 if there is none." />
            {offer.repayMonths > 0 ? (
              <div className="pair">
                <SelectField label="You would repay" value={offer.repayMode} options={REPAY_OPTIONS} onChange={(repayMode) => patch({ repayMode })} />
                <SelectField
                  label="Does relocation have the same clause?"
                  value={offer.relocationRepays ? 'yes' : 'no'}
                  options={[
                    { value: 'yes', label: 'Yes' },
                    { value: 'no', label: 'No' },
                  ]}
                  onChange={(v) => patch({ relocationRepays: v === 'yes' })}
                />
              </div>
            ) : null}
          </>,
        )}

        {section(
          'benefits',
          <>
            <div className="pair">
              <NumberField label="401(k) match" suffix="% matched" value={offer.matchRatePct} onChange={(matchRatePct) => patch({ matchRatePct })} max={500} />
              <NumberField label="Up to" suffix="% of base" value={offer.matchLimitPct} onChange={(matchLimitPct) => patch({ matchLimitPct })} max={100} />
            </div>
            <p className="field-hint">"50% match up to 6%" means 50 and 6.</p>
            <SelectField label="The match becomes yours" value={offer.matchVesting} options={MATCH_VESTING_OPTIONS} onChange={(matchVesting) => patch({ matchVesting })} hint="Vesting: match money you can keep if you leave. Ask HR or read the plan summary." />
            {offer.matchVesting !== 'immediate' ? (
              <NumberField
                label="All of it after"
                suffix="years"
                value={offer.matchVestYears}
                onChange={(v) => patch({ matchVestYears: Math.min(10, Math.max(1, Math.round(v))) })}
                min={1}
                max={10}
                hint={matchVestingWarning(offer) ?? (offer.matchVesting === 'graded' ? 'Nothing in year 1, then equal steps each year.' : undefined)}
              />
            ) : null}
            <div className="pair">
              <NumberField label="Health insurance you pay" prefix="$" suffix="a month" money value={offer.healthPremiumMonthly} onChange={(healthPremiumMonthly) => patch({ healthPremiumMonthly })} max={10_000} />
              <NumberField
                label="Employer HSA money"
                prefix="$"
                suffix="a year"
                money
                value={offer.employerHsaAnnual}
                onChange={(employerHsaAnnual) => patch({ employerHsaAnnual })}
                max={100_000}
                hint={`What the employer puts in your health savings account. Not taxed; up to ${usdPlain(IRS_LIMITS_2027.hsaSelfOnly)} in 2027 (IRS).`}
              />
            </div>
            <div className="pair">
              <NumberField label="ESPP discount" suffix="%" value={offer.esppDiscountPct} onChange={(esppDiscountPct) => patch({ esppDiscountPct })} max={50} />
              <NumberField label="You put in" suffix="% of base" value={offer.esppContributionPct} onChange={(esppContributionPct) => patch({ esppContributionPct })} max={50} />
            </div>
            <NumberField label="Other benefits" prefix="$" suffix="a year" money value={offer.otherBenefitsAnnual} onChange={(otherBenefitsAnnual) => patch({ otherBenefitsAnnual })} max={1_000_000} hint="Your own estimate: meals, stipends. HSA money has its own box." />
          </>,
        )}

        {section(
          'time',
          <>
            <div className="pair">
              <SelectField label="Where you work" value={offer.workMode} options={WORK_OPTIONS} onChange={(workMode) => patch({ workMode })} />
              <NumberField label="Hours you expect to work" suffix="a week" value={offer.hoursPerWeek} onChange={(hoursPerWeek) => patch({ hoursPerWeek })} max={120} hint="Your estimate. Used for pay per hour." />
            </div>
            <div className="pair">
              <NumberField label="Paid time off" suffix="days" value={offer.ptoDays} onChange={(ptoDays) => patch({ ptoDays })} max={365} />
              <NumberField label="Paid holidays" suffix="days" value={offer.paidHolidays} onChange={(paidHolidays) => patch({ paidHolidays })} max={60} hint="From the benefits summary." />
            </div>
            <NumberField label="Your rent" prefix="$" suffix="a month" money value={offer.rentMonthly} onChange={(rentMonthly) => patch({ rentMonthly })} max={100_000} hint="Your own estimate for this city. 0 to skip." />
            {offer.workMode !== 'remote' ? (
              <>
                <div className="pair">
                  <NumberField label="Commute, there and back" suffix="min a day" value={offer.commuteMinutesDaily} onChange={(commuteMinutesDaily) => patch({ commuteMinutesDaily })} max={600} />
                  <NumberField label="Office days" suffix="a week" value={offer.officeDaysPerWeek} onChange={(v) => patch({ officeDaysPerWeek: Math.min(7, Math.max(0, Math.round(v))) })} max={7} />
                </div>
                <div className="pair">
                  <NumberField label="Commuting cost" prefix="$" suffix="a month" money value={offer.commuteCostMonthly} onChange={(commuteCostMonthly) => patch({ commuteCostMonthly })} max={10_000} hint="Transit pass, parking or fuel." />
                  <NumberField
                    label="Of that, paid before tax"
                    prefix="$"
                    suffix="a month"
                    money
                    value={offer.commuterPretaxMonthly}
                    onChange={(commuterPretaxMonthly) => patch({ commuterPretaxMonthly })}
                    max={10_000}
                    hint={`Through the employer's commuter plan, up to ${usdPlain(IRS_LIMITS_2027.commuterMonthly)} a month in 2027 (IRS). Lowers federal tax here; state tax is not changed.`}
                  />
                </div>
              </>
            ) : null}
          </>,
        )}

        {section(
          'market',
          <>
            <NumberField label="Market base salary" prefix="$" suffix="a year" money value={offer.marketBase} onChange={(marketBase) => patch({ marketBase })} max={10_000_000} hint="A public figure for this role and city, if you have one. 0 to skip." />
            <TextField label="Where it comes from" value={offer.marketSource} onChange={(marketSource) => patch({ marketSource })} placeholder="For example: BLS wage data, Seattle, 2025" maxLength={120} />
          </>,
        )}
      </div>
      </form>

      <div className="offer-done">
        {!hasPay(offer) || sample ? null : others > 0 ? (
          <a className="button is-wide" href="#answer">
            See which pays more
          </a>
        ) : (
          <button type="button" className="button is-wide" onClick={onAdd}>
            Add a second offer
          </button>
        )}
        <div className="actions">
          <button
            type="button"
            className="link-button"
            onClick={() => {
              const copyId = newId();
              dispatch({ type: 'duplicateOffer', id: offer.id, copyId });
              window.location.hash = hrefOf({ screen: 'offer', id: copyId });
            }}
          >
            Copy this offer
          </button>
          <button
            type="button"
            className="link-button is-danger"
            onClick={() => {
              dispatch({ type: 'removeOffer', id: offer.id });
              window.location.hash = '#offers';
            }}
          >
            Remove this offer
          </button>
        </div>
      </div>
    </Frame>
  );
}
