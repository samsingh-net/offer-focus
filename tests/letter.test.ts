import { describe, expect, it } from 'vitest';
import { findDate, readLetter } from '../src/engine/letter';

const LETTER = `Dear Jordan,

We are delighted to offer you the position of Software Engineer I at Quillfeather Systems, based in our Seattle office.

Your annual base salary will be $142,000, paid bi-weekly. You will be eligible for an annual performance bonus with a target of 10% of your base salary.

You will receive a sign-on bonus of $20,000, paid with your first paycheck. If you leave within 12 months of your start date, you agree to repay a prorated portion of the sign-on bonus.

We will also provide a relocation allowance of $7,500.

Subject to board approval, you will be granted restricted stock units (RSUs) with a value of $160,000. The RSUs vest over four years, with a one-year cliff, and quarterly thereafter.

You may participate in our 401(k) plan; the company will match 50% of your contributions up to 6% of your salary.

You will receive 20 days of paid time off per year.

Your start date will be July 13, 2026. This offer expires on June 1, 2026; please sign and return by then.`;

describe('readLetter', () => {
  const r = readLetter(LETTER);

  it('reads the cash pay', () => {
    expect(r.offer.base).toBe(142_000);
    expect(r.offer.bonusPct).toBe(10);
    expect(r.offer.signOn).toBe(20_000);
    expect(r.offer.relocation).toBe(7_500);
  });

  it('reads the sign-on repayment clause', () => {
    expect(r.offer.repayMonths).toBe(12);
    expect(r.offer.repayMode).toBe('prorated');
  });

  it('reads the stock grant and its vesting', () => {
    expect(r.equity.kind).toBe('rsu');
    expect(r.equity.grantValue).toBe(160_000);
    expect(r.equity.vestYears).toBe(4);
    expect(r.equity.cliffMonths).toBe(12);
    expect(r.equity.frequency).toBe('quarterly');
  });

  it('reads the match, time off, dates, role, company and city', () => {
    expect(r.offer.matchRatePct).toBe(50);
    expect(r.offer.matchLimitPct).toBe(6);
    expect(r.offer.ptoDays).toBe(20);
    expect(r.offer.startDate).toBe('2026-07-13');
    expect(r.offer.deadline).toBe('2026-06-01');
    expect(r.offer.role).toBe('Software Engineer I');
    expect(r.offer.metroId).toBe('seattle');
    expect(r.offer.company).toBe('Quillfeather Systems');
  });

  it('shows a quote for every value it found', () => {
    expect(r.finds.length).toBeGreaterThanOrEqual(14);
    for (const f of r.finds) expect(f.quote.length).toBeGreaterThan(0);
  });

  it('does not take a sign-on or stock amount as the base', () => {
    const only = readLetter('You will receive a sign-on bonus of $50,000. Your RSU grant is worth $200,000.');
    expect(only.offer.base).toBeUndefined();
    expect(only.offer.signOn).toBe(50_000);
    expect(only.equity.grantValue).toBe(200_000);
  });

  it('splits a two-year sign-on', () => {
    const two = readLetter('Your sign-on bonus totals $30,000: $20,000 paid in your first month and $10,000 paid after your 12 months anniversary.');
    expect(two.offer.signOn).toBe(20_000);
    expect(two.offer.signOnYear2).toBe(10_000);
  });

  it('refuses hourly pay and notes it instead', () => {
    const hourly = readLetter('Your base pay will be $45 per hour.');
    expect(hourly.offer.base).toBeUndefined();
    expect(hourly.notes.join(' ')).toMatch(/per hour/);
  });

  it('notes a grant given in units', () => {
    const units = readLetter('You will be granted 1,200 restricted stock units, vesting over 4 years.');
    expect(units.equity.grantValue).toBeUndefined();
    expect(units.notes.join(' ')).toMatch(/units/);
  });

  it('reads options with a count and exercise price', () => {
    const opts = readLetter('You will be granted an option to purchase 20,000 shares of common stock at an exercise price of $1.25 per share.');
    expect(opts.equity.kind).toBe('options');
    expect(opts.equity.optionCount).toBe(20_000);
    expect(opts.equity.strikePrice).toBe(1.25);
    expect(opts.equity.liquid).toBe(false);
  });

  it('reads $k amounts and returns nothing for empty text', () => {
    expect(readLetter('Base salary of $135k per year.').offer.base).toBe(135_000);
    const empty = readLetter('');
    expect(empty.finds).toEqual([]);
  });

  it('asks you to pick when two cities are named', () => {
    const two = readLetter('This role may be based in Austin or Boston.');
    expect(two.offer.metroId).toBeUndefined();
    expect(two.notes.join(' ')).toMatch(/more than one city/);
  });
});

describe('readLetter: figures go to the words they follow (review, 2026-12-14)', () => {
  it('does not take a bonus as the base', () => {
    const r = readLetter('Your target annual bonus is $20,000, paid on top of your base salary.');
    expect(r.offer.base).toBeUndefined();
  });

  it('does not take a stock grant or a later raise as the base', () => {
    const r = readLetter('Your base salary will be $120,000 and a stock grant of $200,000.');
    expect(r.offer.base).toBe(120_000);
    expect(r.equity.grantValue).toBe(200_000);
    expect(readLetter('Your base salary will be $95,000, rising to $105,000 after 12 months.').offer.base).toBe(95_000);
  });

  it('keeps the deadline and the start date apart in one sentence', () => {
    const a = readLetter('Please sign and return by June 10, 2026 so that you can start on August 3, 2026.');
    expect(a.offer.deadline).toBe('2026-06-10');
    expect(a.offer.startDate).toBe('2026-08-03');
    const b = readLetter('Your start date will be August 3, 2026, provided you accept by June 10, 2026.');
    expect(b.offer.startDate).toBe('2026-08-03');
    expect(b.offer.deadline).toBe('2026-06-10');
  });

  it('gives relocation its own figure', () => {
    const r = readLetter('You will receive a sign-on bonus of $10,000 and relocation assistance of $5,000.');
    expect(r.offer.signOn).toBe(10_000);
    expect(r.offer.relocation).toBe(5_000);
  });

  it('reads a figure written before its words (verifier, 2026-12-14)', () => {
    const r = readLetter('We are offering a $15,000 signing bonus and a $5,000 relocation allowance.');
    expect(r.offer.signOn).toBe(15_000);
    expect(r.offer.relocation).toBe(5_000);
    expect(readLetter('You will receive a $12,000 sign-on bonus.').offer.signOn).toBe(12_000);
    expect(readLetter('Your $96,000 base salary is paid twice a month, per year.').offer.base).toBe(96_000);
    const both = readLetter('You will receive a sign-on bonus of $10,000 and relocation assistance of $5,000.');
    expect(both.offer.relocation).toBe(5_000);
  });

  it('keeps a 401(k) percent out of the bonus, and a bonus percent out of the match', () => {
    const r = readLetter('You get a 401(k) match of 4% and an annual bonus up to 15%.');
    expect(r.offer.bonusPct).toBe(15);
    expect(r.offer.matchLimitPct).toBeUndefined();
  });

  it('notes stock it cannot value instead of staying silent', () => {
    expect(readLetter('You will receive equity of 50,000 shares.').notes.join(' ')).toMatch(/units|no dollar value/);
    expect(readLetter('Stock worth $200,000 vests over 4 years.').equity.grantValue).toBe(200_000);
  });
});

describe('findDate', () => {
  it('reads common formats', () => {
    expect(findDate('on June 15, 2026')).toBe('2026-06-15');
    expect(findDate('on 15 June 2026')).toBe('2026-06-15');
    expect(findDate('by 6/15/2026')).toBe('2026-06-15');
    expect(findDate('2026-06-15')).toBe('2026-06-15');
    expect(findDate('soon')).toBeNull();
  });
});

describe('readLetter sweep fixes', () => {
  const eq = (t: string) => readLetter(t).equity;
  it('reads a multi-year cliff in years', () => {
    expect(eq('You will receive $200,000 in RSUs vesting over four years with a 2-year cliff.').cliffMonths).toBe(24);
  });
  it('reads an 18-month cliff', () => {
    expect(eq('You will receive $200,000 in RSUs vesting over four years with an 18-month cliff.').cliffMonths).toBe(18);
  });
  it('does not take 401(k) match vesting as the equity schedule', () => {
    const e = eq('Your 401(k) match vests over three years with a 3-year cliff. You will receive $200,000 in RSUs vesting over four years.');
    expect(e.vestYears).toBe(4);
    expect(e.cliffMonths).not.toBe(36);
  });
  it('lists each note once when equity is found', () => {
    const notes = readLetter('You will receive RSUs. Stock options are mentioned too. You will receive RSUs.').notes;
    expect(new Set(notes).size).toBe(notes.length);
  });
});

describe('company stops at the end of its sentence (round 4 check, 2026-12-15)', () => {
  it('does not run into the next sentence', () => {
    const r = readLetter('We are pleased to offer you the position of Data Analyst at Brightfold Labs.\nYour annual base salary will be $98,000.');
    expect(r.offer.company).toBe('Brightfold Labs');
    const s = readLetter('We are excited for you to join Acme Robotics. Your start date is August 3, 2026.');
    expect(s.offer.company).toBe('Acme Robotics');
  });

  it('keeps an abbreviation inside the name', () => {
    expect(readLetter('Welcome to Birch & Co. Inc. as an analyst.').offer.company).toMatch(/^Birch & Co/);
  });
});

describe('company lead-in words', () => {
  it('never takes ordinary words after "join" as a company', () => {
    expect(readLetter('We hope you will join the team as an analyst.').offer.company).toBeUndefined();
  });
});

describe('company names with abbreviations (code review, 2026-12-15)', () => {
  it('keeps initials and Co./Inc. inside a name, and still stops at a sentence end', () => {
    expect(readLetter('We are pleased to extend an offer of employment with J.P. Morgan Chase. Your base salary will be $95,000.').offer.company).toBe('J.P. Morgan Chase');
    expect(readLetter('Welcome to U.S. Bank as an analyst.').offer.company).toBe('U.S. Bank');
    expect(readLetter('Welcome to Birch & Co. Inc. as an analyst.').offer.company).toBe('Birch & Co. Inc.');
    expect(readLetter('We offer you the position of Data Analyst at Brightfold Labs.\nYour annual base salary will be $98,000.').offer.company).toBe('Brightfold Labs');
  });
});

describe('a short form at the end of a sentence', () => {
  it('stops before the next sentence', () => {
    expect(readLetter('We are pleased to offer you employment with Brightfold Labs Inc. Your base salary will be $98,000.').offer.company).toBe('Brightfold Labs Inc.');
  });

  it('shows an exercise price with cents', () => {
    const r = readLetter('You will be granted an option to purchase 24,000 shares at an exercise price of $2.50 per share.');
    expect(r.finds.find((f) => f.key === 'strikePrice')?.display).toBe('$2.50 a share');
  });

});

describe('who repays whom, and how much', () => {
  const bonus = 'You will receive a sign-on bonus of $20,000. ';
  const read = (rest: string) => readLetter(bonus + rest).offer;

  it.each(['prorated', 'pro-rated', 'pro rated', 'pro rata', 'pro-rata'])('reads "%s" as a share, not all of it', (word) => {
    const o = read(`If you leave within 12 months, you must repay a ${word} portion of the sign-on bonus.`);
    expect([o.repayMonths, o.repayMode]).toEqual([12, 'prorated']);
  });

  it('reads "will not be pro-rated" as all of it', () => {
    const o = read('If you leave within 12 months, you must repay the sign-on bonus, which will not be pro-rated.');
    expect([o.repayMonths, o.repayMode]).toEqual([12, 'full']);
  });

  it.each([
    'We will reimburse your moving expenses within 6 months.',
    'If you relocate, we will reimburse you for moving costs within 6 months.',
    'The company will reimburse relocation expenses submitted within 6 months of your start date.',
    'We will reimburse your home office costs within 6 months.',
  ])('does not read a company promise as a debt: %s', (line) => {
    expect(read(line).repayMonths).toBeUndefined();
  });

  it.each(['you will reimburse the company for the sign-on bonus', 'you agree to reimburse us for the bonus', 'you will be required to reimburse the full bonus'])(
    'still reads a real debt: %s',
    (line) => {
      expect(read(`If you leave within 12 months, ${line}.`).repayMonths).toBe(12);
    },
  );
});
