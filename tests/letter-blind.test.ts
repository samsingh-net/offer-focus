import { describe, expect, it } from 'vitest';
import { readLetter } from '../src/engine/letter';

/**
 * Wordings and layouts the reader got wrong or missed in a blind test on 60 unseen letters (2026-12-23).
 * Every text here is made up and is not taken from the test letters.
 */
const offer = (text: string) => readLetter(text).offer;
const equity = (text: string) => readLetter(text).equity;
const notes = (text: string) => readLetter(text).notes.join(' ');

describe('a town on one line and its state on the next', () => {
  const layouts: [string, (town: string, state: string) => string][] = [
    ['three lines', (t, s) => `${t}\n${s}\nUnited States`],
    ['a label above', (t, s) => `Work Location\n${t}\n${s}\nUnited States`],
    ['blank lines between', (t, s) => `${t}\n\n${s}\n\nUnited States`],
    ['a ZIP code', (t, s) => `${t}\n${s} 98052`],
    ['two labelled boxes', (t, s) => `City: ${t}\nState: ${s}`],
    ['two labels on their own lines', (t, s) => `City\n${t}\nState\n${s}`],
    ['two table cells', (t, s) => `${t}\t${s}\tUnited States`],
    ['a wrapped sentence', (t, s) => `You will be based in the ${t} office\n${s}`],
    ['the state first', (t, s) => `You will be based in ${s}, at our ${t} site.`],
  ];
  it.each(layouts)('%s: the state is never the city of that name', (_, layout) => {
    for (const town of ['Redmond', 'Spokane', 'Walla Walla']) expect(offer(layout(town, 'Washington')).metroId).not.toBe('washington');
    for (const town of ['Buffalo', 'White Plains', 'Saratoga Springs']) expect(offer(layout(town, 'New York')).metroId).not.toBe('new-york');
  });

  it('the town still gives its metro, and the two real cities are still read', () => {
    expect(offer('Work Location\nRedmond\nWashington\nUnited States').metroId).toBe('seattle');
    expect(offer('Location\nNew York\nNew York\nUnited States').metroId).toBe('new-york');
    expect(offer('Location\nWashington\nDistrict of Columbia').metroId).toBe('washington');
    expect(offer('You will work in our New York office.').metroId).toBe('new-york');
    expect(offer('You will be based in Washington.').metroId).toBeUndefined();
  });

  it('a street address alone does not say where the job is', () => {
    const text = 'Ines Falk\n48 Birch Road, Austin, TX 78701\nDear Ines,\nWe are pleased to offer you a role.';
    expect(offer(text).metroId).toBeUndefined();
    expect(notes(text)).toMatch(/street address/);
  });
});

describe('pay by the month, the paycheck or the hour', () => {
  it.each([
    ['the amount below', 'Monthly Salary\n6,500.00 USD\nThis is a 10-week summer internship.'],
    ['the amount above', '6,500.00 USD\nMonthly Salary\nThis is a 10-week summer internship.'],
  ])('a monthly salary with %s the label is a note, not a yearly base', (_, text) => {
    expect(offer(text).base).toBeUndefined();
    expect(notes(text)).toMatch(/for each month: \$6,500, which comes to \$78,000 over 12 months/);
    expect(notes(text)).toMatch(/part of a year/);
  });

  it('fills the yearly figure only for a steady job, and says how it got there', () => {
    const text = 'This is a regular full-time position. You will be paid $3,000 every two weeks.';
    expect(offer(text).base).toBe(78_000);
    expect(notes(text)).toMatch(/worked out from \$3,000 for each two weeks/);
    for (const short of ['It is a co-op position.', 'The role runs for 9 months.', 'You will work the academic year.']) expect(offer(`${text} ${short}`).base).toBeUndefined();
  });

  it('gives an hourly rate its yearly equal in a note, at the hours in the letter', () => {
    expect(notes('You will be paid $30.00 per hour. Your schedule is 36 hours per week.')).toMatch(/\$56,160 over 52 weeks of 36 hours/);
  });

  it.each([
    ['Full-time. The team lead is paid $9,000 a month. Your pay: $6,000 a month.', 72_000],
    ['Full-time position. Rent subsidy: we pay $2,000 per month.', undefined],
    ['Item\tAmount\tWhen\nBase salary\t$90,000\tEvery two weeks', 90_000],
  ])('%s', (text, want) => expect(offer(text).base).toBe(want));
});

describe('the salary is not another figure in the letter', () => {
  it.each([
    ['You will be paid $71,000 a year.', 71_000],
    ['Compensation shall be Seventy Thousand Five Hundred Dollars ($70,500) per annum.', 70_500],
    ['Your annual base salary will be $71,\n500, paid weekly.', 71_500],
    ['You will earn $58,000 per year. Life insurance: two times your salary, or $116,000.', 58_000],
    ['Severance is eight weeks of base salary (about $18,000). Base compensation. $117,000 per year.', 117_000],
    ['Total compensation: $150,000 a year. Base salary: $100,000.', 100_000],
    ['Example 1. An employee with a salary of $120,000 leaves after a year.\nSalary: $80,000', 80_000],
    ['Our earlier letter, which offered a base salary of $70,000, is withdrawn. Your base salary is $74,000.', 74_000],
    ['Your annual base salary will be increased from $70,000 to $74,000.', undefined],
    ['Your base salary is $80,000. Your base salary is $88,000.', undefined],
  ])('%s', (text, want) => expect(offer(text).base).toBe(want));

  it('says when it saw two salaries', () => {
    expect(notes('Your base salary is $80,000. Your base salary is $88,000.')).toMatch(/more than one salary: \$80,000 .* and \$88,000/);
  });
});

describe('tables', () => {
  it('takes the new column of a change of job', () => {
    const text = 'Item          Current       New\nPay           $22.00/hr     $61,000/yr\nBonus         none          target 5% of salary';
    expect(offer(text)).toMatchObject({ base: 61_000, bonusPct: 5 });
  });

  it('pairs one row of labels with one row of values, but not with several rows', () => {
    expect(offer('Start       Reply by\n6/7/2027    4/1/2027')).toMatchObject({ startDate: '2027-06-07', deadline: '2027-04-01' });
    expect(offer('City          Annual salary   Sign-on\nDenver, CO    $85,000         $7,000\nTampa, FL     $79,000         $5,000').base).toBeUndefined();
  });

  it('reads tabs, amounts with USD after them, and a split by year', () => {
    const text = 'Total Base Pay\t91,000.00 USD Annual\nOne-Time Payment\tNew Hire Bonus 9,000.00 USD\nHire Date\t07/12/2027\nStock\t60,000.00 USD in RSUs\nSchedule\tYear 1: 40%   Year 2: 30%   Year 3: 20%   Year 4: 10%'.replace(/ {3}/g, '\t');
    expect(offer(text)).toMatchObject({ base: 91_000, signOn: 9_000, startDate: '2027-07-12' });
    expect(equity(text)).toMatchObject({ grantValue: 60_000, yearPercents: [40, 30, 20, 10], vestYears: 4 });
  });

  it('drops page headers that cut a sentence in half', () => {
    const mark = 'Farrow Mills, Inc.   Offer of Employment\n';
    const text = `${mark}\nYour salary is $70,000 a year. We pay a sign-on bonus of $5,000 after your first ninety days of\n\n${mark}Page 2 of 3\n${mark}\nservice. You must repay it if you leave within 18 months.\n${mark}`;
    expect(offer(text)).toMatchObject({ company: 'Farrow Mills, Inc.', signOn: 5_000, repayMonths: 18 });
  });
});

describe('bonus and sign-on', () => {
  it.each([
    ['You take part in the annual incentive plan. Your target is eight percent (8%) of pay.', 8],
    ['The performance bonus pays between 0% and 20%, with a target of 10%.', 10],
    ['Your bonus has a company part with a target of 4% and a personal part with a target of 6%, for a combined target of 10%.', 10],
    ['The bonus target is 12% of salary in Boston and 9% of salary elsewhere.', undefined],
    ['You are eligible for our bonus plan, which paid 11% last year.', undefined],
    ['Bonus: 10% of base salary target; company match is 5%.', 10],
  ])('%s', (text, want) => expect(offer(text).bonusPct).toBe(want));

  it('says when the bonus is in dollars', () => {
    expect(notes('Your annual bonus will be no less than $20,000.')).toMatch(/in dollars \(\$20,000/);
  });

  it.each([
    ['You will receive a sign-on bonus in two payments: $4,000 on your first pay date and $4,000 on your six-month anniversary.', [8_000, undefined]],
    ['You will receive a sign-on bonus in two payments: $4,000 at the start and $6,000 on your first anniversary.', [4_000, 6_000]],
    ['Signing payments. $30,000 in total.', [30_000, undefined]],
    ['We will make you a joining payment of $6,000.', [6_000, undefined]],
    ['Your sign-on bonus will be increased by $2,000, from $5,000 to $7,000.', [undefined, undefined]],
    ['Your sign-on bonus is $5,000 if you accept by May 1, 2027, otherwise $2,000.', [undefined, undefined]],
    ['Please sign one copy. We budget $5,000 for desks.', [undefined, undefined]],
  ])('%s', (text, want) => expect([offer(text).signOn, offer(text).signOnYear2]).toEqual(want));
});

describe('repaying the sign-on', () => {
  const repay = (text: string) => {
    const o = offer(`You will receive a sign-on bonus of $10,000. ${text}`);
    return [o.repayMonths, o.repayMode];
  };
  it.each([
    ['If you leave us within a year, we will ask you to pay it back.', [12, 'full']],
    ['Should you leave before the end of fifteen (15) months, said bonus shall be returned to us.', [15, 'full']],
    ['The sign-on bonus is earned in equal monthly amounts over 24 months. If you resign before then, you owe the unearned part.', [24, 'prorated']],
    ['Leave inside of a year and it comes out of your last check.', [12, 'full']],
    ['You must repay it if you resign in the first year; after that half is due until month 24.', [undefined, undefined]],
    ['Leaving in the first 12 months means you must repay it. Leaving between months 13 and 24 means half must be repaid.', [undefined, undefined]],
    ['We will repay your travel costs within 3 months.', [undefined, undefined]],
    ['We ask for your feedback back within 2 months.', [undefined, undefined]],
  ])('%s', (text, want) => expect(repay(text)).toEqual(want));

  it('knows when the moving money is not part of it', () => {
    const text = 'We pay a sign-on bonus of $10,000 and relocation of $4,000.\nThe sign-on bonus (but not the moving costs) must be repaid if you leave within 9 months.';
    expect(offer(text)).toMatchObject({ repayMonths: 9, relocationRepays: false });
    expect(notes(text)).not.toMatch(/own repayment clause/);
  });
});

describe('time off, match, stock and moving money', () => {
  it.each([
    ['You will have 120 hours of vacation per year.', 15],
    ["Associates have four weeks' vacation.", 20],
    ['Vacation: two weeks (10 days) a year.', 10],
    ['Vacation accrues at 10 hours per month (15 days per year).', 15],
    ['Paid time off\nYou get 5 sick leave days and 15 vacation days a year.', 15],
    ['You will accrue 10 hours of vacation per month.', undefined],
    ['Vacation: 80 hours after one year of service.', undefined],
    ['You will be credited with 40 hours of PTO on your first day.', undefined],
    ['We offer PTO and 12 weeks of parental leave.', undefined],
    ['Your vacation goes from 40 hours to 80 hours a year.', undefined],
  ])('%s', (text, want) => expect(offer(text).ptoDays).toBe(want));

  it.each([
    ['401(k): we match 75 cents on each dollar up to 6% of pay.', [75, 6]],
    ['You may join the 401(k) after 90 days. We match 60% of the first 5% of pay.', [60, 5]],
    ['Our 401(k) plan matches the first 6% of pay at 100 cents on the dollar.', [100, 6]],
    ['We match half of what you put in the 401(k), up to 8% of pay.', [50, 8]],
    ['We offer a 401(k) with a 4% match.', [undefined, undefined]],
    ['We match donations at 100% up to 5% of your salary.', [undefined, undefined]],
  ])('%s', (text, want) => expect([offer(text).matchRatePct, offer(text).matchLimitPct]).toEqual(want));

  it('asks about a match given as one percent', () => {
    expect(notes('We offer a 401(k) with a 4% match.')).toMatch(/dollar for dollar/);
  });

  it('does not take deferred pay as a stock grant', () => {
    const e = equity('Awards above $250,000 are deferred into restricted shares, which vest over three years.');
    expect([e.grantValue, e.vestYears]).toEqual([undefined, undefined]);
  });

  it('leaves a choice of moving help to you', () => {
    const text = 'You may choose either (a) a relocation payment of $6,000, or (b) a managed relocation worth about $11,000.';
    expect(offer(text).relocation).toBeUndefined();
    expect(notes(text)).toMatch(/is a choice/);
  });
});

describe('dates', () => {
  it.each([
    ['Your employment is expected to begin on Tuesday, July 6, 2027.', '2027-07-06'],
    ['We offer you a position as an Analyst, starting June 7, 2027, in Tulsa.', '2027-06-07'],
    ['July 6, 2027: Your first day of employment.', '2027-07-06'],
    ['A bonus is paid for the time from your start date through December 31, 2027.', undefined],
    ['Your salary is paid in 24 payments, starting September 15, 2027.', undefined],
    ['Your start date is June 7, 2027. Start date: June 21, 2027.', undefined],
  ])('start: %s', (text, want) => expect(offer(text).startDate).toBe(want));

  it.each([
    ['We ask for your decision no later than 5:00 p.m. Central on Friday, October 22, 2027.', '2027-10-22'],
    ['October 28, 2026: Last day to accept this offer.', '2026-10-28'],
    ['You can sign online. Please do that by May 3, 2027.', '2027-05-03'],
    ['Please complete your background check by May 3, 2027.', undefined],
    ['If you accept by May 3, 2027, we will add $2,000. You have until May 21, 2027 to decide.', '2027-05-21'],
    ['Please accept by May 3, 2027. This offer expires on May 21, 2027.', undefined],
  ])('deadline: %s', (text, want) => expect(offer(text).deadline).toBe(want));

  it('counts days from the date of the letter only when both are given', () => {
    expect(offer('March 1, 2027\nThis offer is open for 14 calendar days from the date above.').deadline).toBe('2027-03-15');
    expect(offer('March 1, 2027\nYou have 10 business days to accept this offer.').deadline).toBeUndefined();
    expect(notes('March 1, 2027\nYou have 10 business days to accept this offer.')).toMatch(/length of time/);
  });

  it('adds a missing year from the letter’s date, says so, and does not guess when the weekday disagrees', () => {
    const text = (day: string) => `November 2, 2026\nPlease reply to this offer by ${day}.`;
    expect(offer(text('Friday, January 15')).deadline).toBe('2027-01-15');
    expect(notes(text('Friday, January 15'))).toMatch(/2027 is assumed/);
    expect(offer(text('Monday, January 15')).deadline).toBeUndefined();
    expect(offer('Please reply to this offer by Friday, January 15.').deadline).toBeUndefined();
  });
});

describe('the company', () => {
  it.each([
    ['CALDWELL-ROOKE INDUSTRIES\nDear Jo,\nCaldwell-Rooke is pleased to offer you a job.', 'Caldwell-Rooke Industries'],
    ['Third Harbor Savings Bank\nDear Jo,\nWelcome to Third Harbor.', 'Third Harbor Savings Bank'],
    ['Data Analyst, Boulder, CO\nDear Jo,\nYour salary is $70,000.', undefined],
    ['Your offer from Pinegate Dental Group\nHi Jo,\nGreat news.', 'Pinegate Dental Group'],
  ])('%s', (text, want) => expect(offer(text).company).toBe(want));
});

describe('an email thread', () => {
  const first = '> On Mon, Oct 5, 2026 at 9:00 AM Rae Holt wrote:\n>> Base salary: $90,000\n>> Sign-on bonus: $5,000\n>> PTO: 18 days\n>> Start date: June 7, 2027';
  const ask = 'On Tue, Oct 6, 2026 at 9:00 AM Jo Lund wrote:\n> Another offer has a base of $110,000 and a $20,000 sign-on.\n';

  it('takes the newest figures, and the oldest only for what nobody has raised since', () => {
    const r = readLetter(`Date: Wed, Oct 7, 2026 at 9:00 AM\nBase: we can do 95k.\nStart date: June 21 works.\n${ask}${first}`);
    expect(r.offer).toMatchObject({ base: 95_000, startDate: '2027-06-21', ptoDays: 18 });
    expect(r.offer.signOn).toBeUndefined();
    expect(r.notes.join(' ')).toMatch(/newer message also talks about these.*sign-on/);
  });

  it('trusts no older salary when a newer figure has no label', () => {
    expect(offer(`We can do 95k.\n${first}`).base).toBeUndefined();
  });
});

it('names what it saw but could not read', () => {
  const text = 'Your salary is described in the attached sheet. A discretionary bonus may be paid.';
  expect(notes(text)).toMatch(/they are blank: the salary; a yearly bonus/);
});

it('stays quick on long and odd text', () => {
  const odd = ['bonus target (a'.repeat(400), '('.repeat(4_000), 'sign-on '.repeat(2_000), 'New York '.repeat(1_500), `${'one '.repeat(3_000)}(1)`, 'vest 5% first year '.repeat(500), 'A '.repeat(5_000)];
  for (const text of odd) {
    const start = performance.now();
    readLetter(text);
    expect(performance.now() - start, text.slice(0, 20)).toBeLessThan(1_500);
  }
});
