import { describe, expect, it } from 'vitest';
import { computeOffer } from '../src/engine/comp';
import { DEFAULT_SETTINGS, blankOffer } from '../src/engine/defaults';
import {
  COMMUTE_WEEKS_PER_YEAR,
  commute,
  timeValue,
  exitWhatIf,
  perHourLeader,
  earlyExit,
  marketGap,
  matchEarned,
  matchVestingWarning,
  rentCheck,
  repaymentOwed,
  vestedMatchShare,
} from '../src/engine/extras';
import { parseSavedFile } from '../src/state';
import type { Offer } from '../src/engine/types';

const settings = DEFAULT_SETTINGS;
const offer = (over: Partial<Offer> = {}): Offer => ({ ...blankOffer('t'), metroId: 'austin', ...over });

describe('1. sign-on and relocation repayment', () => {
  const o = offer({ signOn: 12_000, relocation: 6_000, repayMonths: 12, repayMode: 'prorated' });

  it('prorated over 12 months: (12,000 + 6,000) x unserved share', () => {
    expect(repaymentOwed(o, 0)).toBe(18_000);
    expect(repaymentOwed(o, 6)).toBe(9_000);
    expect(repaymentOwed(o, 9)).toBe(4_500);
  });

  it('owes nothing at or after the end of the term', () => {
    expect(repaymentOwed(o, 12)).toBe(0);
    expect(repaymentOwed(o, 24)).toBe(0);
  });

  it('full repayment owes everything until the term ends', () => {
    const full = { ...o, repayMode: 'full' as const, repayMonths: 24 };
    expect(repaymentOwed(full, 1)).toBe(18_000);
    expect(repaymentOwed(full, 23)).toBe(18_000);
    expect(repaymentOwed(full, 24)).toBe(0);
  });

  it('relocation without the clause is not repaid; no clause means nothing owed', () => {
    expect(repaymentOwed({ ...o, relocationRepays: false }, 6)).toBe(6_000);
    expect(repaymentOwed({ ...o, repayMonths: 0 }, 1)).toBe(0);
  });

  it('a year-2 sign-on is never repaid (it is simply not paid if you leave first)', () => {
    expect(repaymentOwed(offer({ signOnYear2: 10_000, repayMonths: 12 }), 6)).toBe(0);
  });
});

describe('2. 401(k) match vesting', () => {
  it('immediate vesting is always 100%', () => {
    expect(vestedMatchShare(offer(), 0)).toBe(1);
  });

  it('3-year cliff: 0% before 3 completed years, 100% at 3', () => {
    const o = offer({ matchVesting: 'cliff', matchVestYears: 3 });
    expect(vestedMatchShare(o, 2.99)).toBe(0);
    expect(vestedMatchShare(o, 35 / 12)).toBe(0);
    expect(vestedMatchShare(o, 3)).toBe(1);
  });

  it('6-year graded: 0, 20, 40, 60, 80, 100% after years 1 to 6', () => {
    const o = offer({ matchVesting: 'graded', matchVestYears: 6 });
    expect([1, 2, 3, 4, 5, 6, 7].map((y) => vestedMatchShare(o, y))).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1, 1]);
  });

  it('3-year graded: 0, 50, 100% after years 1 to 3', () => {
    const o = offer({ matchVesting: 'graded', matchVestYears: 3 });
    expect([1, 2, 3].map((y) => vestedMatchShare(o, y))).toEqual([0, 0.5, 1]);
  });

  it('warns past the federal maximums (3-year cliff, 6-year graded) and not at them', () => {
    expect(matchVestingWarning(offer({ matchVesting: 'cliff', matchVestYears: 3 }))).toBeNull();
    expect(matchVestingWarning(offer({ matchVesting: 'cliff', matchVestYears: 4 }))).toMatch(/3-year maximum/);
    expect(matchVestingWarning(offer({ matchVesting: 'graded', matchVestYears: 7 }))).toMatch(/6-year maximum/);
  });

  it('match earned so far: $3,000 a year -> $1,500 after 6 months, $4,500 after 18', () => {
    const r = computeOffer(offer({ base: 100_000, matchRatePct: 50, matchLimitPct: 6 }), settings, 'base');
    expect(matchEarned(r, 6)).toBeCloseTo(1_500, 6);
    expect(matchEarned(r, 18)).toBeCloseTo(4_500, 6);
  });
});

describe('1 + 2. cost of leaving early', () => {
  const o = offer({
    base: 100_000, matchRatePct: 50, matchLimitPct: 6, matchVesting: 'cliff', matchVestYears: 3,
    signOn: 10_000, repayMonths: 12, repayMode: 'prorated',
  });
  const r = computeOffer(o, settings, 'base');

  it('leave at 6 months: repay 5,000 and lose 1,500 of unvested match', () => {
    const e = earlyExit(o, r, 6);
    expect(e.repayment).toBeCloseTo(5_000, 6);
    expect(e.matchForfeited).toBeCloseTo(1_500, 6);
    expect(e.total).toBeCloseTo(6_500, 6);
  });

  it('leave at 36 months: nothing owed or lost', () => {
    expect(earlyExit(o, r, 36).total).toBe(0);
  });

  it('immediate vesting and no clause cost nothing at any month', () => {
    const plain = offer({ base: 100_000, matchRatePct: 50, matchLimitPct: 6, signOn: 10_000 });
    expect(earlyExit(plain, computeOffer(plain, settings, 'base'), 3).total).toBe(0);
  });
});

describe('3. rent check', () => {
  it('$2,500 a month on a $100,000 base is 30.0% of gross: not over the rule of thumb', () => {
    const o = offer({ base: 100_000, rentMonthly: 2_500 });
    const c = rentCheck(o, computeOffer(o, settings, 'base'));
    expect(c?.shareOfGross).toBeCloseTo(0.3, 9);
    expect(c?.overRuleOfThumb).toBe(false);
  });

  it('$2,600 is 31.2%: over; share of take-home uses year-1 after-tax pay', () => {
    const o = offer({ base: 100_000, rentMonthly: 2_600 });
    const r = computeOffer(o, settings, 'base');
    const c = rentCheck(o, r);
    expect(c?.overRuleOfThumb).toBe(true);
    expect(c?.shareOfTakeHome).toBeCloseTo(31_200 / (r.years[0]?.afterTax ?? 1), 9);
  });

  it('shows nothing when rent is not entered', () => {
    const o = offer({ base: 100_000 });
    expect(rentCheck(o, computeOffer(o, settings, 'base'))).toBeNull();
  });
});

describe('4. commute', () => {
  it('60 minutes a day, 3 days a week, 48 weeks = 144 hours; $100 a month = $1,200 a year', () => {
    expect(COMMUTE_WEEKS_PER_YEAR).toBe(48);
    expect(commute(offer({ commuteMinutesDaily: 60, officeDaysPerWeek: 3, commuteCostMonthly: 100 }))).toEqual({
      hoursPerYear: 144,
      costPerYear: 1_200,
    });
  });

  it('remote work has no commuting time; nothing entered shows nothing', () => {
    expect(commute(offer({ workMode: 'remote', commuteMinutesDaily: 60, officeDaysPerWeek: 3 }))).toBeNull();
    expect(commute(offer())).toBeNull();
  });
});

describe('5. market check', () => {
  it('gap in dollars and percent, and its after-tax value equals the change in year-1 after-tax pay', () => {
    const o = offer({ base: 100_000, marketBase: 110_000, marketSource: 'BLS OEWS' });
    const g = marketGap(o, settings);
    expect(g?.gap).toBe(10_000);
    expect(g?.gapPct).toBeCloseTo(0.1, 9);
    const a = computeOffer(o, settings, 'base').years[0]?.afterTax ?? 0;
    const b = computeOffer({ ...o, base: 110_000 }, settings, 'base').years[0]?.afterTax ?? 0;
    expect(g?.afterTaxValue).toBeCloseTo(b - a, 6);
    expect(g?.afterTaxValue).toBeGreaterThan(0);
    expect(g?.afterTaxValue).toBeLessThan(10_000);
    expect(g?.source).toBe('BLS OEWS');
  });

  it('shows nothing without a market figure', () => {
    expect(marketGap(offer({ base: 100_000 }), settings)).toBeNull();
  });
});

describe('saved files', () => {
  it('an older file without the new fields opens with safe defaults', () => {
    const parsed = parseSavedFile(JSON.stringify({ app: 'offer-focus', version: 1, offers: [{ company: 'Old', base: 90_000 }] }));
    const o = parsed?.offers[0];
    expect(o?.repayMonths).toBe(0);
    expect(o?.matchVesting).toBe('immediate');
    expect(o?.rentMonthly).toBe(0);
    expect(o?.marketSource).toBe('');
  });

  it('bad values are clamped', () => {
    const parsed = parseSavedFile(
      JSON.stringify({
        app: 'offer-focus', version: 1,
        offers: [{ company: 'X', repayMonths: 9e9, repayMode: 'evil', matchVesting: 'nope', officeDaysPerWeek: -4, marketSource: 'a\nb' }],
      }),
    );
    const o = parsed?.offers[0];
    expect(o?.repayMonths).toBe(60);
    expect(o?.repayMode).toBe('prorated');
    expect(o?.matchVesting).toBe('immediate');
    expect(o?.officeDaysPerWeek).toBe(0);
    expect(o?.marketSource).toBe('a b');
  });
});

describe('5. market email', () => {
  it('adds a market email quoting the figure and the source only when the offer is below it', async () => {
    const { analyse } = await import('../src/engine/summary');
    const { emailTemplates } = await import('../src/engine/emails');
    const below = offer({ company: 'Acme', base: 100_000, marketBase: 110_000, marketSource: 'BLS OEWS, Austin, 2025' });
    const row = analyse([below], settings).rows[0]!;
    const body = emailTemplates(row, null, { nameCompetitor: false, market: marketGap(below, settings) }).find((t) => t.id === 'market')?.body;
    expect(body).toContain('BLS OEWS, Austin, 2025');
    expect(body).toContain('$110,000');
    expect(body).toContain('$10,000');

    const above = { ...below, marketBase: 95_000 };
    const row2 = analyse([above], settings).rows[0]!;
    expect(emailTemplates(row2, null, { nameCompetitor: false, market: marketGap(above, settings) }).some((t) => t.id === 'market')).toBe(false);
    expect(emailTemplates(row2, null, { nameCompetitor: false }).some((t) => t.id === 'market')).toBe(false);
  });
});

describe('7. your time: pay per hour', () => {
  const run = (o: Offer) => computeOffer(o, settings, 'base');

  it('divides year-1 after-tax pay by the hours you work and commute', () => {
    const o = offer({ base: 100_000, hoursPerWeek: 40, ptoDays: 15, paidHolidays: 10, commuteMinutesDaily: 60, officeDaysPerWeek: 3 });
    const t = timeValue(o, run(o));
    expect(t).not.toBeNull();
    // 52 weeks × 40 h, less 25 days off × 8 h.
    expect(t!.workHours).toBe(2080 - 200);
    // Office days follow your working weeks: 52 - 25/5 = 47 weeks × 3 days × 1 hour.
    expect(t!.commuteHours).toBe(141);
    const y1 = run(o).years[0]!;
    expect(t!.afterTaxPerHour).toBeCloseTo(y1.afterTax / (t!.workHours + t!.commuteHours), 6);
    expect(t!.powerPerHour).toBeCloseTo(y1.purchasingPower / (t!.workHours + t!.commuteHours), 6);
  });

  it('more hours a week lowers pay per hour', () => {
    const a = offer({ base: 100_000, hoursPerWeek: 40 });
    const b = offer({ base: 100_000, hoursPerWeek: 55 });
    expect(timeValue(b, run(b))!.afterTaxPerHour).toBeLessThan(timeValue(a, run(a))!.afterTaxPerHour);
  });

  it('a day off is a day of the week, so it scales with the hours', () => {
    const o = offer({ base: 90_000, hoursPerWeek: 50, ptoDays: 10 });
    expect(timeValue(o, run(o))!.workHours).toBe(52 * 50 - 10 * 10);
  });

  it('a remote job has no commute hours', () => {
    const o = offer({ base: 100_000, workMode: 'remote', commuteMinutesDaily: 60, officeDaysPerWeek: 3 });
    expect(timeValue(o, run(o))!.commuteHours).toBe(0);
  });

  it('never divides by zero when time off fills the year', () => {
    const o = offer({ base: 100_000, ptoDays: 300 });
    expect(timeValue(o, run(o))).toBeNull();
  });

  it('is null without a base salary or hours', () => {
    expect(timeValue(offer(), run(offer()))).toBeNull();
    const o = offer({ base: 80_000, hoursPerWeek: 0 });
    expect(timeValue(o, run(o))).toBeNull();
  });

  it('old saved files get 40 hours and no holidays', () => {
    const file = { app: 'offer-focus', version: 1, offers: [{ id: 'x', company: 'Old', base: 70_000 }] };
    const parsed = parseSavedFile(JSON.stringify(file));
    expect(parsed?.offers[0]?.hoursPerWeek).toBe(40);
    expect(parsed?.offers[0]?.paidHolidays).toBe(0);
  });
});

describe('8. startup exit what-if', () => {
  const rsu = (over: Partial<Offer['equity']> = {}, o: Partial<Offer> = {}) =>
    offer({ base: 120_000, ...o, equity: { ...offer().equity, kind: 'rsu', liquid: false, grantValue: 100_000, ...over } });

  it('only applies to stock you cannot sell yet', () => {
    expect(exitWhatIf(offer({ base: 100_000 }))).toBeNull();
    expect(exitWhatIf(rsu({ liquid: true }))).toBeNull();
    expect(exitWhatIf(rsu())).not.toBeNull();
  });

  it('two rounds at 15% leave 72.25% of your stake', () => {
    const w = exitWhatIf(rsu({}, { exitRounds: 2, exitDilutionPct: 15, exitYears: 4 }))!;
    expect(w.keepShare).toBeCloseTo(0.7225, 10);
    // Fully vested by year 4; a 1x exit is today's value less dilution.
    expect(w.outcomes.map((x) => x.key)).toEqual(['nothing', 'flat', 'strong']);
    expect(w.outcomes[1]!.value).toBeCloseTo(100_000 * 0.7225, 6);
    expect(w.outcomes[2]!.value).toBeCloseTo(300_000 * 0.7225, 6);
    expect(w.outcomes[0]!.value).toBe(0);
  });

  it('counts only what has vested by the exit', () => {
    // Even 4-year vest with a 1-year cliff: 50% is yours after 2 years.
    const w = exitWhatIf(rsu({}, { exitRounds: 0, exitYears: 2 }))!;
    expect(w.vestedShare).toBeCloseTo(0.5, 6);
    expect(w.outcomes[1]!.value).toBeCloseTo(50_000, 6);
  });

  it('options are worth the exit price above the strike, never less than nothing', () => {
    const opts = offer({
      base: 120_000,
      exitRounds: 1,
      exitDilutionPct: 20,
      exitYears: 4,
      equity: { ...offer().equity, kind: 'options', liquid: false, optionCount: 10_000, strikePrice: 2, sharePrice: 2 },
    });
    const w = exitWhatIf(opts)!;
    // 1x: $2 × 0.8 = $1.60 a share, under the $2 strike, so worth 0. 3x: $4.80 - $2 = $2.80 × 10,000.
    expect(w.outcomes[1]!.value).toBe(0);
    expect(w.outcomes[2]!.value).toBeCloseTo(28_000, 6);
    expect(w.outcomes[0]!.value).toBe(0);
  });

  it('never changes the headline numbers', () => {
    const a = rsu();
    const b = rsu({}, { exitRounds: 4, exitDilutionPct: 30, exitYears: 2 });
    expect(computeOffer(b, settings, 'base').totals).toEqual(computeOffer(a, settings, 'base').totals);
  });
});

describe('9. who pays most per hour', () => {
  it('names the leader when it is at least 5% ahead', () => {
    expect(perHourLeader([30, 40, 35])).toEqual({ index: 1, tie: false });
  });
  it('calls it about the same under 5%', () => {
    expect(perHourLeader([40, 39, 20])).toEqual({ index: 0, tie: true });
  });
  it('needs two offers with hours', () => {
    expect(perHourLeader([40, null])).toBeNull();
    expect(perHourLeader([])).toBeNull();
  });
});
