import { blankEquity, blankOffer } from './defaults';
import type { Equity, Offer } from './types';

/**
 * The Offers form shows the essentials (company, city, base, bonus, sign-on, stock) and keeps
 * everything else in closed sections. This file says which fields each section holds, and how
 * many of them differ from their starting value, so a closed section can say "2 of 5 filled".
 */
export type SectionKey = 'equity' | 'cash' | 'benefits' | 'time' | 'market';

export interface Section {
  key: SectionKey;
  title: string;
  /** Fields that count towards "N of M filled". */
  offer: (keyof Offer)[];
  equity: (keyof Equity)[];
  /** Fields that only matter once another field is set (not counted). */
  dependents: (keyof Offer)[];
}

export const SECTIONS: readonly Section[] = [
  {
    key: 'equity',
    title: 'Stock details',
    offer: [],
    equity: ['liquid', 'vestYears', 'cliffMonths', 'frequency', 'yearPercents', 'refresherValue'],
    // The startup what-if only shows for stock you cannot sell yet; its examples are not counted.
    dependents: ['exitRounds', 'exitDilutionPct', 'exitYears'],
  },
  {
    key: 'cash',
    title: 'Deadline, raises and repayment',
    offer: ['deadline', 'signOnYear2', 'relocation', 'raisePct', 'repayMonths'],
    equity: [],
    dependents: ['repayMode', 'relocationRepays'],
  },
  {
    key: 'benefits',
    title: '401(k) and benefits',
    offer: ['matchRatePct', 'matchVesting', 'healthPremiumMonthly', 'employerHsaAnnual', 'esppDiscountPct', 'otherBenefitsAnnual'],
    equity: [],
    dependents: ['matchLimitPct', 'matchVestYears', 'esppContributionPct'],
  },
  {
    key: 'time',
    title: 'Your time, rent and commute',
    offer: ['workMode', 'hoursPerWeek', 'ptoDays', 'paidHolidays', 'rentMonthly', 'commuteMinutesDaily', 'commuteCostMonthly', 'commuterPretaxMonthly'],
    equity: [],
    dependents: ['officeDaysPerWeek'],
  },
  {
    key: 'market',
    title: 'Market check',
    offer: ['marketBase', 'marketSource'],
    equity: [],
    dependents: [],
  },
];

const BLANK = blankOffer('blank');
const BLANK_EQUITY = blankEquity();
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function filledCount(offer: Offer, key: SectionKey): { filled: number; total: number } {
  const s = SECTIONS.find((x) => x.key === key);
  if (!s) return { filled: 0, total: 0 };
  const filled =
    s.offer.filter((k) => !same(offer[k], BLANK[k])).length + s.equity.filter((k) => !same(offer.equity[k], BLANK_EQUITY[k])).length;
  return { filled, total: s.offer.length + s.equity.length };
}

/** Letter-reader keys (see LetterImport) that live outside the essentials, by section. */
const LETTER_SECTION: Record<string, SectionKey> = {
  vestYears: 'equity',
  cliffMonths: 'equity',
  frequency: 'equity',
  yearPercents: 'equity',
  refresherValue: 'equity',
  deadline: 'cash',
  signOnYear2: 'cash',
  relocation: 'cash',
  repayMonths: 'cash',
  match: 'benefits',
  ptoDays: 'time',
  workMode: 'time',
};

/** The sections holding values the letter reader just filled, in form order. */
export function sectionsForLetter(keys: string[]): SectionKey[] {
  const hit = new Set(keys.map((k) => LETTER_SECTION[k]).filter((k): k is SectionKey => k !== undefined));
  return SECTIONS.map((s) => s.key).filter((k) => hit.has(k));
}
