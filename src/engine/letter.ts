import { METROS } from '../data/metros';
import { dateLabel } from './format';
import { COUNT, STATES, addDays, amounts, amountsAfter, amountsAt, datesAt, emailMessages, money, readLines, wordOrNumber, writtenOn } from './letter-text';
import type { Amount, DateFound, Line } from './letter-text';
import type { Equity, Offer, VestFrequency } from './types';

export { findDate } from './letter-text';

/**
 * Reads pasted offer-letter text on your device and picks out the numbers it can
 * recognise. Plain pattern matching: nothing is sent anywhere, and nothing is kept
 * after the fields are filled. Every value found is shown for you to check first.
 *
 * The rule that matters most: never fill in a wrong value with confidence. When a sentence
 * can be read two ways, the field stays empty and a note says why.
 */

export interface LetterFind {
  /** Which field this fills. */
  key: string;
  label: string;
  /** The value as it will be shown and filled. */
  display: string;
  /** The words in the letter it came from, shortened. */
  quote: string;
}

export interface LetterResult {
  offer: Partial<Offer>;
  equity: Partial<Equity>;
  finds: LetterFind[];
  /** Things the reader saw but could not turn into a field (for example a share count with no price). */
  notes: string[];
  /** The letter talks about stock, whether or not a figure could be read. */
  stockNamed: boolean;
  /** The letter talks about paying the sign-on back, whether or not the terms could be read. */
  repayNamed: boolean;
  /** The letter offers help with moving, whether or not an amount could be read. */
  relocationNamed: boolean;
}

/** Which offer and equity fields each found value fills. */
export const OFFER_KEYS: Record<string, (keyof Offer)[]> = {
  base: ['base'],
  bonusPct: ['bonusPct'],
  signOn: ['signOn'],
  signOnYear2: ['signOnYear2'],
  relocation: ['relocation'],
  repayMonths: ['repayMonths', 'repayMode', 'relocationRepays'],
  match: ['matchRatePct', 'matchLimitPct'],
  ptoDays: ['ptoDays'],
  startDate: ['startDate'],
  deadline: ['deadline'],
  workMode: ['workMode'],
  role: ['role'],
  company: ['company'],
  metroId: ['metroId'],
};
export const EQUITY_KEYS: Record<string, (keyof Equity)[]> = {
  grantValue: ['kind', 'grantValue'],
  optionCount: ['kind', 'optionCount', 'liquid'],
  strikePrice: ['strikePrice'],
  refresherValue: ['refresherValue'],
  vestYears: ['vestYears'],
  cliffMonths: ['cliffMonths'],
  frequency: ['frequency'],
  yearPercents: ['yearPercents'],
};

/** The order the values are shown in: who and where, then pay, then terms. */
const ORDER = ['company', 'role', 'metroId', 'workMode', 'startDate', 'deadline', 'base', 'bonusPct', 'signOn', 'signOnYear2', 'repayMonths', 'relocation', ...Object.keys(EQUITY_KEYS), 'match', 'ptoDays'];

export function pick<T extends object>(source: Partial<T>, keys: (keyof T)[]): Partial<T> {
  const out: Partial<T> = {};
  for (const k of keys) if (source[k] !== undefined) out[k] = source[k];
  return out;
}

// ---------------------------------------------------------------- Words

/** "Sign one copy" and "sign on or before May 1" are not about a bonus. */
const SIGN_ON = /\bsign(?:ing)?[- ]?on\b(?! (?:or before|the|this|or by|behalf|your|page|or about))|signing (?:bonus|payments?|incentive|award)|^signing:|(?:hiring|joining|new[- ]hire|welcome) (?:bonus|incentive|payment|award)|one[- ]?time (?:cash )?bonus/i;
/** "Signing this letter" is not a signing bonus. */
const ABOUT_SIGN_ON = /bonus|(?:joining|welcome) (?:payment|award)|\bsign[- ]?on\b|signing (?:payment|incentive|award)|hiring incentive/i;
const RELOCATION = /relocat(?:ion|e|ing)\b|moving (?:expenses?|allowance|stipend|costs?|payment|package)|\bmove package|\bcosts? of (?:your |the )?(?:move|moving)\b/i;
/** "You will not be required to repay it", "no obligation to repay": nothing is owed. */
const NO_REPAY = /(?:\bnot|\bnever|n't)(?: (?:be|have|need|required|obligated|obliged|asked|expected|to))* (?:repa(?:y|id)|pay back|return|reimburse)|\bno (?:obligation|requirement|duty|need) to (?:repay|pay back|return|reimburse)|\bnothing to (?:repay|pay back)/i;
/** You owe less for each month worked, however the letter puts it. */
const PRORATED = /pro[- ]?rat|\bproportion|\b1\/\d{1,2}\b|for each (?:full |completed? )*month|sliding scale|\bone[- ](?:twelfth|eighteenth|twenty-fourth)\b|\b(?:unearned|unserved) (?:portion|share|part)|equal monthly (?:amounts|parts|portions)/i;
/** The new hire pays the company. "We will reimburse your moving costs" is the other way round. */
const REPAY =
  /repa(?:y|id)|pay (?:it |this |that |us |them )?back|(?<!sign\w* and )\breturn (?:the|all|any|your sign\S*|a pro-?\S*|part|some)\b|\brefundable\b|\b(?:ask|expect)\b[^.]{0,40}\b(?:it|money|bonus|payment|sign-on)\b[^.]{0,15}\bback\b|\bcomes? out of your\b|returned to (?:us|the company|the firm)|\bowes? (?:us |the company |back )?(?:the )?(?:unearned|unserved|remaining|balance)|reimburse (?:the \w+|us)\b|\byou(?:'ll)?(?: (?:will|must|shall|would|agree|need|have|are|be|required|obligated|to))* reimburse/i;
/** Money other than the sign-on that a letter may ask back. */
const OTHER_DEBT = /relocation|moving (?:expenses|allowance|stipend|costs)|for the move\b|tuition|training|education|visa|immigration|equipment/i;
/** A repayment clause in any words, for saying that there is one. */
const REPAY_WORDS = /repa(?:y|id)|pa(?:y|id) (?:it |us )?back|claw(?:ed)?[- ]?back|(?:must|shall|will|to) be returned|\brefundable\b|\b(?:ask|expect)\b[^.]{0,40}\b(?:it|money|bonus|payment|sign-on)\b[^.]{0,15}\bback\b|\bcomes? out of your (?:last|final)|\bowes? (?:us |the company )?(?:the )?un(?:earned|served)/i;
/** "The sign-on (but not the moving costs) must be repaid." */
const MOVE_IS_YOURS = /\bnot (?:the |your )?(?:relocation|moving)/i;
/** Pay that is not the sign-on, so its figures are not read as a second sign-on payment. */
const OTHER_PAY = /relocation|moving (?:expenses|allowance|stipend|costs|payment)|\bRSUs?\b|restricted stock|stock (?:units|grant|award|options?)|equity|annual (?:performance )?bonus|base salary/i;
const REFRESHER = /refresh|annual (?:equity|stock) (?:grant|award)|each year[^.]*grant/i;
const EQUITY =
  /\bRSUs?\b|restricted (?:stock|shares)|stock units|equity (?:grant|award|of|worth|valued)|stock (?:grant|award|worth|valued)|stock options?|options? to (?:purchase|buy|acquire)|shares of|\d[\d,]* shares|^(?:equity|stock)\b[^.$]{0,20}:/i;
/** Pay above some level that turns into shares is not a grant to you now. */
const DEFERRAL = /\bdeferr(?:al|ed)\b|\bawards? over (?:\$|USD)|\b(?:exceed|above|in excess of)\b[^.]*(?:\$|USD)/i;
const VEST = /\bvest(?:s|ed|ing)?\b/i;
const BONUS = /bonus|incentive|variable (?:pay|compensation)|(?:profit|gain|success)[- ]?shar|(?:annual|performance) award/i;
const BASE = /base salary|annual salary|base (?:pay|compensation)|annual(?:ized)? base|salary of|salary will be|(?:your|regular|starting) salary|salary rate|annual rate|per annum|gross salary|^(?:(?:your|annual|new|regular|starting) )?(?:base|salary|pay|compensation)\b[^:$]{0,20}:/i;
const HOURLY = /per hour|an hour|hourly|\/ ?(?:hr|hour)\b|(?:each|every) hour/i;
/** "$80,000 to $95,000", "between $80,000 and $95,000": a range, not this offer's figure. */
const PAY_RANGE = /(?:\$|USD)\s?[\d,.]+\s?k?\s*(?:to|-|–|—)\s*(?:(?:\$|USD)\s?\d|\d{2,3}(?:,\d{3}|\s?k\b))|between (?:\$|USD)\s?[\d,.]+\s?k? and /i;
/** "10% to 15%", "between 5% and 10%". */
const PCT_RANGE = /\d\s?%?\s*(?:to|-|–|—)\s*\d[\d.]*\s?%|between \d[\d.]*\s?% and \d|\b(?:nothing|zero) to \d/i;
/** The figure is a ceiling: "up to $5,000", "a maximum of 15%". */
const UP_TO = /\b(?:up to|maximum(?: of)?|not to exceed|no more than) (?:an? (?:maximum|total) of )?(?:\$|USD|\d)/i;
/** Words just before a figure that make it a benchmark or a limit, not your salary. */
const NOT_YOURS = /(?:median|market|midpoint|averages?|insurance|coverage|not above|up to|maximum)\b[^.;,$]*(?:, )?$|(?:rising|increasing|going up) to\s*$/i;
/** Salaries in a letter that are not the one offered. */
const OTHER_SALARY = /\bseverance\b|\blife (?:insurance|cover)|\btimes (?:your )?(?:annual |base )*(?:salary|pay)\b|weeks of base|\b(?:current|previous|former|prior|present) (?:base |annual )?(?:salary|pay)\b|\b(?:he|she|they) (?:earn|make)s?\b/i;
/** Salary, bonus and stock added together. */
const TOTAL_PAY = /\btotal (?:\w+ )?(?:comp|pay|cash|reward|earning)|\bpackage\b|\bOTE\b|\bon-target\b|compensation is [^.]*\bincluding\b/i;
const VACATION = /\bvacation\b|\bPTO\b|paid time off|total time off|annual leave|\bleave days\b|\bdays'? (?:of )?holiday\b(?!s| (?:shut|clos))/i;
/** The older offer, repeated in a letter that replaces it. */
const SUPERSEDED = /\b(?:which|that) (?:had )?offered\b|\boriginally\b|\bwithdrawn and\b|\bno longer appl|\b(?:earlier|previous|original|first) (?:offer|letter)\b[^.]*(?:\$|\d{4})/i;
const RETIREMENT = /401\s?\(?k\)?|403\s?\(?b\)?|retirement|savings plan/i;
const DENIED = /\b(?:no|not|without|none|never|neither)\b|n't\b|in (?:place|lieu) of|instead of/i;

// ---------------------------------------------------------------- What has been read so far

class Draft {
  offer: Partial<Offer> = {};
  equity: Partial<Equity> = {};
  finds: LetterFind[] = [];
  notes: string[] = [];
  stockNamed = false;
  repayNamed = false;
  relocationNamed = false;
  /** Dates and salaries are chosen at the end, when every candidate is known. */
  bases: { v: number; s: string; named: boolean }[] = [];
  starts: { date: DateFound; s: string; labelled: boolean }[] = [];
  deadlines: { date: DateFound; s: string }[] = [];
  /** "You have ten days to decide": a deadline that cannot be turned into a date. */
  answerWithin = '';
  /** Money with no box on the form, such as a stipend. */
  extras: string[] = [];

  add(key: string, label: string, display: string, said: string) {
    if (!this.finds.some((f) => f.key === key)) this.finds.push({ key, label, display, quote: quote(said) });
  }

  has(key: string) {
    return this.finds.some((f) => f.key === key);
  }

  /** A note is the reader's own words; the letter's are always quoted inside ("..."). */
  note(text: string) {
    if (!this.notes.includes(text)) this.notes.push(text);
  }
}

function quote(sentence: string): string {
  return sentence.length > 140 ? `${sentence.slice(0, 137)}...` : sentence;
}

/** A sentence that names its own kind of pay is not about the heading above it. */
const OWN_TOPIC = /relocat|moving|sign[- ]?on|signing|bonus|salary|\bstock\b|\bRSU|vacation|\bPTO\b|401/i;

/** The sentence, with its heading in front when only the heading names the topic. '' when neither does. */
function about(topic: RegExp, { s, head }: Line, heading = topic): string {
  return topic.test(s) ? s : heading.test(head) && !OWN_TOPIC.test(s) ? `${head}: ${s}` : '';
}

// ---------------------------------------------------------------- Salary

const PERIODS: [RegExp, string, number][] = [
  [/^(?:hour|hr)/i, 'hour', 0],
  [/^(?:semi-?month|half[- ]month)|^twice (?:a|per|each) month/i, 'half month', 24],
  [/^(?:bi-?week|two weeks|2 weeks|other (?:week|friday|thursday))/i, 'two weeks', 26],
  [/^month/i, 'month', 12],
  [/^week/i, 'week', 52],
];
const PERIOD_AFTER = /^\s*(?:USD\s*)?,?\s*(?:(?:is |will be )?(?:paid|payable) )?(?:(?:per|for each|each|every|an|a|\/)\s*)?((?:semi-?|bi-?)?(?:month|week)(?:ly)?|half[- ]month|twice (?:a|per|each) month|two weeks|2 weeks|other (?:week|friday|thursday)|hour(?:ly)?|hr)\b/i;
const PERIOD_BEFORE = /\b((?:semi-?|bi-?)?(?:month|week)ly|hourly) (?:base |gross |starting )?(?:salary|pay|wages?|rate|compensation)\b[^$\d.]{0,40}$/i;
const ONE_OFF_RATE = /overtime|on-?call|premium|per diem|parking|stipend|allowance|insurance|draw\b|benefit|differential|contract rate|bill rate|relocation|sign[- ]?on|housing|bonus|commission|subsid|\brent\b|reimburs/i;

/** "$90,000, paid every two weeks" says when a year's pay arrives, not how much each time. */
const isSchedule = (a: Amount, after: string) => a.v >= 15_000 && /^\s*(?:USD\s*)?(?:,|\(|(?:is |will be )?(?:paid|payable)\b)/i.test(after);

/** Pay given by the hour, the month or the paycheck, and what it comes to in a year. */
function periodPay(s: string, hoursPerWeek: number): { exact: number; unit: string; yearly: number } | null {
  if (ONE_OFF_RATE.test(s) || !/salary|\bpa(?:y|id)\b|wage|rate|compensation/i.test(s)) return null;
  for (const a of amountsAt(s)) {
    const word = PERIOD_AFTER.exec(s.slice(a.end))?.[1] ?? PERIOD_BEFORE.exec(s.slice(0, a.i))?.[1];
    const period = PERIODS.find(([p]) => p.test(word ?? ''));
    if (!period || isSchedule(a, s.slice(a.end))) continue;
    const perYear = period[2] || hoursPerWeek * 52;
    return { exact: a.exact, unit: period[1], yearly: Math.round(a.exact * perYear) };
  }
  return null;
}

/** One paycheck, not a year: "monthly installments of $16,667", "$20,000 per month". */
function isPaycheck(s: string, a: Amount): boolean {
  const after = s.slice(a.end);
  return /installments? of\s*$/i.test(s.slice(0, a.i)) || (PERIOD_AFTER.test(after) && !isSchedule(a, after));
}

/** "You'll be paid $82,000 a year", with no word such as salary. */
const YEARLY_AFTER = /^\s*(?:USD\s*)?,?\s*(?:\/|per |an? |each )?\s*(?:yr|year|annum|annual(?:ly|ized)?)\b/i;
const PAID = /\b(?:pay you|be paid|are paid|earn|salary|wage|pay:)/i;

function readBase(d: Draft, line: Line) {
  const { s } = line;
  if (OTHER_SALARY.test(s) || (TOTAL_PAY.test(s) && !/\bbase\b/i.test(s))) return;
  // "10% of your base salary, or about $15,000" is about the bonus.
  const pay = about(BASE, line).replace(/%\s+of\s+(?:your\s+|the\s+)?(?:annual(?:ized)?\s+|current\s+|gross\s+)*(?:base (?:salary|pay)|salary)\b(?!\s+of\b)/gi, '%');
  if (BASE.test(pay)) {
    // The first yearly figure right after the salary words: not a bonus or grant elsewhere in the
    // sentence, and not a later raise ("rising to $105,000 after a year").
    const others = amountsAt(pay).filter((a) => isPaycheck(pay, a) || NOT_YOURS.test(pay.slice(Math.max(0, a.i - 40), a.i))).map((a) => a.v);
    const yearly = amountsAfter(pay, BASE, 15_000, 2_000_000).filter((v) => !others.includes(v))[0];
    if (/\bfrom (?:\$|USD)[^$]*\bto (?:\$|USD)/i.test(pay)) {
      d.note(`The letter changes the salary from one figure to another ("${quote(s)}"). Enter the yearly base that applies to you.`);
    } else if (PAY_RANGE.test(pay)) {
      d.note(`The letter gives a range for the salary, not one figure ("${quote(s)}"). Enter the yearly base yourself.`);
    } else if (yearly !== undefined) {
      d.bases.push({ v: yearly, s: pay, named: true });
      if (/full[- ]?time equivalent|\bFTE\b/i.test(s) || (/pro[- ]?rat/i.test(s) && /hours|part[- ]time|\bactual/i.test(s))) {
        d.note(`The salary is for full-time work and yours is prorated ("${quote(s)}"). Enter what you will be paid in a year.`);
      }
      if (/\b(?:if|when|once|upon|after)\b[^.]*\bconver(?:t|sion)/i.test(s)) {
        d.note(`This salary starts only if you are converted to a regular employee ("${quote(s)}"). Until then the contract rate applies.`);
      }
    }
    return;
  }
  if (!PAID.test(s) || PAY_RANGE.test(s) || /\b(?:when|once|if) we\b|tuition|insurance|bonus|stipend|incentive|allowance|commission|benefit|draw\b/i.test(s)) return;
  const a = amountsAt(s).find((x) => x.v >= 15_000 && x.v <= 2_000_000 && YEARLY_AFTER.test(s.slice(x.end)));
  if (a && !NOT_YOURS.test(s.slice(Math.max(0, a.i - 40), a.i))) d.bases.push({ v: a.v, s, named: false });
}

/** A job for part of a year. A past internship ("after your internship with us") does not make it one. */
const SHORT_JOB = /\b(?:position|role|title)\b[^.]{0,60}\bintern\b|\b(?:summer|fall|winter|spring|\d+-week) (?:20\d\d )?intern(?:ship)?\b|\binternship (?:offer|position|period|program|dates?|will|begins|runs|lasts)\b|\bco-?op (?:position|role|term|program)|\b(?:temporary|seasonal|fixed[- ]term) (?:position|employee|employment|assignment|role|job)/i;
/** Any hint of one: enough to leave a year's pay for you to work out. */
const MAYBE_SHORT = /\bintern(?:ship)?s?\b|\bco-?op\b|\btemporary\b|\bseasonal\b|\bfixed[- ]term\b|\bcontract (?:position|role|assignment|job)|\bacademic year\b|\bfor (?:\d{1,2}|six|eight|nine|ten|twelve) (?:weeks|months)\b|\bschool year\b|\b(?:\d{1,2}|six|eight|nine|ten|twelve)[- ](?:week|month)s? (?:program|assignment|contract|term|appointment|position)/i;
const STEADY_JOB = /\bfull[- ]?time\b|\bregular (?:employee|employment|position)|\bpermanent\b|\bsalaried\b|(?<!non-)\bexempt\b/i;

function settleBase(d: Draft, lines: Line[], whole: string) {
  // A figure called a salary counts before one that is only "paid".
  const first = d.bases.find((b) => b.named) ?? d.bases[0];
  if (first) {
    // Two different salaries, each said to be yours: which one is right is not for the reader to guess.
    const mine = d.bases.filter((b) => /\byour\b[^.]*\b(?:salary|pay|compensation)\b|^[^.$]{0,30}(?:salary|pay)[^.$]{0,15}:/i.test(b.s) && !/increas|rais|rising|promot|\bafter\b|\bonce\b|\blevel\b|conver|\bif\b/i.test(b.s));
    const rival = mine.find((b) => b.v !== first.v);
    if (rival && mine.some((b) => b.v === first.v)) {
      d.note(`The letter gives more than one salary: ${money(first.v)} ("${quote(first.s)}") and ${money(rival.v)} ("${quote(rival.s)}"). Enter the yearly base yourself.`);
      return;
    }
    d.offer.base = first.v;
    d.add('base', 'Base salary', `${money(first.v)} a year`, first.s);
    if (SHORT_JOB.test(whole) && !/conver/i.test(first.s)) d.note(`This looks like a job for part of a year. The salary is a yearly figure ("${quote(first.s)}"), so you would be paid less than that.`);
    return;
  }
  const week = /\b(\d{2}(?:\.\d+)?)(?:-| )hours?(?: per| a| each|\/)?(?: |-)?(?:work ?)?week|\b(\d{2}(?:\.\d+)?) (?:hours )?(?:per|a|each) week/i.exec(whole);
  const hours = Number(week?.[1] ?? week?.[2] ?? 40);
  const isYours = (s: string) => /\byou(?:r|'ll|'d)?\b[^.$]*\b(?:salary|pay|paid|wages?|earn|rate|compensation)\b|^[^.$:]{0,25}\b(?:salary|pay)\b[^.$:]{0,15}:/i.test(s);
  const quoted = lines.flatMap((line) => {
    const p = periodPay(about(BASE, line) || line.s, hours);
    return p && p.yearly >= 5_000 ? [{ s: line.s, ...p }] : [];
  });
  // Your own pay counts before anyone else's in the letter.
  const pay = quoted.find((q) => isYours(q.s)) ?? quoted[0];
  if (pay && pay.unit !== 'hour' && isYours(pay.s) && !MAYBE_SHORT.test(whole) && STEADY_JOB.test(whole) && !OTHER_SALARY.test(pay.s) && !PAY_RANGE.test(pay.s)) {
    d.offer.base = pay.yearly;
    d.add('base', 'Base salary', `${money(pay.yearly)} a year`, pay.s);
    d.note(`The yearly salary was worked out from ${money(pay.exact)} for each ${pay.unit} ("${quote(pay.s)}"). Check it with the recruiter.`);
    return;
  }
  if (pay) {
    const over = pay.unit === 'hour' ? `52 weeks of ${hours} hours` : '12 months';
    const what = SHORT_JOB.test(whole) ? 'This looks like a job for part of a year, so you would be paid less than that.' : 'Enter the yearly base yourself.';
    d.note(`Pay is quoted for each ${pay.unit}: ${money(pay.exact)}, which comes to ${money(pay.yearly)} over ${over} ("${quote(pay.s)}"). ${what}`);
    return;
  }
  // Pay by the hour or the paycheck, in words the reader could not turn into a figure.
  const vague = lines.find(({ s }) => BASE.test(s) && (HOURLY.test(s) || /bi-?weekly|semi-?monthly|per pay period|per month|monthly salary/i.test(s)) && amounts(s).length);
  if (vague) d.note(`Pay is quoted per hour or per pay period ("${quote(vague.s)}"). Enter the yearly base yourself.`);
}

// ---------------------------------------------------------------- Sign-on bonus and repaying it

function readSignOn(d: Draft, line: Line, next: string) {
  const s = SIGN_ON.test(line.s) ? line.s : SIGN_ON.test(line.head) && !OTHER_PAY.test(line.s) && !BONUS.test(line.s) ? `${line.head}: ${line.s}` : line.s;
  const { offer } = d;
  const debt = owedPart(s);
  const owes = REPAY.test(debt);
  const none = /(?:in place of|in lieu of|instead of|\bno|not (?:include|offer|eligible for))\s+(?:an?\s+|any\s+|the\s+)?(?:one[- ]time\s+)?(?:sign|hiring|joining)/i.test(s);
  const secondOnly = /\bsecond (?:sign|signing|one[- ]time)/i.test(s) && !/\bfirst (?:sign|signing|one[- ]time)/i.test(s) && amounts(s).length === 1;
  if (offer.signOn === undefined && SIGN_ON.test(s) && !none && !secondOnly && amounts(s).length) {
    // Stop at the next kind of pay, and drop a figure written just before it ("and $60,000 in RSUs").
    const from = SIGN_ON.exec(s)?.index ?? 0;
    const other = OTHER_PAY.exec(s.slice(from));
    const own = other ? s.slice(0, from + other.index).replace(/(?:and|plus|,)\s+(?:an?\s+)?(?:\$|USD\s?)[\d,.]+\s*k?\s*(?:in|for|of)?\s*(?:your\s+)?$/i, '') : s;
    let parts = amountsAfter(own, SIGN_ON, 500, 1_000_000, 160);
    const later = /second year|year two|year 2|12 months|(?<!month )anniversary|one year/i.test(s) || new Set(s.match(/\b20\d{2}\b/g)).size > 1;
    // "$30,000: $20,000 now and $10,000 later": drop the total when the parts follow it.
    if (parts.length >= 3 && parts[0] === (parts[1] ?? 0) + (parts[2] ?? 0)) {
      // Parts that all come within months of the start stay one figure.
      parts = !later && /\b(?:days?|weeks?|months?)\b/i.test(s) ? parts.slice(0, 1) : parts.slice(1);
    }
    if (parts.length >= 2 && (/\bfrom (?:\$|USD)[^$]*\bto (?:\$|USD)/i.test(own) || /\b(?:[3-9]|three|four|five) (?:equal )?(?:\w+ )?installments/i.test(own) || /\bif you (?:accept|sign)|\botherwise\b/i.test(own))) {
      d.note(`The letter gives more than one figure for the sign-on bonus ("${quote(s)}"). Enter what you will be paid in each year.`);
      parts = [];
    }
    // "You will receive two payments: $3,000 on your first pay date and $3,000 after six months."
    if (parts.length === 2 && !later && /\b(?:two|2) (?:equal |separate )?(?:payments|parts|installments)\b[^$]*$/i.test(own.slice(0, amountsAt(own)[0]?.i))) parts = [sum(parts)];
    if (parts.length === 1 && /\bfrom (?:\$|USD)[^$]*\bto (?:\$|USD)/i.test(own)) parts = [];
    const [first, second] = parts;
    if (first !== undefined) {
      let split = parts.length >= 2 && (later || /second|install/i.test(s));
      let halves = [first, second ?? 0] as const;
      if (parts.length === 1) {
        // "$20,000 in two equal installments, the second on your first anniversary" gives only the total.
        if (later && /(?:two|2) equal (?:install|pay|part)|\bhalf\b.*\bhalf\b/i.test(s)) [split, halves] = [true, [first / 2, first / 2]];
        else if (/installments/i.test(s)) d.note(`The sign-on bonus is paid in installments ("${quote(s)}"). Move any part paid after your first year to "Sign-on paid in year 2".`);
      }
      offer.signOn = halves[0];
      d.add('signOn', split ? 'Sign-on bonus, year 1' : 'Sign-on bonus', money(halves[0]), s);
      if (split) {
        offer.signOnYear2 = halves[1];
        d.add('signOnYear2', 'Sign-on bonus, year 2', money(halves[1]), s);
      }
      if (/\bnet of (?:applicable |all )?tax|\bafter[- ]tax\b|\bnet of withholding/i.test(own)) {
        d.note(`The sign-on bonus is given after tax ("${quote(s)}"). Amounts here are before tax, so it is worth more than this page will show.`);
      }
      // A repayment clause in the same sentence.
      if (owes) readRepay(d, debt.slice(Math.max(0, debt.search(REPAY))), line, next);
    }
  }

  // "After your first anniversary you will be eligible for a second sign-on payment of $9,000".
  if ((offer.signOn !== undefined || secondOnly) && offer.signOnYear2 === undefined && !d.finds.some((f) => f.quote === quote(s)) && SIGN_ON.test(s) && !none && !owes && /\bsecond\b|year two|year 2\b|anniversary/i.test(s)) {
    const v = amountsAfter(s, /second (?:sign|signing|one[- ]time|payment|installment)[^$]*|sign[- ]?on|signing bonus/i, 500, 1_000_000, 160)[0];
    if (v !== undefined) {
      offer.signOnYear2 = v;
      d.add('signOnYear2', 'Sign-on bonus, year 2', money(v), s);
    }
  }

  const concernsSignOn = ABOUT_SIGN_ON.test(s) || !OTHER_DEBT.test(`${line.head} ${s}`);
  if (offer.repayMonths === undefined && (offer.signOn !== undefined || SIGN_ON.test(s)) && owes && concernsSignOn) readRepay(d, debt, line, next);
  if (concernsSignOn && (REPAY_WORDS.test(debt) || (NO_REPAY.test(s) && /\bunless\b|\bexcept\b/i.test(s)))) d.repayNamed = true;
}

/** The sentence with any "you will not be required to repay" or "we will repay your travel costs" part taken out. */
const owedPart = (s: string) => s.replace(new RegExp(`(?:${NO_REPAY.source}|\\bwe(?:'ll| will| shall| can)? (?:repay|reimburse|pay (?:it |you |them )?back)\\b)[^,;.]*`, 'gi'), '');

/** The length and share of a repayment clause. `next` is the sentence after it, which may say the debt shrinks. */
function readRepay(d: Draft, clause: string, line: Line, next: string) {
  const { s, prev } = line;
  // When the money is due ("within one month of your last day") is not how long you must stay.
  const stay = clause.replace(/within [\w() -]{1,20}(?:days?|months?|years?) (?:of|after|from|following) (?:your |the |such )?(?:last|final|leaving|departure|termination|separation|resignation|date of)/gi, '');
  const steps = new Set(stay.match(/\d+\s?%/g)).size > 1 || /\b(?:after that|then|thereafter)\b[^.]*\bhalf\b/i.test(stay) || (/repa(?:y|id)|\bowe|\bdue\b/i.test(next) && /\bhalf\b|\d\s?%|\bbetween months\b/i.test(next));
  if (steps) {
    d.note(`The repayment changes in steps ("${quote(s)}"). The form cannot hold that, so check what you would owe if you leave early.`);
    return;
  }
  // "The bonus is earned over 24 months. If you leave before then, you owe the unearned part."
  const earned = SIGN_ON.test(prev) && /\bearn/i.test(prev) ? prev : '';
  const months = stayMonths(stay) ?? stayMonths(earned);
  if (months === undefined || months < 1 || months > 60) return;
  const terms = [earned, s, /repa(?:y|id)|you owe/i.test(next) ? next : ''].join(' ');
  d.offer.repayMonths = months;
  d.offer.repayMode = PRORATED.test(terms) && !/\b(?:not|without|no)\b[^.]{0,20}pro[- ]?rat/i.test(terms) ? 'prorated' : 'full';
  d.offer.relocationRepays = RELOCATION.test(s) && !MOVE_IS_YOURS.test(s);
  d.add('repayMonths', 'Repay sign-on if you leave within', `${months} months (${d.offer.repayMode === 'prorated' ? 'prorated' : 'all of it'})`, s);
}

/** "within 12 months", "before your second anniversary", "within a year". */
function stayMonths(clause: string): number | undefined {
  const plain = new RegExp(`\\b(${COUNT})[\\s-]*(?:\\(\\d+\\)\\s*|\\)\\s*)?(?:full |completed? )?(months?|years?)\\b`, 'i').exec(clause);
  const nth = /\b(first|second) (?:full )?(?:year|anniversary)\b|\b(?:within|before|less than|under|inside(?: of)?) (?:a|the first|your first) (?:full )?year\b/i.exec(clause);
  if (nth && (!plain || nth.index < plain.index)) return nth[1]?.toLowerCase() === 'second' ? 24 : 12;
  if (!plain) return undefined;
  return wordOrNumber(plain[1] ?? '') * (/year/i.test(plain[2] ?? '') ? 12 : 1);
}

// ---------------------------------------------------------------- Moving money

function readRelocation(d: Draft, line: Line) {
  const { s, prev } = line;
  const text = about(RELOCATION, line) || (RELOCATION.test(prev) && /^(?:This|It|The (?:payment|package|amount))\b/.test(s) ? `Relocation: ${s}` : '');
  if (!text) return;
  if (!/\b(?:no|not|without)\b/i.test(s)) d.relocationNamed = true;
  if (REPAY.test(owedPart(s)) && !/bonus/i.test(s) && !MOVE_IS_YOURS.test(s) && !d.notes.some((n) => n.startsWith('The relocation money has its own'))) {
    d.note(`The relocation money has its own repayment clause ("${quote(s)}"). Count it in what you would owe if you leave early.`);
  }
  if (d.offer.relocation !== undefined) return;
  const found = amountsAfter(text, RELOCATION, 250, 500_000);
  if (new Set(amounts(s)).size > 1 && /\beither\b|\(a\).*\(b\)|\bchoose\b/i.test(s)) {
    d.note(`The relocation help is a choice ("${quote(s)}"). Enter the cash amount if you would take that one.`);
  } else if (found[0] !== undefined) {
    d.offer.relocation = found[0];
    d.add('relocation', 'Relocation', money(found[0]), s);
    if (UP_TO.test(s)) d.note(`The relocation figure is a maximum ("${quote(s)}"). You may get less.`);
  } else {
    // "We'll give you $6,000 to help you relocate."
    const only = amountsAt(s).filter((a) => a.v >= 250);
    const help = only[0] && /^\s*(?:[\w-]+ ){0,4}(?:relocat|mov)/i.test(s.slice(only[0].end)) ? only[0].v : undefined;
    if (help === undefined || only.length > 1 || OTHER_PAY.test(s.replace(/relocation/gi, ''))) return;
    d.offer.relocation = help;
    d.add('relocation', 'Relocation', money(help), s);
  }
}

// ---------------------------------------------------------------- Yearly bonus

const PCT = '(\\d{1,2}(?:\\.\\d+)?)\\s?%';
/** The next percent, if nothing about a 401(k) or a new clause stands between. */
const UP_TO_PCT = `(?:(?!match|401)(?:\\([^)%$]*\\)|[^%.;\\d$])){0,80}?${PCT}`;

function readBonus(d: Draft, line: Line) {
  const { s, head, prev } = line;
  const named = BONUS.test(s);
  // "You take part in the incentive plan. Your target is 8% of pay."
  if (!named && !(/\btarget\b/i.test(s) && BONUS.test(`${head} ${prev}`))) return;
  if (SIGN_ON.test(s) && !/\b(?:bonus target|target bonus|annual bonus)\b/i.test(s)) return;
  if (/shar(?:e|ing)/i.test(s) && RETIREMENT.test(s)) return;
  if (d.offer.bonusPct !== undefined || /premium|differential|commission|\bper exam/i.test(s)) return;
  // "The plan paid 12% last year" is not a target.
  if (!/\btarget\b/i.test(s) && /\b(?:last|prior|previous|past) (?:\w+ )?years?\b|histor|\baverag|\bpayout was\b/i.test(s)) return;
  // Not how the plan pays out ("0% to 200% of target"), how it is weighted ("60% on company results"), or full marks ("at 100% achievement").
  let own = s.replace(/[\d.]+\s?%(?:\s*(?:to|-|–|—|and)\s*[\d.]+\s?%)?\s+of\s+(?:your\s+|the\s+)?target\b/gi, '').replace(/\b100\s?% (?:achievement|attainment|of goals?)/gi, '');
  if (/\bweight|\bbased \d/i.test(s)) own = own.replace(/[\d.]+\s?%\s+(?:on|for|company|individual|personal|team)\b/gi, '');
  if (!/target|annual|performance|bonus of|eligible|opportunity/i.test(s)) return;
  // "A target of 5% for the company part and 5% for yours, for a combined target of 10%"; "10% in New York and 8% elsewhere".
  const combined = new RegExp(`\\b(?:combined|total|overall) (?:\\w+ )?target${UP_TO_PCT}`, 'i').exec(own)?.[1];
  const each = [...own.replace(/\b(?:max\w*|up to|cap\w*)[^%]{0,30}%/gi, '').matchAll(new RegExp(`target${UP_TO_PCT}|${PCT} of (?:your )?(?:annual |base |eligible )*(?:salary|pay|base|earnings)\\b`, 'gi'))].map((m) => m[1] ?? m[2]);
  if (combined) own = `target ${combined}%`;
  else if (new Set(each).size > 1 && !PCT_RANGE.test(own)) {
    d.note(`The bonus has more than one target ("${quote(s)}"). Enter the percent that applies to you.`);
    return;
  }
  const target = new RegExp(`target\\b${UP_TO_PCT}|${PCT} target`, 'i').exec(own);
  const atTarget = target?.[1] ?? target?.[2];
  // A 401(k) percent in the same sentence must not make a range out of a bonus.
  if (PCT_RANGE.test(own) && !/401|match/i.test(own)) {
    // "Between 0% and 16%, with a target of 8%": the target is the figure to use, unless it is the range itself.
    const after = target ? own.slice(target.index + target[0].length) : '';
    if (atTarget === undefined || PCT_RANGE.test(target?.[0] ?? '') || /^\s*(?:to|-|–|—|and)\s*\d/i.test(after)) {
      d.note(`The bonus is given as a range ("${quote(s)}"). Enter the percent you expect.`);
      return;
    }
  }
  const near = new RegExp(`${PCT}\\s+(?:target |annual |performance )*bonus`, 'i').exec(own) ?? new RegExp(`(?:bonus|incentive)${UP_TO_PCT}`, 'i').exec(own);
  const pct = atTarget ?? near?.[1];
  if (pct !== undefined) {
    d.offer.bonusPct = Number(pct);
    d.add('bonusPct', 'Target bonus', `${d.offer.bonusPct}% of base`, s);
    if (/(?:bonus|incentive)[^%]*\b(?:up to|maximum(?: of)?) [\d.]+\s?%/i.test(own)) d.note(`The bonus is given as a maximum, not a target ("${quote(s)}"). Lower it if you expect less.`);
    return;
  }
  const dollars = named ? amountsAfter(s, BONUS, 500, 5_000_000)[0] : undefined;
  const cash = amountsAt(s).find((a) => a.v === dollars);
  if (cash && !DENIED.test(s.slice(0, cash.i).replace(/\bnot? less than/i, '')) && !EQUITY.test(s) && !DEFERRAL.test(s)) d.note(`The bonus is given in dollars (${money(cash.v)}: "${quote(s)}"). The form takes a percent, so divide it by your base salary.`);
}

// ---------------------------------------------------------------- Stock

function readStock(d: Draft, line: Line) {
  const s = about(EQUITY, line, /equity|stock|\bRSU|options/i);
  const { equity } = d;
  if (!s || DEFERRAL.test(s)) return;
  d.stockNamed = true;
  const isOptions = /stock options?|options? to (?:purchase|buy|acquire)|exercise price|strike price/i.test(s) && !/\bRSUs?\b|restricted stock/i.test(s);
  if (equity.kind === undefined && isOptions) {
    // The number you may buy, not the shares the company has ("40,000,000 shares outstanding").
    const count = (/options? to (?:purchase|buy|acquire) (?:up to |a total of )?(\d{1,3}(?:,\d{3})+|\d{3,})/i.exec(s) ??
      /(\d{1,3}(?:,\d{3})+|\d{3,})\s+(?:[a-z-]+ ){0,2}options/i.exec(s) ??
      /(\d{1,3}(?:,\d{3})+|\d{3,})\s*(?:shares|options|stock options)(?! (?:are |were )?(?:outstanding|issued))/i.exec(s))?.[1];
    const strike = /(?:exercise|strike) price[^$]*\$\s?(\d+(?:\.\d+)?)/i.exec(s)?.[1];
    if (count) {
      equity.kind = 'options';
      equity.optionCount = Number(count.replace(/,/g, ''));
      d.add('optionCount', 'Stock options', `${equity.optionCount.toLocaleString('en-US')} options`, s);
      if (strike) {
        equity.strikePrice = Number(strike);
        d.add('strikePrice', 'Exercise price', `$${equity.strikePrice.toFixed(2)} a share`, s);
      } else {
        d.note('The exercise price was not found. Enter it on the offer.');
      }
      d.note('Enter the current value per share yourself (409A or latest round): a letter rarely states it.');
    }
  } else if (equity.kind === undefined) {
    // A company valuation is not your grant, and a yearly refresher is not the first one.
    const worth = s.replace(/valuation (?:of |at )?(?:about |approximately )?(?:\$|USD)\s?[\d,.]+\s*(?:k|m|thousand|million|billion)?\b/gi, '').replace(/(?:\$|USD)\s?[\d,.]+\s*(?:k|m|thousand|million|billion)?\s+valuation/gi, '');
    const refresherOnly = REFRESHER.test(s) && !/initial|new[- ]hire/i.test(s);
    const near = refresherOnly ? [] : amountsAfter(worth, EQUITY, 1_000, 10_000_000);
    // "$160,000 in RSUs": the figure may come first, if nothing else in the sentence has a figure.
    const alone = refresherOnly || BASE.test(s) || SIGN_ON.test(s) || RELOCATION.test(s) ? [] : amounts(worth).filter((v) => v >= 1_000 && v <= 10_000_000);
    const grant = (near.length ? near : alone)[0];
    if (grant !== undefined && PAY_RANGE.test(worth)) {
      d.note(`The stock is given as a range ("${quote(s)}"). Enter the grant yourself.`);
    } else if (grant !== undefined && /\b(?:each|every|per|a) year\b|\bannually\b/i.test(s) && !VEST.test(s)) {
      d.note(`The stock is given as a yearly amount ("${quote(s)}"). Enter the first grant, and later ones as a refresher.`);
    } else if (grant !== undefined) {
      equity.kind = 'rsu';
      equity.grantValue = grant;
      d.add('grantValue', 'Stock grant (RSUs)', `${money(grant)} total`, s);
    } else if (/(\d{1,3}(?:,\d{3})+|\d+)\s*(?:restricted stock units|RSUs|units|shares)/i.test(s)) {
      d.note(`The stock grant is given in units, not dollars ("${quote(s)}"). Multiply by the share price and enter the dollar value.`);
    } else if (!refresherOnly && !d.notes.some((n) => /^(?:Stock is mentioned|The stock)/.test(n))) {
      d.note(`Stock is mentioned but no dollar value was found ("${quote(s)}"). Enter the grant yourself.`);
    }
  }
  // A refresher mentioned with a yearly amount.
  if (equity.refresherValue === undefined && REFRESHER.test(s) && !PAY_RANGE.test(s)) {
    const r = amounts(s).filter((v) => v >= 1_000 && v <= 5_000_000)[0];
    if (r !== undefined && r !== equity.grantValue) {
      equity.refresherValue = r;
      d.add('refresherValue', 'Yearly refresher grant', money(r), s);
    }
  }
}

function readVesting(d: Draft, line: Line) {
  const { s } = line;
  const { equity } = d;
  const byYear = d.stockNamed && /\byear (?:1|one):? ?\d{1,2}\s?%/i.test(s);
  if (!(byYear || VEST.test(`${s} ${line.head}`)) || DEFERRAL.test(s) || DEFERRAL.test(line.prev)) return;
  if (/match|contribution|retirement|40[13]\s?\(?[kb]/i.test(s) && !EQUITY.test(s)) return;
  if (equity.vestYears === undefined) {
    const each = /\b(\d{2}(?:\.\d+)?)\s?% (?:(?:will |shall )?vest\w* )?(?:per|each|every|a) year|\b(\d{2}(?:\.\d+)?)\s?% on each anniversary/i.exec(s);
    const share = 100 / Number(each?.[1] ?? each?.[2]);
    const n =
      new RegExp(`(?:over|across|for|period of)\\s+(?:a\\s+)?(${COUNT})[- ](?:\\(\\d\\)\\s*)?years?`, 'i').exec(s)?.[1] ??
      new RegExp(`(?:each|all) of the first (${COUNT}) anniversaries`, 'i').exec(s)?.[1] ??
      new RegExp(`fully vested (?:at|after|in) (${COUNT}) years`, 'i').exec(s)?.[1] ??
      (Number.isInteger(share) ? String(share) : '0');
    const years = wordOrNumber(n);
    if (years >= 1 && years <= 6) {
      equity.vestYears = years;
      d.add('vestYears', 'Vests over', `${years} years`, s);
    }
  }
  if (equity.cliffMonths === undefined) {
    const inYears = /(\d|one|two|three|four)[- ]year cliff|cliff of (\d|one|two|three|four) year|(?:first|1st|one-year) anniversary|after (?:one|1|the first) (?:full )?year/i.exec(s);
    const inMonths = /(\d{1,2}|twelve|six)[- ]month cliff|nothing (?:vests )?(?:for|in|during) the first (\d{1,2}|twelve|six) months/i.exec(s);
    const months = /\b(?:no|without an?|without any) (?:vesting )?cliff/i.test(s) ? 0
      : inMonths ? wordOrNumber(inMonths[1] ?? inMonths[2] ?? '')
      : inYears ? wordOrNumber(inYears[1] ?? inYears[2] ?? '1') * 12
      : undefined;
    if (months !== undefined && months <= 72) {
      equity.cliffMonths = months;
      d.add('cliffMonths', 'Cliff', months ? `${months} months` : 'none', s);
    }
  }
  if (equity.frequency === undefined) {
    const f: VestFrequency | null =
      /monthly|each month|every month/i.test(s) ? 'monthly'
      : /quarterly|each quarter|every (?:three|3) months/i.test(s) ? 'quarterly'
      : /semi-?annual|every (?:six|6) months/i.test(s) ? 'semiannual'
      : /annually|each year|every year|yearly|each anniversary|first \w+ anniversaries/i.test(s) ? 'annual'
      : null;
    if (f) {
      equity.frequency = f;
      d.add('frequency', 'Vests', { monthly: 'every month', quarterly: 'every 3 months', semiannual: 'every 6 months', annual: 'once a year' }[f], s);
    }
  }
  if (equity.yearPercents === undefined) {
    // "5/15/40/40", or "5% in year one, 15% in year two, ..." with one percent for each year.
    const slashes = /\b\d{1,2}(?:\.\d+)?\s*%?(?:\s*\/\s*\d{1,2}(?:\.\d+)?\s*%?){1,5}/.exec(s)?.[0].split('/');
    const spelled = /year|anniversary/i.test(s) && !/remain|\brest\b|balance|install|thereafter/i.test(s) ? [...s.matchAll(/(\d{1,2}(?:\.\d+)?)\s?%/g)].map((m) => m[1] ?? '') : [];
    const p = (slashes ?? spelled).map((v) => Number.parseFloat(v));
    if (Math.abs(sum(p) - 100) < 0.01) {
      if (p.length > 6 || (equity.vestYears ?? (p.length > 2 ? p.length : 0)) !== p.length || /(?:first|last|next) (?:two|three|2|3)/i.test(s)) {
        d.note(`The stock vests unevenly ("${quote(s)}"). Set the percent for each year under "Schedule".`);
      } else {
        setPercents(d, p, s);
      }
    }
  }
}

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

function setPercents(d: Draft, p: number[], said: string) {
  d.equity.yearPercents = p;
  d.add('yearPercents', 'Vesting by year', p.map((v) => `${v}%`).join(' / '), said);
  if (d.equity.vestYears === undefined) {
    d.equity.vestYears = p.length;
    d.add('vestYears', 'Vests over', `${p.length} years`, said);
  }
}

/** "5% on your first anniversary; 15% on your second; 20% every six months thereafter", often a list over several lines. */
function readVestingSteps(d: Draft, whole: string) {
  if (d.equity.yearPercents !== undefined) return;
  const from = whole.search(VEST);
  if (from < 0) return;
  const terms = whole.slice(from, from + 1200);
  const pct = '(\\d{1,2}(?:\\.\\d+)?)\\s?%';
  const nth = (first: string, count: string) => `(?:\\b(?:${first}|${count}[- ]year)\\b[^%$]{0,60}?\\b(?:anniversary|year)\\b|\\b${count} years?\\b)`;
  const steps = new RegExp(`${pct}[^%$]{0,170}?${nth('first|1st', '(?:one|1)')}[^%$]{0,80}?(?:${pct}[^%$]{0,170}?${nth('second|2nd', '(?:two|2)')}[^%$]{0,80}?)?${pct}[^%$]{0,60}?\\b(?:every|each) (month|quarter|(?:three|3) months|(?:six|6) months|year)\\b`, 'i').exec(terms);
  if (!steps) return;
  const each = Number(steps[3]) * ({ month: 12, quarter: 4, 'three months': 4, '3 months': 4, 'six months': 2, '6 months': 2, year: 1 }[(steps[4] ?? '').toLowerCase()] ?? 0);
  const p = [Number(steps[1]), ...(steps[2] ? [Number(steps[2])] : [])];
  while (each > 0 && p.length < 6 && sum(p) < 99.5) p.push(Math.min(each, 100 - sum(p)));
  if (Math.abs(sum(p) - 100) >= 0.6 || (d.equity.vestYears ?? p.length) !== p.length) return;
  if (Math.max(...p) - Math.min(...p) >= 1) setPercents(d, p, steps[0]);
  if (d.equity.cliffMonths === undefined) {
    d.equity.cliffMonths = 12;
    d.add('cliffMonths', 'Cliff', '12 months', steps[0]);
  }
}

// ---------------------------------------------------------------- 401(k) match and time off

/** "match 50% of your contributions up to 6% of salary" or "100% match up to 4%". */
function readMatch(d: Draft, { s, head, prev }: Line) {
  if (d.offer.matchRatePct !== undefined || !/\bmatch/i.test(s) || !RETIREMENT.test(`${head} ${prev} ${s}`)) return;
  if (/\b(?:no|not|without)\b[^.,;]{0,25}\bmatch/i.test(s)) return;
  if (/(?:next|following)\s+\d{1,2}(?:\.\d+)?\s?%|half of the next/i.test(s) || (!/bonus/i.test(s) && (s.match(/\d\s?%/g)?.length ?? 0) >= 4)) {
    d.note(`The 401(k) match has more than one rate ("${quote(s)}"). The form takes one, so enter one that pays the same: for 100% of the first 3% and 50% of the next 2%, enter 80% up to 5%.`);
    return;
  }
  // Both percents must belong to the match: no 'bonus' between them ("a 4% match and a bonus up to 15%").
  const rateFirst = /(\d{1,3})\s?%((?:(?!bonus)[^%]){0,60}?)(?:up to|on the first|of the first|first|\bto)\s+(\d{1,2}(?:\.\d+)?)\s?%/i.exec(s);
  const limitFirst = /first\s+(\d{1,2}(?:\.\d+)?)\s?%[^%.]{0,50}?\bat\s+(\d{1,3})\s?%/i.exec(s);
  const half = /\bmatch(?:es)? (?:one[- ])?half (?:of )?(?:(?!\b(?:next|another|bonus)\b)[^%]){0,60}?(?:up to|first)\s+(\d{1,2}(?:\.\d+)?)\s?%/i.exec(s);
  const dollar = /dollar[- ]for[- ]dollar[^%]{0,60}?(\d{1,2}(?:\.\d+)?)\s?%/i.exec(s);
  const [rate, limit] = limitFirst ? [limitFirst[2], limitFirst[1]] : rateFirst ? [rateFirst[1], rateFirst[3]] : half ? ['50', half[1]] : dollar ? ['100', dollar[1]] : [];
  if (Number(rate) >= 10 && Number(limit) > 0) {
    d.offer.matchRatePct = Number(rate);
    d.offer.matchLimitPct = Number(limit);
    d.add('match', '401(k) match', `${d.offer.matchRatePct}% of what you put in, up to ${d.offer.matchLimitPct}% of base`, s);
  } else if ((s.match(/\d\s?%/g) ?? []).length === 1 && !/\$|\bvest|\bhalf\b/i.test(s)) {
    d.note(`The 401(k) match is given as one percent ("${quote(s)}"). Ask if it is dollar for dollar: a 4% match is then 100% up to 4%.`);
  }
}

const LEAVE = `(?:vacation|PTO|paid time off|time off|annual leave|holiday\\b(?!s| shut| clos))`;
const OTHER_LEAVE = /\b(?:sick|parental|maternity|paternity|family|medical|bereavement|jury|volunteer|military)\b/i;
const ofOtherLeave = (x: RegExpExecArray, text: string) => OTHER_LEAVE.test(x[0]) || /^ (?:of )?(?:(?:un)?paid )?(?:sick|parental|maternity|paternity|family|medical|bereavement)\b/i.test(text.slice(x.index + x[0].length));
const LEAVE_UNIT = `(days?|weeks?|hours?)\\b'?`;
const TIME_OFF = [
  new RegExp(`(?<![\\d.])\\b(${COUNT}) (?:${LEAVE}|(?:[\\w-]+ ){0,4}leave) ${LEAVE_UNIT}`, 'gi'),
  new RegExp(`(?<![\\d.])\\b(${COUNT}) (?:(?:business|working|paid|full) )?${LEAVE_UNIT} (?:of )?(?:accrued |paid |annual )*${LEAVE}`, 'gi'),
  new RegExp(`${LEAVE}\\b(?: \\w+)?(?: is|:| of| will be|, which is)?(?: \\w+)? (${COUNT}) (?:(?:business|working|paid) )?${LEAVE_UNIT}`, 'gi'),
  new RegExp(`(?<![\\d.])\\b(${COUNT}) (days)\\b (?:a|per|each) year`, 'gi'),
];
const PER_MONTH = /^ ?(?:per|each|every|a) (?:calendar )?(?:month|(?:[\w-]+ )?pay period|paycheck)/i;
/** "You earn 14 days a year", after a sentence about time off. */
const EARNED = new RegExp(`\\b(?:earn|accrue|receive|get|have) (${COUNT}) ${LEAVE_UNIT}(?=[^.;]*\\b(?:(?:a|per|each|first) (?:calendar )?year|annually)\\b)`, 'i');

function readTimeOff(d: Draft, line: Line, hoursPerDay: number) {
  const { s, head, prev } = line;
  if (d.offer.ptoDays !== undefined) return;
  const here = VACATION.test(`${s} ${head}`);
  if (!here && !VACATION.test(prev)) return;
  if (/unlimited (?:PTO|paid time off|vacation)|flexible (?:PTO|time off)|time off: flexible/i.test(s)) {
    d.note('The letter mentions unlimited or flexible time off. Enter the days you expect to take.');
    return;
  }
  const text = VACATION.test(s) ? s : VACATION.test(head) ? `${head}: ${s}` : '';
  // "1.5 days of PTO a month" is not the year's allowance, but "10 hours a month (15 days per year)" says both.
  const monthly = (x: RegExpExecArray) => PER_MONTH.test(text.slice(x.index + x[0].length));
  const m = (text ? TIME_OFF.flatMap((p) => [...text.matchAll(p)]) : []).find((x) => !ofOtherLeave(x, text) && !monthly(x)) ?? EARNED.exec(s);
  if (!m && /\d (?:[\w-]+ ){0,5}(?:per|each|every|a) (?:calendar )?(?:month|(?:[\w-]+ )?pay period|paycheck)/i.test(s)) {
    if (/accrue|earn|\d (?:days|hours)/i.test(s)) d.note(`Time off is given for each month or pay period ("${quote(s)}"). Enter the days for a whole year.`);
    return;
  }
  if (/\bfrom \d[\d.]* (?:\w+ )?(?:to|and) \d|\bfrom \d[\d.]* (?:hours|days|weeks) to \d/i.test(s)) {
    d.note(`The letter gives two figures for time off ("${quote(s)}"). Enter the vacation days you will have in a year.`);
    return;
  }
  if (!m) return;
  const start = s.indexOf(m[0]);
  const [before, after] = [s.slice(0, Math.max(0, start)), s.slice(Math.max(0, start) + m[0].length)];
  // Not days you may carry over, a one-time gift, or what you get after some years.
  if (/carry|roll|\bclos|credited|one[- ]time|advance|up to/i.test(before.split(/[,;]/).pop() ?? '') || /after [\w ]{1,20}years?[^.]*$/i.test(before) || /^ ?(?:once |after |upon |beginning |starting )[^,;.]*\b(?:years?|anniversary)\b/i.test(after)) return;
  const unit = (m[2] ?? '').toLowerCase();
  const n = wordOrNumber(m[1] ?? '');
  const days = unit.startsWith('week') ? n * 5 : unit.startsWith('hour') ? n / hoursPerDay : n;
  if (!(days > 0 && days <= 60) || !Number.isInteger(days * 2)) return;
  d.offer.ptoDays = days;
  d.add('ptoDays', 'Paid time off', unit.startsWith('day') ? `${days} days` : `${days} days (${n} ${unit})`, s);
}

// ---------------------------------------------------------------- Dates

const START_LABEL = /\b(?:start(?:ing)?|hire|report(?:ing)?|commencement|joining) date\b|\beffective date\b|\bfirst day (?:of (?:work|employment)|on the job|on [\w ]{0,20}payroll|at work|will be|is)\b|^(?:\w+ )?start(?:s|ing)?:|\breport to work:/i;
const START = /\b(?:employment|contract|appointment|position|job|role|internship)\b[^.]{0,40}?\b(?:begins?|commences?|starts?)\b|\byou(?:'ll| will| would| shall| can| are expected to| are scheduled to)?(?: \w+){0,3}? (?:start|begin|commence|report|join us|arrive)\b|\b(?:start|begin|report|arrive)(?: \w+){0,6} on\b|\bfirst day\b|\bstart\b|\blike you (?:here|to join)|\b(?:offer|position|role|join)\b[^.]*\bstarting\b/i;
/** Something else that starts, or a start that is over or only possible. */
const NOT_YOUR_START = /(?:benefits?|coverage|insurance|vesting|period|plan|cycle|payments?|program(?! start:)|match|classes|school|accrual|bonus)\s+(?:will\s+|shall\s+)?(?:start|commence|begin)|\b(?:if|because|since|when|unless) you (?:\w+ ){0,2}(?:start|begin)|\b(?:original|previous|prior) (?:hire|start)|\bfirst day (?:for|of) (?!work|employment|(?:Jan|Feb|Mar|Apr|May|Ju|Aug|Sep|Oct|Nov|Dec))|\bfirst day to\b|effective date of (?:the |your )?(?:plan|coverage|policy|agreement|benefits)/i;

/** "From your start date through December 31": the end of something. */
const NOT_THE_DAY = /\b(?:by|before|until|through|to|than|after|end(?:s|ing)?(?: on)?)\s*$/i;

function readStart(d: Draft, { s }: Line, written: string | null) {
  if (NOT_YOUR_START.test(s)) return;
  // "Your start date moves from June 7 to August 9": the second date is the real one.
  const moved = /\b(?:mov|chang|shift|push|postpon|delay)\w*\b[^.]*\bfrom\b[^.]*?\bto\b/i.exec(s);
  const dates = datesAt(s, written);
  // "July 6, 2027: Your first day of employment."
  const leading = dates[0] && /^\W*(?:\w+day, )?$/.test(s.slice(0, dates[0].i)) && /^\s*[:–-]/.test(s.slice(dates[0].end)) ? dates[0] : undefined;
  for (const phrase of [START_LABEL, START]) {
    const named = phrase.exec(s);
    const m = named && (moved ?? named);
    if (!m) continue;
    const end = m.index + m[0].length;
    const date = leading ?? dates.find((x) => x.i >= (moved ? end : m.index) && x.i - end <= 80 && (moved || !NOT_THE_DAY.test(s.slice(0, x.i))));
    if (!date) continue;
    d.starts.push({ date, s, labelled: START_LABEL.test(s) || !!moved });
    return;
  }
}

const ANSWER = /expir|\blapses?\b|\brepl(?:y|ying)\b|\bhave until\b|deadline|\baccept|\bsign(?:ed|ing)?\b|e-?sign|return(?:ed|ing)? (?:it|this|the|one|a)\b|\brespond|\b(?:answer|decision|response|reply|hear from you)\b|let (?:me|us) know|\b(?:offer|open|valid|good)\b[^.]{0,60}\b(?:until|through)\b|give you until|\boffer\b[^.]{0,30}\b(?:open|good|valid) for\b/i;
/** The words right before a last day: "by", "no later than", "until 6pm PT on Wednesday,". */
const LAST_DAY = /(?:\bby|\bbefore|\buntil|\btill|\bthrough|\bthan|\bexpires?(?: on)?|\bdeadline(?: is| of|:)?|\bdate:?|:|\bis)\s*(?:the )?(?:(?:midnight|noon)(?: [A-Z][A-Za-z]{1,8}(?: time)?)?,? (?:on )?)?(?:(?:end|close) of (?:the )?(?:business )?(?:day )?(?:on )?)?(?:\d{1,2}(?::\d\d)? ?(?:[ap]\.?m\.?)?(?: [A-Z][A-Za-z]{1,8}(?: time)?)?,? (?:on )?)?(?:on )?(?:\w{3,6}day,? )?$/i;
/** Another job to finish by a date, or a date that belongs to a reward. */
const OTHER_TASK = /\b(?:questionnaire|background|drug|screen(?:ing)?|transcript|enroll|immuniz|I-9|exam|licens\w+|orientation|survey|housing|early)\b|\$/i;

function readDeadline(d: Draft, { s, prev }: Line, written: string | null) {
  // "You can sign online. Please do that by May 1." The first sentence says what is due.
  const m = ANSWER.exec(s) ?? (ANSWER.test(prev) ? /^(?:please )?(?:do (?:that|this|so)|we need (?:both|it|them|this|that))\b/i.exec(s) : null);
  // "If you accept by May 1, we will add $2,000" is a reward, not the deadline.
  if (!m || /\bexpired\b|\bif you (?:accept|sign|decide|reply)\b[^.]*(?:\$|\bbonus|\bextra\b|\badditional\b)/i.test(s)) return;
  const dates = datesAt(s, written);
  const leading = dates[0] && /^\W*$/.test(s.slice(0, dates[0].i)) && /^\s*[:–-]/.test(s.slice(dates[0].end)) ? dates[0] : undefined;
  if (leading) {
    if (/\b(?:last day|deadline|time) to (?:accept|respond|sign)|offer (?:expires|deadline)|acceptance (?:due|deadline)/i.test(s)) d.deadlines.push({ date: leading, s });
    return;
  }
  const date = dates.find((x) => x.end > m.index && LAST_DAY.test(s.slice(0, x.i)));
  if (date) {
    if (!OTHER_TASK.test(s.slice(0, date.i))) d.deadlines.push({ date, s });
    return;
  }
  // "Within twenty-one days of its date", "open for 14 days from the date above".
  const span = new RegExp(`\\b(${COUNT}) (calendar |business |working )?(days?|weeks?)\\b([^.]*)`, 'i').exec(s);
  if (!span || OTHER_TASK.test(s) || !/\b(?:offer|letter|answer|decision|decide|acceptance)\b/i.test(s) || !/\b(?:within|open|valid|good|have|expires?)\b/i.test(s.slice(0, span.index))) return;
  const days = wordOrNumber(span[1] ?? '') * (/week/i.test(span[3] ?? '') ? 7 : 1);
  const fromLetter = /\b(?:from|of|after) (?:the date (?:above|of this (?:letter|offer))|its date|this letter's date)/i.test(span[4] ?? '');
  if (written && fromLetter && !/business|working/i.test(span[2] ?? '')) d.deadlines.push({ date: { iso: addDays(written, days), i: 0, end: 0, yearGuessed: false }, s });
  else d.answerWithin ||= s;
}

/** Fill the dates once every candidate is known. Two different ones are left for you to pick. */
function settleDates(d: Draft) {
  const settle = (key: 'startDate' | 'deadline', name: string, found: { date: DateFound; s: string }[]) => {
    const [first] = found;
    if (!first) return;
    const other = found.find((f) => f.date.iso !== first.date.iso);
    if (other) {
      d.note(`The letter gives more than one ${name}: ${dateLabel(first.date.iso)} ("${quote(first.s)}") and ${dateLabel(other.date.iso)} ("${quote(other.s)}"). Enter the right one yourself.`);
      return;
    }
    d.offer[key] = first.date.iso;
    d.add(key, key === 'startDate' ? 'Start date' : 'Offer deadline', dateLabel(first.date.iso), first.s);
    if (first.date.yearGuessed) d.note(`The letter gives no year for the ${name} ("${quote(first.s)}"), so ${first.date.iso.slice(0, 4)} is assumed from the letter's own date.`);
  };
  const labelled = d.starts.filter((x) => x.labelled);
  settle('startDate', 'start date', labelled.length ? labelled : d.starts.slice(0, 1));
  settle('deadline', 'offer deadline', d.deadlines.filter((x) => x.date.iso !== d.offer.startDate));
  if (!d.deadlines.length && d.answerWithin) d.note(`The deadline is given as a length of time, not a date ("${quote(d.answerWithin)}"). Work out the day and enter it.`);
}

function readWorkMode(d: Draft, { s }: Line) {
  if (d.offer.workMode !== undefined) return;
  const someDays = /\bdays?\s+(?:a|per|each|every)\s+week|\bdays? (?:in|at) the office/i.test(s);
  const denied = /\b(?:not|no|cannot)\b|n't\b/i.test(s);
  if (/fully remote|remote position|work remotely|remote role/i.test(s) && !denied && !someDays) {
    d.offer.workMode = 'remote';
    d.add('workMode', 'Work mode', 'Remote', s);
  } else if (!denied && (/hybrid/i.test(s) || (someDays && /work remotely/i.test(s)))) {
    d.offer.workMode = 'hybrid';
    d.add('workMode', 'Work mode', 'Hybrid', s);
  }
}

// ---------------------------------------------------------------- Role and company

// A company name is capitalised words, initials ("J.P.", "U.S.") or a short form ("Co.", "Inc.").
// A plain word never carries a full stop, so "Brightfold Labs. Your salary" stops at "Labs";
// and a word that usually starts a sentence never continues a name ("Acme Inc. Your salary").
const NAME_WORD = String.raw`(?:(?:Co|Inc|Corp|Ltd|Bros|Assn)\.|(?:[A-Z]\.){1,3}|[A-Z][\w&'-]*)`;
const NAME_NEXT = String.raw`(?!(?:Your|You|We|The|This|Our|Please|In|As|If|It|Upon|Following|Congratulations)\b)`;
const NAME = `(${NAME_WORD}(?:,? ${NAME_NEXT}(?:(?:Inc|Ltd|Corp)\\.|LLC|LLP|L\\.P\\.|LP)| ${NAME_NEXT}(?:${NAME_WORD}|&|of|and(?= [A-Z])))*)`;
/** Most telling first. Only the lead-in words may be capitalised ("Welcome to"); the name must start with a capital. */
const COMPANY = [
  `(?:[Jj]oin|[Oo]ffer(?: of employment)? from|[Oo]ffer of employment with|[Ee]mployment with|[Ww]elcome to) ${NAME}`,
  `(?:position|role)(?: of [^.]{2,60}?)? (?:at|with) ${NAME}`,
  `[Oo]n behalf of ${NAME}(?: \\([^)]*\\))?,? (?:I|we|it)\\b`,
  `${NAME} (?:\\([^)]*\\) )?(?:is|are) (?:\\w+ ){0,2}(?:pleased|delighted|happy|excited|thrilled|proud|glad) to`,
  `${NAME} (?:\\("[^)]*"\\) )?offers you`,
].map((p) => new RegExp(p));
const LEGAL_ENDING = /(?:\b(?:Inc|Co|Corp|Ltd)\.?|\b(?:LLC|LLP|PLLC|L\.P\.|LP|Corporation|Company))$/i;
const NOT_A_COMPANY = /^(?:The|Our|Your|Us|We|I|It|This|Everyone|Congratulations|HR|Human Resources|Talent|People|Team)$|\b(?:Team|Department|Division|Program|Committee|Office)$/;

const ORGANISATION = /\b(?:Hospital|University|College|School|District|Bank|Cooperative|Agency|Foods|Group|Realty|Industries|Technologies|Systems|Partners|Solutions|Laboratories|Labs|Associates|Holdings|Insurance|Energy|Media|Software|Consulting|Capital|Airlines|Foundation|Museum|Library|Clinic|Health|Analytics|Networks|Laboratory|Hotels|Resorts|Stores|Bancorp|Communications|Logistics|Airways|Constructors|Services)$/i;
const NOT_A_LETTERHEAD = /\b(?:Offer|Letter|Employment|Confidential|Agreement|Terms|Candidate|Compensation|Office|Department|Division|Recruiting|Resources|Details|Summary|Program|Analyst|Engineer|Manager|Associate|Developer|Intern|Your|Our|Welcome)\b/i;

/** "First Hollis Savings Bank" is the full name of "First Hollis", and "Larkfield School District" of "Larkfield SD". */
function isFullName(line: string, short: string): boolean {
  const rest = line.slice(short.length);
  if (line.toLowerCase().startsWith(short.toLowerCase()) && /[A-Za-z]/.test(rest)) return LEGAL_ENDING.test(line) || /^[^,]*$/.test(rest);
  const initials = /^(\S+) ([A-Z]{2,4})$/.exec(short);
  const words = line.split(' ');
  return !!initials && words[0] === initials[1] && words.slice(1).map((w) => w[0]).join('') === initials[2];
}

/** "GRISSOM-VANTERPOOL INDUSTRIES" as the letter's own text writes it. */
function calm(name: string, whole: string): string {
  if (name !== name.toUpperCase() || !/[A-Z]{4}/.test(name)) return name;
  return name.replace(/[A-Z][A-Z']+/g, (w) => {
    if (/^(?:LLC|LLP|PLLC|LP|USA|US)$/.test(w)) return w;
    return new RegExp(`\\b${w}\\b`, 'i').exec(whole.replace(new RegExp(`\\b${w}\\b`, 'g'), ''))?.[0] ?? `${w[0]}${w.slice(1).toLowerCase()}`;
  });
}

function readRoleAndCompany(d: Draft, lines: Line[], whole: string) {
  const role =
    /(?:position|role|title) of ([A-Z][\w/&,' -]{2,60}?)(?:,| at | with | in | on | reporting|\.| starting|$)/.exec(whole) ??
    /\b(?:join [^.]{2,70}?|offer you [^.]{0,70}?) as (?:an?|our) ([A-Z][\w/&' -]{2,60}?)(?:,| at | with | in | on | for | to | based |\. |\.$|$)/.exec(whole) ??
    lines.map(({ s }) => /^(?:position|role|title|job title|job profile): ([A-Z][\w/&' -]{2,60}?)(?: \(.*)?[.,]?$/i.exec(s)).find(Boolean);
  if (role?.[1]) {
    d.offer.role = role[1].trim();
    d.add('role', 'Role', d.offer.role, role[0]);
  }
  // Lines of their own near the top, such as a letterhead.
  const heads = lines.slice(0, 12).map((l) => l.s.replace(/ \("[^)]*"\)$/, '').replace(/\.\.$/, '.')).filter((s) => s.length <= 60 && /^[A-Z]/.test(s) && !/[:$!?|]|\d{3}|^Dear\b|, (?!LP$)[A-Z]{2}$/.test(s));
  let said: string | undefined;
  let name: string | undefined;
  // Line by line, so a name never runs on into the next line ("Acme Group" / "Hi Jo").
  const byLine = lines.map((l) => (l.prev ? ' ' : '\n') + l.s).join('');
  for (const pattern of COMPANY) {
    const m = pattern.exec(byLine);
    const found = m?.[1]?.replace(/ (?:&|of|and)$/, '').trim();
    if (!m || !found || (NOT_A_COMPANY.test(found) && !/^Department\b/.test(found))) continue;
    [said, name] = [m[0], calm(heads.find((h) => isFullName(h, found)) ?? found, whole)];
    break;
  }
  if (!name) {
    // With no sentence that names the company, the letterhead counts if it can only be an organisation.
    const greeted = /\bDear (?:M[rsx]+\. |Dr\. )?([\w'-]+)(?: ([\w'-]+))?/.exec(whole);
    const signedToo = (h: string) => whole.toLowerCase().split(h.toLowerCase()).length > 2 && !h.split(' ').some((w) => w === greeted?.[1] || w === greeted?.[2]);
    const letterhead = heads.find((h) => LEGAL_ENDING.test(h) && h.includes(' ')) ?? heads.slice(0, 1).find((h) => h.includes(' ') && signedToo(h) && !NOT_A_LETTERHEAD.test(h)) ?? heads.slice(0, 2).find((h) => ORGANISATION.test(h) && h.includes(' ') && !NOT_A_LETTERHEAD.test(h));
    if (letterhead) [said, name] = [letterhead, calm(letterhead, whole)];
  }
  if (name && said) {
    d.offer.company = name.replace(/^The (?=Department|Office|City|County|State)\b/, '').replace(/^t(?=he )/, 'T');
    d.add('company', 'Company', d.offer.company, said);
  }
}

// ---------------------------------------------------------------- City

const stateCode = (place: string) => {
  const state = place.split(', ')[1] ?? '';
  return STATES.find(([code, name]) => code === state || name === state)?.[0] ?? '';
};

/** Office towns inside a listed metro, in the same state and with no income tax of their own. */
const SUBURBS: Record<string, readonly string[]> = {
  seattle: ['Bellevue', 'Redmond', 'Kirkland', 'Renton', 'Tacoma'],
  boston: ['Cambridge', 'Waltham', 'Somerville', 'Quincy', 'Newton', 'Needham', 'Burlington'],
  'san-jose': ['Palo Alto', 'Mountain View', 'Sunnyvale', 'Santa Clara', 'Cupertino', 'Milpitas', 'Los Gatos', 'Campbell'],
  'san-francisco': ['Menlo Park', 'Redwood City', 'South San Francisco', 'San Mateo', 'Foster City', 'Emeryville', 'Oakland', 'Fremont'],
  'los-angeles': ['Santa Monica', 'Culver City', 'El Segundo', 'Burbank', 'Glendale', 'Pasadena', 'Long Beach', 'Irvine', 'Anaheim'],
  dallas: ['Plano', 'Irving', 'Frisco', 'Richardson', 'Fort Worth', 'Arlington', 'Westlake'],
  houston: ['The Woodlands', 'Sugar Land', 'Spring'],
  austin: ['Round Rock', 'Cedar Park'],
  phoenix: ['Scottsdale', 'Tempe', 'Chandler', 'Mesa'],
  chicago: ['Evanston', 'Deerfield', 'Oak Brook', 'Schaumburg', 'Naperville', 'Northbrook'],
  atlanta: ['Alpharetta', 'Sandy Springs', 'Dunwoody', 'Marietta'],
  minneapolis: ['Bloomington', 'Eden Prairie', 'Minnetonka', 'St. Paul'],
  raleigh: ['Cary', 'Morrisville'],
};

const PLACE = `((?:St\\. |Ft\\. )?[A-Z][\\w'-]*(?: [A-Z][\\w'-]*)*, (?:${STATES.map(([code, name]) => `${code}|${name}`).join('|')}))\\b`;
/** "Your office will be in Arlington, Virginia", "in our Bellevue, WA office". */
const WORKPLACE = [
  new RegExp(`\\b(?:[Bb]ased|[Ll]ocated|[Ll]ocation|[Oo]ffice|[Ww]ork|[Rr]eport|[Ww]orkplace|[Jj]ob|[Dd]uty [Ss]tation|[Ww]here)\\b[^.]{0,40}?(?: in| at| to| is| be|:) (?:our |the )?(?:[A-Z]{2,4}-?\\d{1,3}, )?${PLACE}`),
  new RegExp(`\\b(?:in|at|from|of) (?:our|the) ${PLACE} (?:[a-z]+ )?(?:office|location|site|campus|facility|plant|studio|center|headquarters)\\b`),
  new RegExp(`\\b(?:at our (?:[a-z]+ ){1,3}|(?:offer you|position|role|assigned to|start)\\b[^.]{0,100}? )in ${PLACE}`),
];

/** Metros the letter gives as a place, not as a state, a head office, or part of a person's name. */
function metrosNamed(whole: string) {
  const cityOf = (name: string) => name.split(',')[0] ?? name;
  return METROS.filter((m) => {
    const city = cityOf(m.name);
    for (const hit of whole.matchAll(new RegExp(`\\b${city.replace(/[.]/g, '\\.')}\\b`, 'g'))) {
      const before = whole.slice(0, hit.index);
      const after = whole.slice((hit.index ?? 0) + hit[0].length);
      if (/\bState of $|\blaws of (?:the )?$|\bDear $|\b(?:headquarter\w*|(?:main|head|corporate) office)(?: (?:is|are|office))? (?:in|at) $|\btravel(?:l?ing|s)? (?:\w+ ){0,3}to $|\bmov(?:e|ing) (?:here )?from $/i.test(before)) continue;
      // "Sincerely, Austin Reyes" and "your manager will be Austin Reyes" are people.
      if (/\b(?:sincerely|regards|truly|best|cheers|thanks|dear|manager|supervisor|recruiter|contact|call|email|ask for|report(?:ing)? to|signed by|Mr\.|Ms\.|Mrs\.),?(?: (?:is|will be|your|the|me))* $/i.test(before) && /^ [A-Z][a-z]/.test(after)) continue;
      // Washington and New York are states too. The state must never pass for the city.
      if (city === 'Washington' && !/^,? ?(?:D\.? ?C\b|District of Columbia)/.test(after)) continue;
      if (city === 'New York' && !/^(?:, (?:NY|N\.Y\.|New York)\b| City\b)/.test(after) && (/^(?: (?:State|law)|, (?:at|in) |, [A-Z])/.test(after) || !/(?:\b(?:in|at|our|from|to)|:)\s*$/i.test(before) || /\bstate:\s*$/i.test(before))) continue;
      // "Portland, Maine" is not Portland, OR.
      const other = STATES.find(([code, name]) => new RegExp(`^,? (?:${code}|${name})\\b`).test(after));
      if (other && other[0] !== m.name.slice(-2)) continue;
      return true;
    }
    return false;
  });
}

const isAddress = (s: string) => s.length < 90 && (/^\d{1,5} [A-Z]/.test(s) || /,? [A-Z]{2} \d{5}\b/.test(s)) && !/\b(?:office|location|work|site|based|report)\b/i.test(s);

function readCity(d: Draft, lines: Line[]) {
  // Names under the closing line are people, not places ("Sincerely, Austin Reyes").
  const closing = lines.findIndex(({ s }) => /^(?:sincerely|(?:best|kind|warm) regards|regards|best|yours(?: truly)?),?$/i.test(s));
  const list = lines.map((l) => l.s);
  const whole = list.join(' ');
  const body = closing < 0 ? list : list.slice(0, closing);
  // A street address may be your home or the head office, so it does not say where the job is.
  // A line that is only "New York" may be the state under a town the reader could not join it to.
  const named = metrosNamed(body.filter((s) => !isAddress(s) && !/^New York\.?$/.test(s)).join(' '));
  // A workplace that is not on the list, whatever city is named elsewhere.
  const place = WORKPLACE.map((p) => p.exec(whole)?.[1]).find((p) => p && !/ County,/.test(p));
  const town = place?.split(',')[0] ?? '';
  const near = place ? METROS.find((m) => m.name.slice(-2) === stateCode(place) && (SUBURBS[m.id] ?? []).includes(town)) : undefined;
  const listed = place ? METROS.find((m) => m.name.split(',')[0] === town && m.name.slice(-2) === stateCode(place)) : undefined;
  const off = place && !listed ? place : undefined;
  // Several cities are named, but only one as "our Boston office".
  const offices = named.filter((m) => new RegExp(`\\b(?:our|the) ${m.name.split(',')[0]}(?:, [A-Z]{2})? (?:office|location|studio|headquarters|site)\\b`).test(whole));
  const only = off ? undefined : named.length === 1 ? named[0] : (listed ?? (offices.length === 1 ? offices[0] : undefined));
  if (near) {
    d.offer.metroId = near.id;
    d.add('metroId', 'City', near.name, place ?? near.name);
    d.note(`${place} is in the ${near.name.split(',')[0]} area, so that is the city filled in: same state tax, similar prices.`);
  } else if (only) {
    d.offer.metroId = only.id;
    d.add('metroId', 'City', only.name, only.name.split(',')[0] ?? only.name);
    if (d.offer.workMode === 'remote') d.note('The job is remote. Set the City box to where you will live: it sets the taxes and prices.');
  } else if (off) {
    d.note(`The letter puts the job in ${off}, which is not a city on the list. Check the City box yourself: it sets the taxes and prices.`);
  } else if (named.length > 1) {
    d.note(`The letter names more than one city (${named.map((m) => m.name).join('; ')}). Pick the one you will live and work in.`);
  } else if (metrosNamed(body.join(' ')).length) {
    d.note('The only city from the list is in a street address, which may not be where the job is. Check the City box yourself: it sets the taxes and prices.');
  } else if (list.length) {
    d.note('No city from the list was found in the letter. Check the City box yourself: it sets the taxes and prices.');
  }
}

// ---------------------------------------------------------------- What was seen but not read

/** Terms a letter may name in words the reader does not know. `told`: a note already says so. */
const TERMS: { name: string; keys: string[]; seen: RegExp; told: RegExp }[] = [
  { name: 'the salary', keys: ['base'], seen: /\bsalary\b|\bbase pay\b|\bwages?\b/i, told: /salary|Pay is quoted/ },
  { name: 'a yearly bonus', keys: ['bonusPct'], seen: /(?<!sign[- ]?on |signing |hiring |one[- ]time |promotion )\bbonus|incentive (?:plan|program|award)|(?:annual|performance) award|profit[- ]shar/i, told: /The bonus/ },
  { name: 'a sign-on bonus', keys: ['signOn', 'signOnYear2'], seen: SIGN_ON, told: /for the sign-on/ },
  { name: 'relocation money', keys: ['relocation'], seen: RELOCATION, told: /relocation/ },
  { name: 'the 401(k) match or contribution', keys: ['match'], seen: /\bmatch(?:es|ing)?\b|40[13]\s?\(?[kb]\)?[^.]*\bcontribut|contribut\w* to the 40[13]/i, told: /401\(k\) match/ },
  { name: 'vacation or paid time off', keys: ['ptoDays'], seen: VACATION, told: /[Tt]ime off/ },
  { name: 'the start date', keys: ['startDate'], seen: /\bstart(?:s|ing)? (?:date|on)\b|\bstart:|\b(?:begin(?:s|ning)?|you (?:would |will )?start)\b[^.]*\d|\bfirst day (?:will|is|of work)/i, told: /start date/ },
  { name: 'the offer deadline', keys: ['deadline'], seen: /\bdeadline\b|\boffers? (?:will )?(?:expires?|lapse|may be held)|\b(?:sign|accept|return|respond)\b[^.]*\bby\b/i, told: /deadline/ },
];

function noteUnread(d: Draft, lines: Line[]) {
  const said = d.notes.map((n) => n.replace(/\("[^]*?"\)/g, ''));
  const open = TERMS.filter((t) => !t.keys.some((k) => d.has(k)) && !said.some((n) => t.told.test(n)) && lines.some(({ s }) => t.seen.test(s.replace(/%[^.]{0,12}\bof (?:your )?(?:annual |base )*(?:salary|pay)\b/gi, '%')) && !DENIED.test(s.replace(/\bnot to exceed|\bnot? (?:less|more|later) than/gi, '')))).map((t) => t.name);
  if (d.stockNamed && !d.has('vestYears') && !d.has('yearPercents') && !said.some((n) => /vests/.test(n)) && lines.some(({ s }) => VEST.test(s))) open.push('how the stock vests');
  if (d.repayNamed && !d.has('repayMonths') && !said.some((n) => /The repayment/.test(n))) open.push('how long you must stay before you owe nothing back (repayment)');
  if (open.length) d.note(`The letter mentions these, but the reader could not read them safely, so they are blank: ${open.join('; ')}.`);
  if (d.extras.length) d.note(`The letter also names money that has no box here or that the reader could not place ("${d.extras.slice(0, 3).map(quote).join('" and "')}"). Count it by hand.`);
}

const EXTRA_PAY = /\b(?:stipend|advance|awards?|allowance|draw|commissions?|retention|supplement)\b/i;

// ---------------------------------------------------------------- The reader

function readOne(text: string): Draft {
  const d = new Draft();
  // The agreements attached after the letter name other places, dates and payments.
  const attached = text.search(/^[ \t]*(?:Appendix|Exhibit|Attachment|Annex) [A-Z0-9]{1,2}[ \t]*$/im);
  const letter = attached > 400 ? text.slice(0, attached) : text;
  const lines = readLines(letter);
  const whole = lines.map((l) => l.s).join(' ');
  const written = writtenOn(letter);
  const hoursPerDay = /\b37\.5[- ]hours?\b/i.test(whole) ? 7.5 : 8;

  lines.forEach((line, i) => {
    if (SUPERSEDED.test(line.s)) return;
    const found = d.finds.length;
    readBase(d, line);
    readSignOn(d, line, lines[i + 1]?.s ?? '');
    readRelocation(d, line);
    readBonus(d, line);
    readStock(d, line);
    readVesting(d, line);
    readMatch(d, line);
    readTimeOff(d, line, hoursPerDay);
    readStart(d, line, written);
    readDeadline(d, line, written);
    readWorkMode(d, line);
    if (d.finds.length === found && EXTRA_PAY.test(line.s) && !/tuition|\bif you\b|\bexceed/i.test(line.s) && amounts(line.s).some((v) => v >= 1_000)) d.extras.push(line.s);
  });
  settleBase(d, lines, whole);
  settleDates(d);
  readVestingSteps(d, whole);
  readRoleAndCompany(d, lines, whole);
  readCity(d, lines);
  // Options default to not yet sellable; public company RSUs can be sold as they vest.
  if (d.equity.kind === 'options') d.equity.liquid = false;
  noteUnread(d, lines);
  // A grant found in a later sentence answers an earlier "no dollar value" note.
  d.notes = d.notes.filter(
    (n) => !(n.startsWith('Stock is mentioned') && (d.equity.kind || d.notes.some((x) => x.startsWith('The stock')))) && !(d.has('base') && /^(?:Pay is quoted|The letter gives a range for the salary)/.test(n)) && !(d.has('bonusPct') && n.startsWith('The bonus is given in dollars')),
  );
  return d;
}

/** Words that show a newer email talks about a term, so the older email's figure may be out of date. */
const TOPICS: [RegExp, RegExp][] = [
  [/^base$/, /salary|\bbase\b|\bpay\b/i],
  [/^signOn/, SIGN_ON],
  [/^bonusPct$/, /(?<!sign[- ]?on )\bbonus|incentive/i],
  [/^relocation$/, RELOCATION],
  [/^repayMonths$/, REPAY_WORDS],
  [/^match$/, /40[13]|\bmatch/i],
  [/^ptoDays$/, VACATION],
  [/^startDate$/, /\bstart/i],
  [/^deadline$/, /deadline|\buntil\b|\bdecide|\bextend|more time/i],
  [/^(?:grantValue|optionCount|strikePrice|refresherValue|vestYears|cliffMonths|frequency|yearPercents)$/, /equity|stock|\bRSU|options?\b|\bgrant|\bvest/i],
  [/^metroId$|^workMode$/, /relocat|\boffice\b|remote|hybrid/i],
];
const UNCHANGED = /\b(?:stays?|remains?|unchanged|the same|as (?:it )?(?:was|before)|no change)\b/i;

/**
 * An email thread: the newest message holds, and the first one fills in what nobody has brought up since.
 * The messages between are often the candidate's own requests, so their figures are never used.
 */
function readThread(messages: string[]): Draft {
  const d = readOne(messages[0] ?? '');
  const first = readOne(messages[messages.length - 1] ?? '');
  const since = messages.slice(0, -1).flatMap((m) => readLines(m)).map((l) => l.s);
  const stale: string[] = [];
  // "We can do 95k" with no word on what it is for: no older figure is safe.
  const loose = readLines(messages[0] ?? '').some(({ s }) => amounts(s).length > 0 && !TOPICS.some(([, topic]) => topic.test(s)));
  const settled = (key: string) => {
    if (key === 'base' && since.some((s) => amounts(s).some((v) => v >= 15_000))) return false;
    if (loose && /^(?:signOn|signOnYear2|relocation|grantValue)$/.test(key)) return false;
    const topic = TOPICS.find(([keys]) => keys.test(key))?.[1];
    return !topic || since.every((s) => !topic.test(s) || UNCHANGED.test(s));
  };
  for (const f of first.finds) {
    if (d.has(f.key)) continue;
    if (!settled(f.key)) {
      stale.push(f.label.toLowerCase());
      continue;
    }
    d.finds.push(f);
    Object.assign(d.offer, pick(first.offer, OFFER_KEYS[f.key] ?? []));
    Object.assign(d.equity, pick(first.equity, EQUITY_KEYS[f.key] ?? []));
  }
  d.stockNamed ||= first.stockNamed;
  d.repayNamed ||= first.repayNamed;
  d.relocationNamed ||= first.relocationNamed;
  d.notes = [...d.notes, ...first.notes].filter((n) => !(d.has('metroId') && /City box yourself/.test(n)));
  d.note(`This is an email thread. The newest message was used first, and the oldest one only for what nobody has mentioned since.${stale.length ? ` A newer message also talks about these, so they are blank: ${stale.join(', ')}.` : ''}`);
  return d;
}

export function readLetter(text: string): LetterResult {
  const messages = emailMessages(text);
  const { offer, equity, finds, notes, stockNamed, repayNamed, relocationNamed } = messages.length > 1 ? readThread(messages) : readOne(text);
  const at = (f: LetterFind) => ORDER.indexOf(f.key);
  finds.sort((a, b) => at(a) - at(b));
  return { offer, equity, finds, notes: [...new Set(notes)], stockNamed, repayNamed, relocationNamed };
}

/**
 * Questions for the recruiter about what a letter leaves open: pay parts it never mentions,
 * and terms it names without the details that decide what they are worth. Built from which
 * values were found, never from the letter's own words.
 */
/** Asked about a term that is there, on this screen and on Next step. */
export const ASK_JOB_ENDS = 'If the company ends my job, can you confirm I would not repay the sign-on?';
export const ASK_MOVING_TAX = 'Is the relocation money before or after tax? If it is before tax, can you cover the tax on it?';
export const ASK_HEALTH = 'What day does health insurance start, and what would I pay each month?';

export function letterQuestions(result: LetterResult): string[] {
  const found = new Set(result.finds.map((f) => f.key));
  const q: string[] = [];
  const range = (what: string) => result.notes.some((n) => n.startsWith(what));
  if (!found.has('base')) q.push(range('The letter gives a range for the salary') ? 'The letter gives a salary range. What is my exact yearly base?' : 'What is the annual base salary?');

  q.push(
    found.has('bonusPct')
      ? `Is the ${result.offer.bonusPct}% bonus guaranteed in year 1, or a target that depends on performance? Is year 1 prorated?`
      : range('The bonus is given as a range') ? 'The bonus is given as a range. What percent should I expect in year 1, and what decides it?'
      : 'Is there an annual bonus, and what is the target?',
  );

  if (!found.has('signOn')) q.push('Is there a sign-on bonus?');
  else if (!found.has('repayMonths') && result.repayNamed) {
    q.push('The letter mentions repaying the sign-on bonus. For how long, and is it all of it or a prorated share?');
  } else if (!found.has('repayMonths')) {
    q.push('The letter gives a sign-on bonus but no repayment terms. If I leave early, do I repay it, and is it all of it or a prorated share?');
  } else q.push(ASK_JOB_ENDS);

  const rsu = found.has('grantValue');
  const options = found.has('optionCount');
  if (rsu || options || result.stockNamed) {
    if (!rsu && !options) q.push('The letter names stock but not its dollar value. What is the grant worth, and at which share price?');
    const missing = [
      found.has('vestYears') || found.has('yearPercents') ? '' : 'how long it vests over',
      found.has('cliffMonths') ? '' : 'whether there is a cliff',
      found.has('frequency') ? '' : 'how often shares vest',
    ].filter(Boolean);
    if (missing.length) {
      const terms = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(', ')} or ${missing[missing.length - 1]}`;
      q.push(`The letter names a stock grant but not ${terms}. ${missing.length === 1 ? 'What is it?' : 'What are they?'}`);
    }
    if (rsu) q.push('Which share price sets the number of units, and on what date does vesting start?');
    if (options) {
      if (!found.has('strikePrice')) q.push('What is the exercise price of the options?');
      q.push('What is the latest 409A value, how many shares are outstanding, and how long do I have to exercise if I leave?');
    }
  } else {
    q.push('Does the offer include any stock or options?');
  }

  if (!found.has('match')) q.push('Is there a 401(k) match, and when does it become mine?');
  q.push(found.has('relocation') ? ASK_MOVING_TAX : result.relocationNamed ? 'The letter offers relocation help but not the amount. What does it cover, and is it taxed?' : 'If I move for this job, is there relocation support?');
  if (!found.has('ptoDays')) q.push('How many days of paid time off are there?');
  // The reader has no field for the health premium, so this is always open.
  q.push(ASK_HEALTH);
  if (!found.has('workMode')) q.push('Is the role in the office, hybrid or remote?');
  if (!found.has('startDate')) q.push('What is the start date, and is it flexible?');
  if (!found.has('deadline')) q.push('By when do you need my answer?');
  return q;
}
