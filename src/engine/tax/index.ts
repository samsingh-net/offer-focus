import { getMetro } from '../../data/metros';
import type { LocalId, StateId } from '../../data/metros';
import {
  AZ_2026,
  BALTIMORE_CITY,
  CA_2026,
  CO_2026,
  DC_2026,
  DENVER,
  DETROIT,
  FEDERAL_2027,
  FEDERAL_AMOUNTS_IN_STATE_RULES_2026,
  FICA_2027,
  GA_2026,
  IL_2026,
  MA_2026,
  MD_2026,
  MI_2026,
  MN_2026,
  MO_2026,
  NC_2026,
  NYC_2026,
  NY_2026,
  OR_2026,
  PA_2026,
  PORTLAND_2026,
  PHILADELPHIA,
  ST_LOUIS,
  WA_2026,
} from '../../data/taxRules';
import type { Bracket } from '../../data/taxRules';
import type { TaxBreakdown, TaxLine } from '../types';

/**
 * Income and payroll tax (2027 federal rules, 2026 state and city rules) for a single filer with wage income only, who lives
 * and works in the same city, takes the standard deduction and has no dependents.
 *
 * This is an estimate of the tax actually owed for the year. It is not a paycheck
 * withholding calculation.
 */

export interface TaxInput {
  /** Wages subject to income tax: cash pay, sellable stock and ESPP gain, after pre-tax health premiums. */
  incomeWages: number;
  /** Wages subject to Social Security, Medicare and state payroll taxes. */
  ficaWages: number;
  metroId: string;
  /**
   * Pay excluded from federal income tax and from Social Security and Medicare only (a pre-tax
   * commuter benefit). State and city taxes, and state payroll taxes, still count it: their
   * treatment is not modelled. 0 or missing for none.
   */
  federalExclusion?: number;
}

/* ───────────────────────────── helpers ───────────────────────────── */

/**
 * Tax from a graduated schedule. Uses the official printed tax at each band's
 * lower bound when the schedule prints one; otherwise adds up the bands below.
 */
export function bracketTax(brackets: readonly Bracket[], taxable: number): number {
  if (!(taxable > 0)) return 0;
  let index = 0;
  for (let i = 0; i < brackets.length; i++) {
    if (taxable > (brackets[i] as Bracket).over) index = i;
  }
  const band = brackets[index] as Bracket;
  const base = band.base ?? cumulativeBase(brackets, index);
  return base + (taxable - band.over) * band.rate;
}

/** Tax owed at the lower bound of band `index`, summed from the bands below it. */
export function cumulativeBase(brackets: readonly Bracket[], index: number): number {
  let total = 0;
  for (let i = 0; i < index; i++) {
    const band = brackets[i] as Bracket;
    const next = brackets[i + 1] as Bracket;
    total += (next.over - band.over) * band.rate;
  }
  return total;
}

/** The marginal rate that applies at `taxable`. */
export function marginalRate(brackets: readonly Bracket[], taxable: number): number {
  let rate = (brackets[0] as Bracket).rate;
  for (const band of brackets) if (taxable > band.over) rate = band.rate;
  return rate;
}

const positive = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0);
const round4 = (value: number) => Math.round(value * 10_000) / 10_000;
/** 0.0499 -> "4.99%", 0.1 -> "10%". */
const pctText = (rate: number) => `${Number((rate * 100).toFixed(3))}%`;
// One shared formatter: creating one per call is slow enough to matter.
const WHOLE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const money = (value: number) => `$${WHOLE.format(Math.round(value))}`;

/* ───────────────────────────── federal ───────────────────────────── */

export function federalIncomeTax(agi: number): { tax: number; taxable: number } {
  const taxable = positive(agi - FEDERAL_2027.standardDeduction);
  return { tax: bracketTax(FEDERAL_2027.brackets, taxable), taxable };
}

export function ficaTax(ficaWages: number): { socialSecurity: number; medicare: number } {
  const wages = positive(ficaWages);
  const socialSecurity = Math.min(wages, FICA_2027.socialSecurityWageBase) * FICA_2027.socialSecurityRate;
  const medicare =
    wages * FICA_2027.medicareRate +
    positive(wages - FICA_2027.additionalMedicareThreshold) * FICA_2027.additionalMedicareRate;
  return { socialSecurity, medicare };
}

/* ───────────────────────────── states ───────────────────────────── */

interface Context {
  /** Income-tax wages; with wage income only this is federal adjusted gross income. */
  agi: number;
  ficaWages: number;
  federalTax: number;
  ficaPaid: number;
}

interface PayrollItem {
  id: string;
  label: string;
  amount: number;
  note: string;
}

interface StateResult {
  name: string;
  tax: number;
  /** State taxable income, reused by local taxes that piggyback on it. */
  taxable: number;
  note: string;
  payroll: PayrollItem[];
}

const noTax = (name: string, payroll: PayrollItem[] = []): StateResult => ({
  name,
  tax: 0,
  taxable: 0,
  note: `${name} has no state income tax on wages.`,
  payroll,
});

/** A flat-rate state: rate x (income - deduction). */
function flatState(name: string, agi: number, rate: number, deduction: number, deductionLabel: string): StateResult {
  const taxable = positive(agi - deduction);
  return {
    name,
    tax: taxable * rate,
    taxable,
    note:
      deduction > 0
        ? `${pctText(rate)} of income after the ${money(deduction)} ${deductionLabel}.`
        : `${pctText(rate)} of pay, with no deduction.`,
    payroll: [],
  };
}

/** New York State tax including the "tax table benefit recapture" for higher incomes. */
export function newYorkStateTax(agi: number): { tax: number; taxable: number; recaptured: boolean } {
  const taxable = positive(agi - NY_2026.standardDeduction);
  const schedule = bracketTax(NY_2026.brackets, taxable);
  const r = NY_2026.recapture;
  if (agi <= r.startAgi) return { tax: schedule, taxable, recaptured: false };

  if (taxable <= r.midBracketStart) {
    // Worksheet 7: phase from the schedule to a flat 5.9% of taxable income.
    const flat = r.flatRate * taxable;
    if (agi >= r.startAgi + r.phaseWidth) return { tax: flat, taxable, recaptured: true };
    const fraction = round4((agi - r.startAgi) / r.phaseWidth);
    return { tax: schedule + (flat - schedule) * fraction, taxable, recaptured: true };
  }
  if (taxable <= r.highBracketStart) {
    // Worksheet 8: schedule + $567 + $2,047 phased in over the next $50,000 of income.
    const fraction = round4(Math.min(agi - r.midBracketStart, r.phaseWidth) / r.phaseWidth);
    return { tax: schedule + r.midBase + r.midIncrement * fraction, taxable, recaptured: true };
  }
  // Worksheet 9 (taxable income above $1,077,550).
  const fraction = round4(Math.min(positive(agi - r.highBracketStart), r.phaseWidth) / r.phaseWidth);
  return { tax: schedule + r.highBase + r.highIncrement * fraction, taxable, recaptured: true };
}

function newYork(ctx: Context): StateResult {
  const { tax, taxable, recaptured } = newYorkStateTax(ctx.agi);
  const wages = positive(ctx.ficaWages);
  return {
    name: 'New York',
    tax,
    taxable,
    note: recaptured
      ? `New York rate schedule after the ${money(NY_2026.standardDeduction)} standard deduction, plus the recapture that applies above ${money(NY_2026.recapture.startAgi)} of income.`
      : `New York rate schedule after the ${money(NY_2026.standardDeduction)} standard deduction.`,
    payroll: [
      {
        id: 'ny-pfl',
        label: 'NY Paid Family Leave',
        amount: Math.min(wages * NY_2026.pflRate, NY_2026.pflMaxAnnual),
        note: `0.432% of pay, at most ${money(NY_2026.pflMaxAnnual)} a year.`,
      },
      {
        id: 'ny-sdi',
        label: 'NY disability insurance',
        amount: Math.min(wages * NY_2026.sdiRate, NY_2026.sdiMaxAnnual),
        note: '0.5% of pay, at most 60 cents a week.',
      },
    ],
  };
}

export function californiaTax(agi: number): { tax: number; taxable: number; credit: number; surtax: number } {
  const taxable = positive(agi - CA_2026.standardDeduction);
  const schedule = bracketTax(CA_2026.brackets, taxable);
  let credit: number = CA_2026.exemptionCredit;
  if (agi > CA_2026.exemptionPhaseoutAgi) {
    const steps = Math.ceil((agi - CA_2026.exemptionPhaseoutAgi) / CA_2026.exemptionPhaseoutStep);
    credit = positive(credit - steps * CA_2026.exemptionPhaseoutPerStep);
  }
  const surtax = positive(taxable - CA_2026.behavioralHealthThreshold) * CA_2026.behavioralHealthRate;
  return { tax: positive(schedule - credit) + surtax, taxable, credit, surtax };
}

function california(ctx: Context): StateResult {
  const { tax, taxable, credit, surtax } = californiaTax(ctx.agi);
  const creditText =
    credit === CA_2026.exemptionCredit
      ? `less the ${money(credit)} exemption credit`
      : credit > 0
        ? `less a ${money(credit)} exemption credit (reduced from ${money(CA_2026.exemptionCredit)} at this income)`
        : `with no exemption credit at this income`;
  return {
    name: 'California',
    tax,
    taxable,
    note: `California rate schedule after the ${money(CA_2026.standardDeduction)} standard deduction, ${creditText}.${surtax > 0 ? ' Includes the 1% tax on income above $1,000,000.' : ''}`,
    payroll: [
      {
        id: 'ca-sdi',
        label: 'CA disability insurance (SDI)',
        amount: positive(ctx.ficaWages) * CA_2026.sdiRate,
        note: '1.3% of all pay, with no cap.',
      },
    ],
  };
}

function illinois(ctx: Context): StateResult {
  const exemption = ctx.agi <= IL_2026.exemptionAgiLimit ? IL_2026.exemption : 0;
  const result = flatState('Illinois', ctx.agi, IL_2026.rate, exemption, 'personal exemption');
  if (exemption === 0) {
    result.note = `4.95% of income. The ${money(IL_2026.exemption)} exemption is not allowed above ${money(IL_2026.exemptionAgiLimit)} of income.`;
  }
  return result;
}

function pennsylvania(ctx: Context): StateResult {
  const result = flatState('Pennsylvania', ctx.agi, PA_2026.rate, 0, '');
  result.payroll.push({
    id: 'pa-uc',
    label: 'PA unemployment insurance',
    amount: positive(ctx.ficaWages) * PA_2026.ucRate,
    note: '0.07% of all pay.',
  });
  return result;
}

function colorado(ctx: Context): StateResult {
  // Colorado starts from federal taxable income. Above $300,000 of income the federal
  // standard deduction over $1,000 is added back.
  const federalDeduction =
    ctx.agi > CO_2026.addBackAgi ? CO_2026.addBackFloor : FEDERAL_AMOUNTS_IN_STATE_RULES_2026.standardDeduction;
  const taxable = positive(ctx.agi - federalDeduction);
  return {
    name: 'Colorado',
    tax: taxable * CO_2026.rate,
    taxable,
    note:
      ctx.agi > CO_2026.addBackAgi
        ? `4.4% of federal taxable income. Above ${money(CO_2026.addBackAgi)} of income only ${money(CO_2026.addBackFloor)} of the federal standard deduction counts.`
        : '4.4% of federal taxable income (income after the federal standard deduction).',
    payroll: [
      {
        id: 'co-famli',
        label: 'CO paid family leave (FAMLI)',
        amount: Math.min(positive(ctx.ficaWages), FEDERAL_AMOUNTS_IN_STATE_RULES_2026.socialSecurityWageBase) * CO_2026.famliRate,
        note: `0.44% of pay up to ${money(FEDERAL_AMOUNTS_IN_STATE_RULES_2026.socialSecurityWageBase)}.`,
      },
    ],
  };
}

function massachusetts(ctx: Context): StateResult {
  const ficaDeduction = Math.min(positive(ctx.ficaPaid), MA_2026.ficaDeductionCap);
  const taxable = positive(ctx.agi - MA_2026.personalExemption - ficaDeduction);
  const tax =
    taxable * MA_2026.rate + positive(taxable - MA_2026.surtaxThreshold) * MA_2026.surtaxRate;
  return {
    name: 'Massachusetts',
    tax,
    taxable,
    note: `5% of income after the ${money(MA_2026.personalExemption)} personal exemption and a deduction of up to ${money(MA_2026.ficaDeductionCap)} for Social Security and Medicare tax paid.`,
    payroll: [
      {
        id: 'ma-pfml',
        label: 'MA paid family and medical leave',
        amount: Math.min(positive(ctx.ficaWages), FEDERAL_AMOUNTS_IN_STATE_RULES_2026.socialSecurityWageBase) * MA_2026.pfmlRate,
        note: `0.46% of pay up to ${money(FEDERAL_AMOUNTS_IN_STATE_RULES_2026.socialSecurityWageBase)}.`,
      },
    ],
  };
}

function districtOfColumbia(ctx: Context): StateResult {
  const taxable = positive(ctx.agi - DC_2026.standardDeduction);
  return {
    name: 'District of Columbia',
    tax: bracketTax(DC_2026.brackets, taxable),
    taxable,
    note: `DC rate schedule after the ${money(DC_2026.standardDeduction)} standard deduction.`,
    payroll: [],
  };
}

export function marylandTaxable(agi: number): number {
  const step = MD_2026.exemptionSteps.find((s) => agi <= s.upTo);
  const exemption = step ? step.amount : 0;
  return positive(agi - MD_2026.standardDeduction - exemption);
}

function maryland(ctx: Context): StateResult {
  const taxable = marylandTaxable(ctx.agi);
  return {
    name: 'Maryland',
    tax: bracketTax(MD_2026.brackets, taxable),
    taxable,
    note: `Maryland rate schedule after the ${money(MD_2026.standardDeduction)} standard deduction and a personal exemption of up to $3,200 that shrinks above $100,000 of income.`,
    payroll: [],
  };
}

export function minnesotaStandardDeduction(agi: number): number {
  const full = MN_2026.standardDeduction;
  if (agi <= MN_2026.limitStartAgi) return full;
  const reduction =
    MN_2026.limitRateFirst * (Math.min(agi, MN_2026.limitSecondAgi) - MN_2026.limitStartAgi) +
    MN_2026.limitRateSecond * positive(agi - MN_2026.limitSecondAgi);
  return full - Math.min(reduction, MN_2026.limitMaxShare * full);
}

function minnesota(ctx: Context): StateResult {
  const deduction = minnesotaStandardDeduction(ctx.agi);
  const taxable = positive(ctx.agi - deduction);
  return {
    name: 'Minnesota',
    tax: bracketTax(MN_2026.brackets, taxable),
    taxable,
    note:
      deduction < MN_2026.standardDeduction
        ? `Minnesota rate schedule after a standard deduction of ${money(deduction)} (reduced from ${money(MN_2026.standardDeduction)} because income is above ${money(MN_2026.limitStartAgi)}).`
        : `Minnesota rate schedule after the ${money(MN_2026.standardDeduction)} standard deduction.`,
    payroll: [
      {
        id: 'mn-paid-leave',
        label: 'MN Paid Leave',
        amount: Math.min(positive(ctx.ficaWages), MN_2026.paidLeaveWageCap) * MN_2026.paidLeaveRate,
        note: `Up to 0.44% of pay up to ${money(MN_2026.paidLeaveWageCap)}. Some employers pay it for you.`,
      },
    ],
  };
}

export function missouriFederalTaxDeduction(agi: number, federalTax: number): number {
  const step = MO_2026.federalTaxDeductionSteps.find((s) => agi <= s.upTo);
  const share = step ? step.share : 0;
  return Math.min(positive(federalTax) * share, MO_2026.federalTaxDeductionCap);
}

function missouri(ctx: Context): StateResult {
  const federalDeduction = missouriFederalTaxDeduction(ctx.agi, ctx.federalTax);
  const taxable = positive(ctx.agi - MO_2026.standardDeduction - federalDeduction);
  return {
    name: 'Missouri',
    tax: bracketTax(MO_2026.brackets, taxable),
    taxable,
    note:
      federalDeduction > 0
        ? `Missouri rate chart after the ${money(MO_2026.standardDeduction)} standard deduction and a ${money(federalDeduction)} deduction for federal income tax.`
        : `Missouri rate chart after the ${money(MO_2026.standardDeduction)} standard deduction.`,
    payroll: [],
  };
}

/** Oregon taxable income and tax, including the federal tax subtraction and exemption credit. */
export function oregonTax(agi: number, federalTax: number): { tax: number; taxable: number; subtraction: number; credit: number } {
  const step = OR_2026.federalTaxSubtractionSteps.find((s) => agi < s.below);
  const subtraction = Math.min(positive(federalTax), step ? step.max : 0);
  const taxable = positive(agi - OR_2026.standardDeduction - subtraction);
  const credit = agi <= OR_2026.exemptionCreditAgiLimit ? OR_2026.exemptionCredit : 0;
  return { tax: positive(bracketTax(OR_2026.brackets, taxable) - credit), taxable, subtraction, credit };
}

function oregon(ctx: Context): StateResult {
  const { tax, taxable, subtraction, credit } = oregonTax(ctx.agi, ctx.federalTax);
  const wages = positive(ctx.ficaWages);
  return {
    name: 'Oregon',
    tax,
    taxable,
    note: `Oregon rate chart after the ${money(OR_2026.standardDeduction)} standard deduction${subtraction > 0 ? ` and a ${money(subtraction)} subtraction for federal income tax` : ''}${credit > 0 ? `, less the ${money(credit)} exemption credit` : ''}. Oregon's 2026 figures are its own estimates; the final ones were not published.`,
    payroll: [
      {
        id: 'or-paid-leave',
        label: 'Paid Leave Oregon',
        amount: Math.min(wages, FEDERAL_AMOUNTS_IN_STATE_RULES_2026.socialSecurityWageBase) * OR_2026.paidLeaveRate,
        note: `0.6% of pay up to ${money(FEDERAL_AMOUNTS_IN_STATE_RULES_2026.socialSecurityWageBase)}.`,
      },
      {
        id: 'or-transit',
        label: 'OR statewide transit tax',
        amount: wages * OR_2026.transitRate,
        note: '0.1% of all pay.',
      },
      {
        id: 'or-wbf',
        label: "OR Workers' Benefit Fund",
        amount: wages > 0 ? OR_2026.workersBenefitPerHour * OR_2026.assumedHoursPerYear : 0,
        note: '0.9 cents for each hour worked, assuming 2,080 hours a year.',
      },
    ],
  };
}

function washington(ctx: Context): StateResult {
  const wages = positive(ctx.ficaWages);
  return noTax('Washington', [
    {
      id: 'wa-pfml',
      label: 'WA Paid Family and Medical Leave',
      amount:
        Math.min(wages, FEDERAL_AMOUNTS_IN_STATE_RULES_2026.socialSecurityWageBase) * WA_2026.pfmlTotalRate * WA_2026.pfmlEmployeeShare,
      note: `71.43% of the 1.13% premium, on pay up to ${money(FEDERAL_AMOUNTS_IN_STATE_RULES_2026.socialSecurityWageBase)}.`,
    },
    {
      id: 'wa-cares',
      label: 'WA Cares (long-term care)',
      amount: wages * WA_2026.waCaresRate,
      note: '0.58% of all pay, with no cap.',
    },
  ]);
}

const STATE_RULES: Record<StateId, (ctx: Context) => StateResult> = {
  ny: newYork,
  ca: california,
  il: illinois,
  tx: () => noTax('Texas'),
  ga: (ctx) => flatState('Georgia', ctx.agi, GA_2026.rate, GA_2026.standardDeduction, 'standard deduction'),
  dc: districtOfColumbia,
  fl: () => noTax('Florida'),
  pa: pennsylvania,
  az: (ctx) => flatState('Arizona', ctx.agi, AZ_2026.rate, AZ_2026.standardDeduction, 'standard deduction'),
  ma: massachusetts,
  mi: (ctx) => flatState('Michigan', ctx.agi, MI_2026.rate, MI_2026.exemption, 'personal exemption'),
  wa: washington,
  mn: minnesota,
  co: colorado,
  nc: (ctx) => flatState('North Carolina', ctx.agi, NC_2026.rate, NC_2026.standardDeduction, 'standard deduction'),
  md: maryland,
  mo: missouri,
  or: oregon,
  tn: () => noTax('Tennessee'),
};

/* ───────────────────────────── cities ───────────────────────────── */

interface LocalResult {
  name: string;
  tax: number;
  note: string;
}

export function newYorkCityTax(nyTaxable: number, agi: number): number {
  const schedule = bracketTax(NYC_2026.brackets, nyTaxable);
  let credit = 0;
  if (agi <= NYC_2026.schoolCreditFixedIncomeLimit) credit += NYC_2026.schoolCreditFixed;
  if (nyTaxable <= NYC_2026.schoolCreditIncomeLimit) {
    credit +=
      nyTaxable <= NYC_2026.schoolCreditBreak
        ? nyTaxable * NYC_2026.schoolCreditRateLow
        : NYC_2026.schoolCreditBaseAtBreak + (nyTaxable - NYC_2026.schoolCreditBreak) * NYC_2026.schoolCreditRateHigh;
  }
  return positive(schedule - credit);
}

const LOCAL_RULES: Record<LocalId, (ctx: Context, state: StateResult) => LocalResult> = {
  nyc: (ctx, state) => ({
    name: 'New York City',
    tax: newYorkCityTax(state.taxable, ctx.agi),
    note: 'New York City resident rate schedule on New York taxable income, less the school tax credit.',
  }),
  philadelphia: (ctx) => ({
    name: 'Philadelphia',
    tax: positive(ctx.agi) * PHILADELPHIA.rate,
    note: 'Wage Tax of 3.735% of pay for residents (rate from July 1, 2026).',
  }),
  detroit: (ctx) => ({
    name: 'Detroit',
    tax: positive(ctx.agi - DETROIT.exemption) * DETROIT.rate,
    note: `2.4% of income after a ${money(DETROIT.exemption)} exemption, for residents.`,
  }),
  denver: () => ({
    name: 'Denver',
    tax: DENVER.occupationalPrivilegeMonthly * 12,
    note: 'Occupational Privilege Tax: a flat $5.75 a month.',
  }),
  baltimore: (_ctx, state) => ({
    name: 'Baltimore City',
    tax: state.taxable * BALTIMORE_CITY.rate,
    note: 'Local income tax of 3.2% of Maryland taxable income.',
  }),
  portland: (ctx, state) => {
    const p = PORTLAND_2026;
    const metro = positive(state.taxable - p.metroThreshold) * p.metroRate;
    const preschool =
      positive(state.taxable - p.preschoolThreshold) * p.preschoolRate +
      positive(state.taxable - p.preschoolExtraThreshold) * p.preschoolExtraRate;
    const arts = ctx.agi > p.artsTaxIncomeThreshold ? p.artsTax : 0;
    return {
      name: 'Portland area',
      tax: metro + preschool + arts,
      note: `Metro tax of 1% on Oregon taxable income above ${money(p.metroThreshold)} (${money(metro)}), Multnomah County Preschool for All tax of 1.5% above ${money(p.preschoolThreshold)} and another 1.5% above ${money(p.preschoolExtraThreshold)} (${money(preschool)}), and the ${money(p.artsTax)} Portland Arts Tax.`,
    };
  },
  stlouis: (ctx) => ({
    name: 'St. Louis',
    tax: positive(ctx.agi) * ST_LOUIS.rate,
    note: 'Earnings tax of 1% of pay.',
  }),
};

/* ───────────────────────────── entry point ───────────────────────────── */

export function computeTax(input: TaxInput): TaxBreakdown {
  const metro = getMetro(input.metroId);
  const agi = positive(input.incomeWages);
  const ficaWages = positive(input.ficaWages);

  const excluded = Math.min(positive(input.federalExclusion ?? 0), agi, ficaWages);
  const federal = federalIncomeTax(agi - excluded);
  const fica = ficaTax(ficaWages - excluded);
  const ctx: Context = {
    agi,
    ficaWages,
    federalTax: federal.tax,
    ficaPaid: fica.socialSecurity + fica.medicare,
  };
  const state = STATE_RULES[metro.state](ctx);
  const local = metro.local ? LOCAL_RULES[metro.local](ctx, state) : null;
  const statePayroll = state.payroll.reduce((a, p) => a + p.amount, 0);

  const lines: TaxLine[] = [
    {
      id: 'federal',
      label: 'Federal income tax',
      amount: federal.tax,
      note: `2027 single-filer brackets on ${money(federal.taxable)} of taxable income (after the ${money(FEDERAL_2027.standardDeduction)} standard deduction). Top rate reached: ${pctText(marginalRate(FEDERAL_2027.brackets, federal.taxable))}.${excluded > 0 ? ` A pre-tax commuter benefit of ${money(excluded)} is left out of federal income tax, Social Security and Medicare (IRS Publication 15-B), but not out of state or city tax.` : ''}`,
    },
    {
      id: 'social-security',
      label: 'Social Security',
      amount: fica.socialSecurity,
      note: `6.2% of pay up to ${money(FICA_2027.socialSecurityWageBase)}.`,
    },
    {
      id: 'medicare',
      label: 'Medicare',
      amount: fica.medicare,
      note: '1.45% of all pay, plus 0.9% on pay above $200,000.',
    },
    {
      id: 'state',
      label: `${state.name} income tax`,
      amount: state.tax,
      note: state.note,
    },
  ];
  if (local) {
    lines.push({ id: 'local', label: `${local.name} tax`, amount: local.tax, note: local.note });
  }
  for (const item of state.payroll) {
    lines.push({ id: item.id, label: item.label, amount: item.amount, note: item.note });
  }

  const localTax = local ? local.tax : 0;
  return {
    federalIncome: federal.tax,
    socialSecurity: fica.socialSecurity,
    medicare: fica.medicare,
    stateIncome: state.tax,
    localIncome: localTax,
    statePayroll,
    total: federal.tax + fica.socialSecurity + fica.medicare + state.tax + localTax + statePayroll,
    lines,
  };
}
