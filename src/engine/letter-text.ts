/**
 * Turns pasted letter text into clean sentences, and finds amounts and dates in them.
 * Knows nothing about pay: src/engine/letter.ts decides what each figure means.
 */

export interface Line {
  /** One sentence, with numbers written twice shortened: "Five Thousand Dollars ($5,000)" is "$5,000". A heading run into it is kept in front: "Salary. $90,000 a year" becomes "Salary: $90,000 a year". */
  s: string;
  /** The heading it stands under, or ''. */
  head: string;
  /** The sentence before it in the same paragraph, or ''. */
  prev: string;
}

/** A month, in full or short: "June", "Jun", "Sept." */
const MONTH = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?';
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const monthNumber = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;

const SMALL = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const NUMBER_WORDS: Record<string, number> = { ...Object.fromEntries(SMALL.map((w, i) => [w, i])), 'twenty-one': 21, 'twenty-four': 24, 'twenty-five': 25, thirty: 30, 'thirty-six': 36 };
/** A whole number in digits or in a word, for use inside a pattern. Read it with wordOrNumber. */
export const COUNT = `(?:\\d{1,3}(?:\\.\\d+)?|${Object.keys(NUMBER_WORDS).sort((a, b) => b.length - a.length).join('|')})`;

export function wordOrNumber(token: string): number {
  const n = Number(token);
  return Number.isFinite(n) ? n : (NUMBER_WORDS[token.toLowerCase()] ?? NaN);
}

export const STATES =
  'AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming'
    .split(',')
    .map((s) => [s.slice(0, 2), s.slice(3)] as const);

// ---------------------------------------------------------------- Clean-up

/** Marks damaged by copying, words cut at a line end, and numbers written twice: "Five Thousand Dollars ($5,000)". */
function repair(text: string): string {
  const word = '(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|and|dollars|percent)';
  return text
    .replace(/\r/g, '')
    .replace(/[\u00a0\u2007\u2009\u202f]/g, ' ')
    .replace(/[\u2010\u2011]/g, '-')
    .replace(/â€™|[\u2018\u2019]/g, "'")
    .replace(/â€œ|â€\u009d|[\u201c\u201d]/g, '"')
    .replace(/â€“|â€”/g, '–')
    // Bullets that turned into other characters when copied.
    .replace(/^[ \t]*[\uE000-\uF8FF\u00FC\u00E0\u00A7\u25CF\u25AA\u2023o][ \t]+(?=\S)/gm, '• ')
    // "$76,\n500" and "incen-\ntive".
    .replace(/(\$\s?\d{1,3}(?:,\d{3})*,)[ \t]*\n[ \t]*(?=\d{3}\b)/g, '$1')
    .replace(/([a-z]{2})-[ \t]*\n[ \t]*(?=[a-z]{2})/g, '$1')
    .replace(new RegExp(`\\b${word}(?:[\\s-]${word})*\\s\\((\\$?\\d[\\d,.]*%?)\\)`, 'gi'), '$1')
    .replace(new RegExp(`\\b(${SMALL.slice(1).join('|')}) per ?cent\\b\\.?(?= of\\b)|\\b(${SMALL.slice(1).join('|')}) per ?cent\\b`, 'gi'), (_, a?: string, b?: string) => `${wordOrNumber(a ?? b ?? '')}%`)
    .replace(/(\d) per ?cent\b/gi, '$1%')
    // "two weeks (10 days)" is 10 days.
    .replace(new RegExp(`\\b(?:${SMALL.join('|')}|\\d) weeks? \\((\\d{1,2} (?:working |business )?days)\\)`, 'gi'), '$1')
    // "75 cents on each dollar" is 75%.
    .replace(/\b(\d{1,3})\s+cents\s+(?:on|for|per)\s+(?:the|each|every|a)\s+dollar\b/gi, '$1%');
}

const STATE_LINE = new RegExp(`^(?:${STATES.map(([code, name]) => `${code}|${name}`).join('|')}|DC|D\\.C\\.|District of Columbia)(?:,? \\d{5}(?:-\\d{4})?)?,?$`);
const TOWN_LINE = /^[A-Z][A-Za-z.'-]+(?: [A-Z][A-Za-z.'-]+){0,3},?$/;
const PLACE_LABEL = /^(?:(?:primary |office |job )?(?:work )?(?:location|address|site)|city|state|town|office|country|where|duty station)(?:\s*\(.*\))?:?$/i;

/** Page headers and footers copied along with a PDF's text cut sentences in half. The first copy stays, the rest go. */
function dropPageMarks(lines: string[]): string[] {
  const count = new Map<string, number>();
  for (const l of lines) count.set(l.trim(), (count.get(l.trim()) ?? 0) + 1);
  const seen = new Set<string>();
  const isMark = (l: string) => {
    const t = l.trim();
    if (/^(?:.* {3,})?page \d+(?: of \d+)?$/i.test(t)) return true;
    if (t.length < 12 || (count.get(t) ?? 0) < 3) return false;
    const again = seen.has(t);
    seen.add(t);
    return again || seen.size > 1;
  };
  const out: string[] = [];
  let gap: string[] = [];
  let cut = false;
  for (const l of lines) {
    if (isMark(l)) cut = true;
    else if (!l.trim()) gap.push(l);
    else {
      // Blank lines around a page break are not the end of a paragraph.
      if (!cut || /[.:;!?]$/.test(out[out.length - 1]?.trim() ?? '.')) out.push(...gap);
      [gap, cut] = [[], false];
      out.push(l);
    }
  }
  return out;
}

/** A row of labels over one row of values: "Start   Reply by" / "6/7/2027   4/1/2027". With more rows under it, which one is yours is not certain. */
function headedRow(lines: string[]): string[] {
  const cellsOf = (l = '') => l.trim().split(/\t+| {3,}/).map((c) => c.trim()).filter(Boolean);
  const isValue = (c: string) => /^(?:\$|USD)?\s?\d/.test(c) || findDate(c) !== null;
  const out = [...lines];
  for (let i = 0; i + 1 < lines.length; i++) {
    const [labels, values, below] = [cellsOf(lines[i]), cellsOf(lines[i + 1]), cellsOf(lines[i + 2])];
    if (labels.length < 2 || labels.length !== values.length || labels.some((c) => /\d/.test(c)) || !values.every(isValue) || below.length > 1) continue;
    out[i] = labels.map((l, k) => `${l}: ${values[k]}.`).join('\n');
    out[i + 1] = '';
  }
  return out.join('\n').split('\n');
}

const HAS_MONEY = /\$\s?\d|\bUSD\b/;

/** A table row becomes "Label: value." A row of several amounts (pay by year, a scale of grades) says nothing certain, so it is left out. */
function rows(lines: string[]): string[] {
  // In a table with a "Current" and a "New" column, only the new one is the offer.
  let fromEnd = -1;
  return lines.map((line) => {
    // A town and its state in two cells are one place.
    const cells = line.trim().split(/\t+| {3,}/).map((c) => c.trim()).filter(Boolean).reduce<string[]>((out, c) => {
      const town = out[out.length - 1];
      if (town && STATE_LINE.test(c) && TOWN_LINE.test(town) && !PLACE_LABEL.test(town)) out[out.length - 1] = `${town.replace(/,$/, '')}, ${c}`;
      else out.push(c);
      return out;
    }, []);
    if (cells.length < 2) {
      if (!cells.length) fromEnd = -1;
      return line;
    }
    const now = cells.findIndex((c) => /^(?:new|proposed|offered)\b/i.test(c));
    if (now >= 0 && cells.some((c) => /^(?:current|old|previous|present|existing)\b/i.test(c))) {
      fromEnd = cells.length - 1 - now;
      return '';
    }
    const [label = '', ...rest] = cells;
    if (/[.!?]$/.test(label)) return cells.join('\n');
    const value = fromEnd >= 0 && rest.length > 1 ? (cells[cells.length - 1 - fromEnd] ?? '') : rest.join(', ');
    if (fromEnd < 0 && rest.filter((c) => HAS_MONEY.test(c)).length > 1) return '';
    return `${label.replace(/:$/, '')}: ${value}${/[.;!?]$/.test(value) ? '' : '.'}`;
  });
}

const PAY_LABEL = /^(?=.{3,45}$)(?!.*[.!?$]$)(?=[A-Z]).*\b(?:salary|pay|wages?|rate|bonus|sign[- ]?on|relocation|incentive|stipend|compensation)\b[^.]*$/i;
const AMOUNT_ONLY = /^(?=.*(?:\$|USD))(?:USD\s?|\$\s?)?\d[\d,]*(?:\.\d+)?\s?(?:USD)?(?:\s?(?:\/|per|a|an|each)\s?\w+|\s(?:annual(?:ly)?|monthly|hourly))?\.?$/i;

/** Form layouts put a label and its amount on separate lines, in either order: "Base Salary" / "$90,000", or "$90,000" / "Base Salary". */
function labelledAmounts(lines: string[]): string[] {
  const out = [...lines];
  const filled = lines.map((l, i) => ({ l: l.trim(), i })).filter(({ l }) => l);
  const kind = (l = '') => (AMOUNT_ONLY.test(l) ? 'amount' : PAY_LABEL.test(l) ? 'label' : '');
  for (let k = 0; k < filled.length; k++) {
    // The first line of the run says which order the whole run is in.
    const [a, b] = [filled[k], filled[k + 1]];
    if (!a || !b || !kind(a.l) || !kind(b.l) || kind(a.l) === kind(b.l)) continue;
    const [label, amount] = kind(a.l) === 'label' ? [a, b] : [b, a];
    out[a.i] = `${label.l.replace(/:$/, '')}: ${amount.l.replace(/\.$/, '')}.`;
    out[b.i] = '';
    k++;
  }
  return out;
}

/** "Redmond" on one line and "Washington" on the next are one place, and the state is not the city of that name. */
function places(lines: string[]): string[] {
  const out = [...lines];
  const filled = lines.map((l, i) => ({ l: l.trim(), i })).filter(({ l }) => l);
  for (let k = 0; k + 1 < filled.length; k++) {
    const [town, state, above] = [filled[k], filled[k + 1], filled[k - 1]];
    if (!town || !state || !STATE_LINE.test(state.l) || !TOWN_LINE.test(town.l) || PLACE_LABEL.test(town.l)) continue;
    const label = above && PLACE_LABEL.test(above.l) ? above : undefined;
    out[town.i] = `${label ? 'Location: ' : ''}${town.l.replace(/,$/, '')}, ${state.l.replace(/^D\.C\.|^District of Columbia/, 'DC').replace(/,? \d{5}.*$|,$/, '')}.`;
    out[state.i] = '';
    if (label) out[label.i] = '';
    k++;
  }
  return out;
}

/** A town and its state in two labelled boxes: "City: Redmond" / "State: Washington". */
function cityAndState(text: string): string {
  return text.replace(/^[ \t]*(?:Work )?City:[ \t]*([A-Z][\w.' -]+?)\.?[ \t]*\n+[ \t]*State(?:\/Province)?:[ \t]*([A-Z][\w ]+?)\.?[ \t]*$/gim, 'Location: $1, $2.');
}

/** Breaks lines inside sentences are undone here: letters copied from a PDF have one at the end of every line. */
function joinWrapped(lines: string[]): string[] {
  const out: string[] = [];
  let last = '';
  for (const line of lines.map((l) => l.trim())) {
    // The line before stops in the middle of something: "will be", "no later than December".
    const cut = last.length > 12 && new RegExp(` (?:of|to|a|an|the|is|and|for|with|by|at|in|on|or|your|our|be|first|next|than|${MONTH})$`).test(last);
    const carriesOn = line !== '' && (last.length > 45 || cut) && !(/^(?:\$|USD|\d)/.test(line) ? /[.;!?]$/ : /[.:;!?]$/).test(last) && !/^(?:[•*\-–]|[^:.]{1,30}:)/.test(line);
    const wrapped = last !== '' && (/^(?:[a-z]|\(\d)/.test(line) ? !/[.;!?]$/.test(last) : carriesOn);
    if (wrapped) out[out.length - 1] += ` ${line}`;
    else out.push(line);
    last = line;
  }
  return out;
}

const NUMBERING = /^(?:[•*\-–]\s*|(?:\d{1,2}[.)]|\([a-z0-9]{1,3}\)|[a-z]\)|[A-Z]\.\d{1,2}|(?:FIRST|SECOND|THIRD|FOURTH|FIFTH|SIXTH|SEVENTH|EIGHTH|NINTH|TENTH):)\s+)/;
/** "Salary. Your base salary is ..." A company or a person's title before the full stop is not a heading. */
const RUN_IN = /^([A-Z][\w'&/()-]*(?: [\w'&/()-]+){0,3})\.\s+(?=\S)/;
const NOT_A_HEADING = /\b(?:is|are|will|was|has|have|we|you|I|Mr|Ms|Mrs|Dr|St|No|Inc|LLC|LLP|Co|Corp|Ltd|Labs)$|\b(?:is|are|will|we|you|your|days?|weeks?)\b/i;
/** Someone else's figures, to show how a rule works. */
const EXAMPLE = /^(?:Examples?|Illustration|For (?:example|instance|illustration)|As an example|Hypothetical)\b|^An employee\b/i;

const isHeading = (line: string) => line.length <= 50 && /^[A-Z]/.test(line) && !/[.;,!?]$/.test(line) && !/\$|\d%|: ?\S/.test(line) && line.split(' ').length <= 7;

/** The letter as sentences, each with its heading and the sentence before it. */
export function readLines(text: string): Line[] {
  let laid = dropPageMarks(repair(text).split('\n'));
  laid = rows(headedRow(laid)).join('\n').split('\n');
  laid = joinWrapped(cityAndState(places(labelledAmounts(laid)).join('\n')).split('\n'));
  const out: Line[] = [];
  let head = '';
  let used = false; // the heading already has text under it, so the next blank line ends its reach
  for (const raw of laid) {
    const line = raw.replace(NUMBERING, '').replace(/\s+/g, ' ').trim();
    if (!line) {
      if (used) head = '';
      continue;
    }
    if (EXAMPLE.test(line)) continue;
    if (isHeading(line)) {
      out.push({ s: line, head: '', prev: '' });
      [head, used] = [line.replace(/:$/, ''), false];
      continue;
    }
    used = true;
    const run = RUN_IN.exec(line)?.[1];
    const whole = run && !NOT_A_HEADING.test(run) ? `${run}: ${line.slice(run.length + 1).trim()}` : line;
    let prev = '';
    for (const part of whole.split(/(?<=[.;!?])(?<!\b(?:[ap]\.m|Mr|Ms|Mrs|Dr|St)\.)\s+(?=[A-Z(•\-\d])/)) {
      const s = part.trim();
      if (!s || EXAMPLE.test(s)) continue;
      out.push({ s, head, prev });
      prev = s;
    }
  }
  return out;
}

/** An email thread as separate messages, newest first. A plain letter is one message. */
export function emailMessages(text: string): string[] {
  const lines = text.replace(/\r/g, '').split('\n').map((l) => l.replace(/^(?:\s*>)+ ?/, ''));
  const out: string[][] = [[]];
  lines.forEach((line, i) => {
    const header = /^\s*From: /.test(line) && lines.slice(i + 1, i + 4).some((l) => /^\s*(?:Sent|To|Date): /.test(l));
    if (out.some((m) => m.some((l) => l.trim() && !/^\s*(?:From|To|Cc|Date|Sent|Subject|Re): /i.test(l))) && (/^\s*On .{8,100} wrote:\s*$/.test(line) || /^\s*-+ ?(?:Original|Forwarded) message ?-+\s*$/i.test(line) || header)) out.push([]);
    out[out.length - 1]?.push(line);
  });
  return out.map((m) => m.join('\n')).filter((m) => m.trim());
}

// ---------------------------------------------------------------- Amounts

export interface Amount {
  /** Whole dollars. */
  v: number;
  /** With cents, for an hourly rate or a paycheck. */
  exact: number;
  i: number;
  end: number;
}

/** Dollar amounts with where each stands: $95,000 / $95k / $1.2 million / USD 95,000 / 95,000.00 USD / 95k. */
export function amountsAt(sentence: string): Amount[] {
  const out: Amount[] = [];
  const re = /(?:\$|USD\s?)\s?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(k\b|thousand\b|m\b|million\b)?|(?<![\d.,$])(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s?(?:USD|dollars)\b|(?<![\d.,$/-])(?!40[13]k)(\d{2,3})(\.\d+)?(k)\b/gi;
  for (const m of sentence.matchAll(re)) {
    const unit = (m[3] ?? m[8] ?? '').toLowerCase();
    const scale = unit === 'k' || unit === 'thousand' ? 1_000 : unit ? 1_000_000 : 1;
    const exact = Number(`${(m[1] ?? m[4] ?? m[6] ?? '').replace(/,/g, '')}${m[2] ?? m[5] ?? m[7] ?? ''}`) * scale;
    const i = m.index ?? 0;
    if (Number.isFinite(exact)) out.push({ v: Math.round(exact), exact, i, end: i + m[0].length });
  }
  return out;
}

/** Every dollar amount in a sentence, in whole dollars. */
export const amounts = (sentence: string): number[] => amountsAt(sentence).map((a) => a.v);

/**
 * Amounts that follow a phrase closely (within `window` characters of its end), so in
 * "a $20,000 bonus on top of your base salary of $100,000" the base is $100,000, not $20,000.
 */
export function amountsAfter(sentence: string, phrase: RegExp, min: number, max: number, window = 90): number[] {
  const m = phrase.exec(sentence);
  if (!m) return [];
  const end = m.index + m[0].length;
  const all = amountsAt(sentence).filter((a) => a.v >= min && a.v <= max);
  // "a $15,000 signing bonus": a figure written directly before the words belongs to them and comes first.
  const before = all.filter((a) => a.end <= m.index && /^\s*(?:in\s+|of\s+|-\s*)?(?:a\s+|an\s+|one-time\s+|annual\s+|cash\s+)*$/i.test(sentence.slice(a.end, m.index)));
  const after = all.filter((a) => a.i >= m.index && a.i - end <= window);
  return [...before.slice(-1), ...after].map((a) => a.v);
}

export const money = (value: number): string => `$${value.toLocaleString('en-US', Number.isInteger(value) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ---------------------------------------------------------------- Dates

const MONTH_DAY = new RegExp(`\\b(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d{2})\\b`, 'i');
const DAY_MONTH = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH}),?\\s+(20\\d{2})\\b`, 'i');
const FULL_DATE = `\\b20\\d{2}-\\d{1,2}-\\d{1,2}\\b|\\b\\d{1,2}/\\d{1,2}/20\\d{2}\\b|${MONTH_DAY.source}|${DAY_MONTH.source}`;
/** "Friday, April 24" with no year. Not the first half of "July 6-23, 2027". */
const NO_YEAR = `(?:\\b(Sun|Mon|Tues?|Wed(?:nes)?|Thu(?:rs)?|Fri|Sat(?:ur)?)(?:day)?,? )?\\b(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!,?\\s+20\\d{2}|\\s?[-–]\\s?\\d|[\\d/])`;

const pad = (n: number) => String(n).padStart(2, '0');

/** Dates written as "June 15, 2026", "Jun 15, 2026", "15 June 2026", "6/15/2026" or "2026-06-15", as yyyy-mm-dd. */
export function findDate(sentence: string): string | null {
  const day = (y: string | undefined, m: number, d: string | undefined) =>
    Number(y) >= 2000 && Number(y) <= 2100 && m >= 1 && m <= 12 && Number(d) >= 1 && Number(d) <= 31 ? `${y}-${pad(m)}-${pad(Number(d))}` : null;
  let m = /\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/.exec(sentence);
  if (m) return day(m[1], Number(m[2]), m[3]);
  m = /\b(\d{1,2})\/(\d{1,2})\/(20\d{2})\b/.exec(sentence);
  if (m) return day(m[3], Number(m[1]), m[2]);
  m = MONTH_DAY.exec(sentence);
  if (m) return day(m[3], monthNumber(m[1] ?? ''), m[2]);
  m = DAY_MONTH.exec(sentence);
  return m ? day(m[3], monthNumber(m[2] ?? ''), m[1]) : null;
}

export interface DateFound {
  iso: string;
  i: number;
  end: number;
  /** The letter gave no year: it is the first such day after the letter's own date. */
  yearGuessed: boolean;
}

/** Every date in a sentence, in order. A date with no year is read only when the letter's own date is known. */
export function datesAt(sentence: string, written: string | null): DateFound[] {
  const out: DateFound[] = [];
  for (const m of sentence.matchAll(new RegExp(FULL_DATE, 'gi'))) {
    const iso = findDate(m[0]);
    if (iso) out.push({ iso, i: m.index ?? 0, end: (m.index ?? 0) + m[0].length, yearGuessed: false });
  }
  if (written) {
    for (const m of sentence.matchAll(new RegExp(NO_YEAR, 'g'))) {
      const i = m.index ?? 0;
      if (out.some((d) => i < d.end && i + m[0].length > d.i)) continue;
      const monthDay = `${pad(monthNumber(m[2] ?? ''))}-${pad(Number(m[3]))}`;
      const year = Number(written.slice(0, 4)) + (monthDay < written.slice(5) ? 1 : 0);
      const at = new Date(`${year}-${monthDay}T00:00:00Z`);
      // A weekday that does not fit means the year is not the one we think.
      const fits = !Number.isNaN(at.getTime()) && (!m[1] || WEEKDAYS[at.getUTCDay()] === m[1].slice(0, 3).toLowerCase());
      if (fits) out.push({ iso: `${year}-${monthDay}`, i, end: i + m[0].length, yearGuessed: true });
    }
  }
  return out.sort((a, b) => a.i - b.i);
}

/** The day the letter was written: a date on a line of its own, or after "Date:" or "Issued". */
export function writtenOn(text: string): string | null {
  const own = new RegExp(`^\\W*(?:(?:letter |offer )?(?:date|dated|issued|sent)\\b\\W*)?(?:\\w{3,9},? )?(?:${FULL_DATE})(?: at \\d.*)?\\W*$`, 'i');
  for (const line of repair(text).split('\n')) if (own.test(line.trim())) return findDate(line);
  return null;
}

export function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
