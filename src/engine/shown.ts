import { getMetro } from '../data/metros';
import { cashFlow } from './plan';
import type { CashYear } from './plan';
import { dollars } from './format';
import type { LensKey, PeriodKey, Row } from './summary';
import { metric } from './summary';
import type { Offer, OfferResult, ScenarioKey, TaxLine, YearResult } from './types';

/**
 * Figures as the page shows them: whole dollars that always add up.
 *
 * The engine works in cents. Rounding a difference on its own can miss the difference of two
 * rounded totals by a dollar ($130,643 less $127,592 is $3,051, not $3,050). So totals are
 * rounded first, and every gap, step and part is taken from the rounded totals.
 */

/** Whole-dollar parts that add up to the rounded total: largest remainders get the spare dollars. */
export function splitDollars(parts: number[], total: number): number[] {
  const out = parts.map((p) => Math.floor(p));
  let spare = dollars(total) - out.reduce((a, b) => a + b, 0);
  const order = parts
    .map((p, i) => ({ i, rest: p - Math.floor(p), size: Math.abs(p) }))
    .filter((x) => x.size > 0)
    .sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (let k = 0; order.length > 0 && spare !== 0; k += 1) {
    const step = Math.sign(spare);
    // Dollars to take back come off the smallest remainders first.
    const at = order[step > 0 ? k % order.length : order.length - 1 - (k % order.length)]!.i;
    out[at]! += step;
    spare -= step;
  }
  return out;
}

/* ───────────── From the offer letter to what it is worth, line by line ───────────── */

export interface BridgePart {
  label: string;
  /** Signed: what this adds to or takes from the pay on paper. */
  amount: number;
}
export interface BridgeStep extends BridgePart {
  key: 'tax' | 'aside' | 'prices' | 'spending';
  parts: BridgePart[];
}
export interface Bridge {
  /** Total compensation as the letter adds it up. */
  paper: number;
  steps: BridgeStep[];
  /** paper plus every step: the same figure as the ranked total on this measure. */
  worth: number;
}

export const WORTH_LABEL: Record<LensKey, string> = {
  paper: 'What it is worth',
  power: 'What it is worth',
  afterTax: 'What you take home',
  left: 'What is left over',
};

/** On paper has nothing to take off, so its breakdown runs on to cost of living. */
export function bridge(row: Row, lens: LensKey, period: PeriodKey, scenario: ScenarioKey): Bridge {
  const result = row.results[scenario];
  const end: LensKey = lens === 'paper' ? 'power' : lens;
  const paper = dollars(metric(result, 'paper', period));
  const takeHome = dollars(metric(result, 'afterTax', period));
  const worth = dollars(metric(result, end, period));

  const years = period === 'avg' ? result.years : result.years.slice(Number(period.slice(1)) - 1, Number(period.slice(1)));
  const mean = (pick: (y: YearResult) => number) => years.reduce((a, y) => a + pick(y), 0) / years.length;

  const asideRaw = [
    { label: 'Stock you cannot sell yet', v: mean((y) => y.illiquidEquity) },
    { label: '401(k) match', v: mean((y) => y.match) },
    { label: 'Employer HSA money', v: mean((y) => y.hsa) },
    { label: 'Other benefits', v: mean((y) => y.otherBenefits) },
    { label: 'Health insurance you pay', v: mean((y) => y.healthPremium) },
  ].filter((p) => p.v > 0);
  const taxTotal = asideRaw.length ? dollars(mean((y) => y.tax.total)) : paper - takeHome;
  const taxRaw = [
    { label: 'Federal income tax', v: mean((y) => y.tax.federalIncome) },
    { label: 'Social Security and Medicare', v: mean((y) => y.tax.socialSecurity + y.tax.medicare) },
    { label: 'State and city', v: mean((y) => y.tax.stateIncome + y.tax.localIncome + y.tax.statePayroll) },
  ].filter((p) => p.v > 0);
  const asideTotal = paper - taxTotal - takeHome;
  const minus = (raw: { label: string; v: number }[], total: number): BridgePart[] => {
    const split = splitDollars(raw.map((p) => p.v), total);
    return raw.map((p, i) => ({ label: p.label, amount: 0 - split[i]! }));
  };

  const steps: BridgeStep[] = [
    { key: 'tax', label: 'Taxes', amount: 0 - taxTotal, parts: minus(taxRaw, taxTotal) },
    { key: 'aside', label: 'Not paid in cash, and health plan', amount: 0 - asideTotal, parts: minus(asideRaw, asideTotal) },
  ];
  if (end === 'power') steps.push({ key: 'prices', label: 'City prices', amount: worth - takeHome, parts: [] });
  if (end === 'left') steps.push({ key: 'spending', label: 'Your spending, at city prices', amount: worth - takeHome, parts: [] });
  return { paper, steps, worth };
}

/** "Prices in Seattle are 8.1% above the US average." */
export function priceNote(offer: Offer): string {
  const metro = getMetro(offer.metroId);
  const off = metro.rpp - 100;
  return `Prices in ${cityName(metro.name)} are ${Math.abs(off).toFixed(1)}% ${off >= 0 ? 'above' : 'below'} the US average.`;
}

/** "San Francisco" from "San Francisco, CA". */
export const cityName = (metroName: string): string => metroName.split(',')[0] as string;

/* ───────────── Tables that show a sum ───────────── */

/** Cash kept after tax and rent, in whole dollars whose rows and running total add up as shown. */
export function cashShown(result: OfferResult, offer: Offer): CashYear[] {
  let cumulative = 0;
  return cashFlow(result, offer).map((y) => {
    const afterTax = dollars(y.afterTax);
    const rent = dollars(y.rent);
    cumulative += afterTax - rent;
    return { year: y.year, afterTax, rent, kept: afterTax - rent, cumulative };
  });
}

/** The four parts of a year's total compensation, adding up to the total shown. */
export function yearParts(y: YearResult): { key: 'base' | 'cash' | 'equity' | 'benefits'; amount: number }[] {
  const keys = ['base', 'cash', 'equity', 'benefits'] as const;
  const raw = [y.base, y.bonus + y.signOn + y.relocation, y.equity, y.match + y.hsa + y.esppGain + y.otherBenefits];
  const split = splitDollars(raw, y.totalComp);
  return keys.map((key, i) => ({ key, amount: split[i]! }));
}

export interface TaxShown {
  /** Pay the tax is worked out on. */
  taxable: number;
  lines: TaxLine[];
  federal: number;
  payroll: number;
  state: number;
  afterTax: number;
}

/** One year's tax table: taxable pay, less every line, is the after-tax pay shown everywhere else. */
export function taxShown(y: YearResult): TaxShown {
  const split = splitDollars(y.tax.lines.map((l) => l.amount), y.tax.total);
  const lines = y.tax.lines.map((l, i) => ({ ...l, amount: split[i]! }));
  const total = split.reduce((a, b) => a + b, 0);
  const of = (...ids: string[]) => lines.filter((l) => ids.includes(l.id)).reduce((a, l) => a + l.amount, 0);
  const federal = of('federal');
  const payroll = of('social-security', 'medicare');
  const afterTax = dollars(y.afterTax);
  return { taxable: afterTax + total, lines, federal, payroll, state: total - federal - payroll, afterTax };
}
