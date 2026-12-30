import { describe, expect, it } from 'vitest';
import { letterQuestions, readLetter } from '../src/engine/letter';

/**
 * Wordings the reader got wrong with confidence, found by checking 1,000 made-up offers (2026-12-23).
 * A field that cannot be read safely must stay empty, with a note that says why.
 */
const BONUS = 'You will receive a sign-on bonus of $20,000. ';
const offer = (text: string) => readLetter(text).offer;
const equity = (text: string) => readLetter(text).equity;
const notes = (text: string) => readLetter(text).notes.join(' ');

describe('the salary is this offer’s yearly figure', () => {
  it.each([
    ['The annual salary range for this role is $90,000 to $120,000. Your annual base salary will be $100,000.', 100_000],
    ['Your target bonus is 20% of your base salary, or about $20,000 a year. Your annual base salary will be $100,000.', 100_000],
    ['Your annual base salary will be paid in monthly installments of $16,666.67, for a yearly total of $200,000.', 200_000],
    ['Your base salary was set using a market median of $97,000. Your base salary will be $99,000.', 99_000],
    ['Your annual base salary, less the usual payroll deductions, will be\n$95,000.', 95_000],
    ['Your annual base salary will be $14,000, rising to $15,500 after six months.', undefined],
    ['Your annual base salary is $95,000 - 10% target bonus is paid in March.', 95_000],
    ['Life insurance equal to two times your annual base salary, up to $500,000, is provided.', undefined],
  ])('%s', (text, want) => expect(offer(text).base).toBe(want));

  it('says so when it is a range, a part-time share or a salary after conversion', () => {
    expect(offer('The base salary for this role is between $90,000 and $110,000.').base).toBeUndefined();
    expect(notes('The base salary for this role is between $90,000 and $110,000.')).toMatch(/range/);
    expect(notes('If you are converted to a regular employee, your annual base salary would be $95,000.')).toMatch(/converted/);
    expect(notes('The full-time equivalent annual base salary is $80,000.')).toMatch(/full-time work/);
  });
});

describe('the bonus percent is the target', () => {
  it.each([
    ['The annual bonus is weighted 60% on company results and 40% on your own results, with a target of 10% of base salary.', 10],
    ['The annual bonus plan pays 0% to 200% of target based on performance.', undefined],
    ['Your annual bonus target ranges from 10% to 15% of base salary.', undefined],
    ['This role has a 5% annual bonus and a 3% annual merit increase.', 5],
  ])('%s', (text, want) => expect(offer(text).bonusPct).toBe(want));

  it('says when the figure is a maximum', () => {
    expect(notes('You may earn an annual bonus of up to 15% of your base salary.')).toMatch(/maximum/);
  });
});

describe('the sign-on bonus', () => {
  const split = (text: string) => [offer(text).signOn, offer(text).signOnYear2];
  it.each([
    ['You will receive a sign-on bonus of $20,000 in two equal installments, the second on your first anniversary.', [10_000, 10_000]],
    ['Your sign-on bonus of $40,000 will be paid as $25,000 in September 2027 and $15,000 in September 2028.', [25_000, 15_000]],
    ['Your sign-on bonus of $7,500 is paid as $5,000 after 30 days and $2,500 after six months.', [7_500, undefined]],
    ['You will receive a sign-on bonus of $20,000 and relocation assistance of $5,000 after your first 12 months.', [20_000, undefined]],
    ['You will receive a sign-on bonus of $20,000 and $60,000 in RSUs that vest from your first anniversary.', [20_000, undefined]],
    ['We are glad to tell you that your sign-on bonus totals $25,000:\n$20,000 in your first month and $5,000 after 12 months.', [20_000, 5_000]],
    ['In place of a sign-on bonus, we will add $20,000 to your RSU grant.', [undefined, undefined]],
    ['We are pleased to increase your sign-on bonus from $10,000 to $15,000.', [undefined, undefined]],
  ])('%s', (text, want) => expect(split(text)).toEqual(want));

  it('says when it is an after-tax figure', () => {
    expect(notes('You will receive a sign-on bonus of $20,000, net of taxes.')).toMatch(/after tax/);
  });
});

describe('repaying the sign-on', () => {
  it.each([
    ['You must repay the sign-on bonus within one month of your last day if you leave within 24 months.', [24, 'full']],
    ['If you leave within 12 months, you must repay the sign-on bonus, but you will not be required to repay it if we end your job.', [12, 'full']],
    ['If you leave within 12 months, you must repay the sign-on bonus. The repayment amount goes down by 1/12 for each month you work.', [12, 'prorated']],
    ['If you leave within three (3) years, you must repay the sign-on bonus.', [36, 'full']],
    ['You will not be required\nto repay the sign-on bonus if you leave within 12 months.', [undefined, undefined]],
    ['You must repay tuition if you leave within 24 months.', [undefined, undefined]],
    ['You must repay it: 100% if you leave in the first 12 months and 50% if you leave in months 13 to 24.', [undefined, undefined]],
  ])('%s', (text, want) => expect([offer(BONUS + text).repayMonths, offer(BONUS + text).repayMode]).toEqual(want));

  it('never says a letter has no repayment terms when it mentions them', () => {
    const asked = (text: string) => letterQuestions(readLetter(BONUS + text)).join(' ');
    expect(asked('It is subject to a 12-month clawback.')).toMatch(/mentions repaying/);
    expect(asked('It is subject to a 12-month clawback.')).not.toMatch(/no repayment terms/);
    expect(asked('')).toMatch(/no repayment terms/);
    expect(notes('We will pay moving expenses of $5,000. You must repay the relocation allowance if you leave within 12 months.')).toMatch(/own repayment clause/);
  });
});

describe('stock', () => {
  it('reads the options granted, not the shares the company has', () => {
    const e = equity('There are 40,000,000 shares outstanding, and you will be granted an option to purchase 20,000 shares.');
    expect(e.optionCount).toBe(20_000);
    expect(equity('You will receive options to purchase 20,000 shares of common stock.').kind).toBe('options');
  });

  it('does not take a company valuation or a yearly refresher as the first grant', () => {
    expect(equity('You will be granted 5,000 shares of restricted stock, at a company valuation of $9 million.').grantValue).toBeUndefined();
    const e = equity('You will be granted 900 RSUs. Employees receive an annual equity award of $20,000.');
    expect([e.grantValue, e.refresherValue]).toEqual([undefined, 20_000]);
  });

  it('reads an uneven schedule written out in words, and a grant with no cliff', () => {
    expect(equity('Your grant vests over four years: 5% in year one, 15% in year two, 40% in year three, 40% in year four.').yearPercents).toEqual([5, 15, 40, 40]);
    expect(equity('Your grant vests over 3 years on a 33/33/34 schedule.').yearPercents).toEqual([33, 33, 34]);
    expect(equity('25% of the grant vests on the first anniversary and the remaining 75% in 36 monthly installments.').yearPercents).toBeUndefined();
    expect(equity('Vesting is monthly over four years with no cliff.').cliffMonths).toBe(0);
  });

  it('does not take the vesting of employer retirement money as the stock schedule', () => {
    expect(equity('Employer contributions vest over six years.').vestYears).toBeUndefined();
  });
});

describe('the city sets the taxes, so a wrong one is worse than none', () => {
  it.each([
    ['Your office will be in Buffalo, New York.', undefined],
    ['Your office will be in Spokane, Washington.', undefined],
    ['Your office will be in Portland, Maine.', undefined],
    ['Your office will be in Arlington, Virginia. Travel to Washington, DC is expected.', undefined],
    ['You will work in Austin, TX. This letter is governed by the laws of the State of New York.', 'austin'],
    ['You will work in Austin. Our headquarters are in Chicago, IL.', 'austin'],
    ['Your office will be in Seattle, Washington.', 'seattle'],
    ['Your office will be in New York, New York.', 'new-york'],
    ['Your office will be in Columbus.\nSincerely,\nCharlotte Boone', undefined],
  ])('%s', (text, want) => expect(offer(text).metroId).toBe(want));

  it('says when it found no city, because the form starts on New York', () => {
    expect(notes('Your annual base salary will be $95,000.')).toMatch(/City box/);
  });
});

describe('match, time off, work mode and dates', () => {
  it('does not shrink a match with two rates to the first one', () => {
    const text = 'We match 100% of the first 3% and 50% of the next 2% of pay that you put in the 401(k).';
    expect(offer(text).matchRatePct).toBeUndefined();
    expect(notes(text)).toMatch(/80% up to 5%/);
  });

  it('does not read 1.67 days a month as 67 days, or carry-over as the allowance', () => {
    expect(offer('You will accrue 1.67 days of PTO per month.').ptoDays).toBeUndefined();
    expect(offer('You may carry over up to 5 days of vacation.').ptoDays).toBeUndefined();
  });

  it.each([
    ['This is not a remote position.', undefined],
    ['You may work remotely up to two days a week.', 'hybrid'],
    ['This is a fully remote position.', 'remote'],
  ])('%s', (text, want) => expect(offer(text).workMode).toBe(want));

  it('reads short month names, and does not take the first day of benefits as yours', () => {
    expect(offer('Start Date: Jul 12, 2027').startDate).toBe('2027-07-12');
    expect(offer('Your health benefits begin on September 1, 2027.').startDate).toBeUndefined();
    expect(offer('You will not get a bonus if you start after October 1, 2027.').startDate).toBeUndefined();
  });

  it('a start date that moves is the new one', () => {
    expect(offer('Your start date moves from June 7, 2027 to August 9, 2027.').startDate).toBe('2027-08-09');
    expect(offer('Your start date is June 7, 2027.').startDate).toBe('2027-06-07');
  });

  it('a city you only travel to is not where the job is', () => {
    expect(offer('Kansas City, Missouri is your home base, with travel to St. Louis.').metroId).toBeUndefined();
    expect(offer('You will work in Chicago, with regular travel to Boston.').metroId).toBe(offer('You will work in Chicago.').metroId);
  });

  it.each([
    'You will join our finance team. Sincerely, Austin Reyes',
    'Your manager will be Austin Reyes.',
    'You will be reporting to Austin Reyes.',
    'Please contact Austin Reyes with questions.',
  ])('a person is not a city: %s', (text) => expect(offer(text).metroId).toBeUndefined());

  it('a city on its own line is still a city', () => {
    const austin = offer('You will work in Austin, TX.').metroId;
    expect(austin).toBeDefined();
    expect(offer('Location: Austin\nStart date: June 7, 2027').metroId).toBe(austin);
    expect(offer('You will be reporting to our Austin Office.').metroId).toBe(austin);
  });

  it('asks for the exact figure when the letter gives a range', () => {
    const ask = letterQuestions(readLetter('Your base salary will be between $90,000 and $110,000. Your annual bonus target is 10% to 15%.')).join(' ');
    expect(ask).toContain('The letter gives a salary range. What is my exact yearly base?');
    expect(ask).toContain('What percent should I expect in year 1');
  });

  // Written from scratch for this test. The company, the people and every figure are invented.
  it('a full letter copied from a PDF: two sign-ons, vesting in a list, an office suburb, an attached agreement', () => {
    const text = `10/8/2026
Jordan Lee
Dear Jordan:
Northwind Harbor LLC would like you to join us as a Business Analyst, located in HBR7,
Cambridge, MA. The details of the offer are below.
Start Date and Salary
You will start work on August 16, 2027. Your salary will be $81,000.00
annualized, paid every two weeks.
Signing Payment
You will receive a sign-on payment of
$12,000.00 with your first paycheck. You earn it day by day over your first year.
If you leave before the one-year anniversary of your Start Date, you repay
the unearned prorated portion of the sign-on payment.
After that anniversary you will be eligible for a second sign-on payment of $6,000.00,
spread over the paychecks of your second year.
Restricted Stock Units
You will be granted restricted stock units valued at $40,000.00. They
vest over four years, as follows:
•
10% on your first anniversary of
employment,
•
20% on your second anniversary of
employment, and
•
17.5% every six months thereafter, until fully vested.
Relocation
You can use our relocation benefits. If you leave
within 24 months of your start day, you repay relocation expenses on a prorated basis.
This offer will expire October 30, 2026.
Sincerely,
Austin Reyes
Appendix A
CONFIDENTIALITY AGREEMENT
Any suit will be brought in the courts located in King County, Washington. You will not get a bonus of $5,000.
`;
    const r = readLetter(text);
    expect(r.offer).toMatchObject({ base: 81_000, signOn: 12_000, signOnYear2: 6_000, repayMonths: 12, repayMode: 'prorated', startDate: '2027-08-16', deadline: '2026-10-30', role: 'Business Analyst' });
    expect(r.offer.bonusPct).toBeUndefined();
    expect(r.offer.metroId).toBe('boston');
    expect(r.equity).toMatchObject({ kind: 'rsu', grantValue: 40_000, vestYears: 4, yearPercents: [10, 20, 35, 35], cliffMonths: 12, frequency: 'semiannual' });
    expect(r.notes.join(' ')).not.toContain('King County');
    expect(letterQuestions(r).join(' ')).toContain('offers relocation help but not the amount');
  });

  it('25% at one year, then a share every quarter, is an even schedule with a cliff', () => {
    const e = equity('You will be granted RSUs valued at $80,000. The RSUs vest over four years: 25% on the first anniversary of your start date and 6.25% every quarter thereafter.');
    expect(e.yearPercents).toBeUndefined();
    expect(e.cliffMonths).toBe(12);
  });
});
