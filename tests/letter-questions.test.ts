import { describe, expect, it } from 'vitest';
import { letterQuestions, readLetter } from '../src/engine/letter';

const ask = (text: string) => letterQuestions(readLetter(text));

const FULL = `Your annual base salary will be $142,000. You will be eligible for an annual performance bonus with a target of 10% of your base salary.
You will receive a sign-on bonus of $20,000. If you leave within 12 months of your start date, you agree to repay a prorated portion of the sign-on bonus.
We will also provide a relocation allowance of $7,500.
You will be granted restricted stock units (RSUs) with a value of $160,000. The RSUs vest over four years, with a one-year cliff, and quarterly thereafter.
You may participate in our 401(k) plan; the company will match 50% of your contributions up to 6% of your salary.
You will receive 20 days of paid time off per year.
This is a hybrid role. Your start date will be July 13, 2026. This offer expires on June 1, 2026.`;

describe('letterQuestions: what to ask the recruiter about a pasted letter', () => {
  it('asks only what a thorough letter still leaves open', () => {
    expect(ask(FULL)).toEqual([
      'Is the 10% bonus guaranteed in year 1, or a target that depends on performance? Is year 1 prorated?',
      'If the company ends my job, can you confirm I would not repay the sign-on?',
      'Which share price sets the number of units, and on what date does vesting start?',
      'Is the relocation money before or after tax? If it is before tax, can you cover the tax on it?',
      'What day does health insurance start, and what would I pay each month?',
    ]);
  });

  it('asks for the repayment terms when a sign-on bonus has none', () => {
    const list = ask('Your annual base salary will be $100,000. You will receive a sign-on bonus of $15,000.');
    expect(list).toContain('The letter gives a sign-on bonus but no repayment terms. If I leave early, do I repay it, and is it all of it or a prorated share?');
  });

  it('asks for the vesting terms the letter does not give', () => {
    const list = ask('Your annual base salary will be $100,000. You will be granted restricted stock units (RSUs) with a value of $80,000.');
    expect(list).toContain('The letter names a stock grant but not how long it vests over, whether there is a cliff or how often shares vest. What are they?');
  });

  it('asks only for the one vesting term that is missing', () => {
    const list = ask('Your annual base salary will be $100,000. You will be granted restricted stock units (RSUs) with a value of $80,000. The RSUs vest over four years, quarterly.');
    expect(list).toContain('The letter names a stock grant but not whether there is a cliff. What is it?');
  });

  it('asks about pay parts the letter never mentions', () => {
    const list = ask('Your annual base salary will be $100,000.');
    expect(list).toEqual([
      'Is there an annual bonus, and what is the target?',
      'Is there a sign-on bonus?',
      'Does the offer include any stock or options?',
      'Is there a 401(k) match, and when does it become mine?',
      'If I move for this job, is there relocation support?',
      'How many days of paid time off are there?',
      'What day does health insurance start, and what would I pay each month?',
      'Is the role in the office, hybrid or remote?',
      'What is the start date, and is it flexible?',
      'By when do you need my answer?',
    ]);
  });

  it('asks for the salary first when the letter has none', () => {
    expect(ask('We are pleased to offer you the position.')[0]).toBe('What is the annual base salary?');
  });

  it('asks about the strike price and the 409A value for options', () => {
    const list = ask('Your annual base salary will be $100,000. You will be granted an option to purchase 10,000 shares of common stock.');
    expect(list.join(' ')).toContain('409A');
  });

  it('asks for the dollar value when the letter gives stock in units', () => {
    const list = ask('Your annual base salary will be $100,000. You will be granted 10,000 RSUs vesting over four years with a one-year cliff.');
    expect(list).not.toContain('Does the offer include any stock or options?');
    expect(list).toContain('The letter names stock but not its dollar value. What is the grant worth, and at which share price?');
    expect(list).toContain('The letter names a stock grant but not how often shares vest. What is it?');
  });

});
