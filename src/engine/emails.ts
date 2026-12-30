import type { MarketGap } from './extras';
import { dateLabel, dollars, usd } from './format';
import type { Row } from './summary';

/**
 * Negotiation email templates, filled in on your device from your own numbers.
 * They are starting points: read them, make them yours, and check every figure
 * before sending. Square brackets mark what you need to fill in.
 */

export interface EmailTemplate {
  id: string;
  title: string;
  /** When this email is the right one to send. */
  when: string;
  subject: string;
  body: string;
}

export interface EmailOptions {
  /** Name the competing employer in the email. Off by default. */
  nameCompetitor: boolean;
  /** Your market figure for this offer (typed with the offer), if it is above the offered base. */
  market?: MarketGap | null;
}

export function emailTemplates(target: Row, other: Row | null, options: EmailOptions): EmailTemplate[] {
  const o = target.offer;
  const company = target.name;
  const role = o.role.trim() || 'the role';
  const deadline = dateLabel(o.deadline);
  const start = dateLabel(o.startDate);
  const y1 = target.results.base.years[0];
  const y1Total = y1 ? usd(y1.totalComp) : '[amount]';
  const competitor = other ? (options.nameCompetitor ? other.name : 'another company') : 'another company';
  const otherY1 = other?.results.base.years[0];
  const gap = otherY1 && y1 ? dollars(otherY1.totalComp) - dollars(y1.totalComp) : 0;
  const hello = 'Hi [recruiter name],';
  const bye = 'Thank you,\n[Your name]';

  const templates: EmailTemplate[] = [];

  templates.push({
    id: 'more-time',
    title: 'Ask for more time',
    when: 'You need longer to decide, or you are waiting on another company.',
    subject: `${role} offer: timing`,
    body: [
      hello,
      '',
      `Thank you again for the offer to join ${company}. I am excited about it and want to give you a considered answer.`,
      '',
      deadline
        ? `The current deadline is ${deadline}. Would it be possible to extend it to [date]? I am finishing one other process and expect to have everything I need by then.`
        : 'Would it be possible to have until [date] to decide? I am finishing one other process and expect to have everything I need by then.',
      '',
      'If that timing does not work, please tell me what does and I will do my best to meet it.',
      '',
      bye,
    ].join('\n'),
  });

  templates.push({
    id: 'competing',
    title: 'Negotiate with a competing offer',
    when: 'You have a higher offer elsewhere and would rather join this company.',
    subject: `${role} offer: compensation`,
    body: [
      hello,
      '',
      `Thank you for the offer. ${company} is my first choice and I would like to find a way to say yes.`,
      '',
      other && gap > 0
        ? `I also have an offer from ${competitor}. By my count, its first-year total compensation is about ${usd(gap)} higher than yours (${usd(otherY1 ? otherY1.totalComp : 0)} against ${y1Total}).`
        : `I also have an offer from ${competitor} with a first-year total of about [amount], against the ${y1Total} I count in yours. [Only send this if the other offer really is higher.]`,
      '',
      'Is there flexibility on base salary or the sign-on bonus to close that gap? If you can get to [your number], I am ready to accept.',
      '',
      'I am happy to share the details of how I compared the two if that helps.',
      '',
      bye,
    ].join('\n'),
  });

  const market = options.market;
  if (market && market.gap > 0) {
    templates.push({
      id: 'market',
      title: 'Ask for a higher base, using market data',
      when: 'The base is below a public market figure for the same role and city. Check the figure and its source first.',
      subject: `${role} offer: base salary`,
      body: [
        hello,
        '',
        `Thank you for the offer to join ${company}. I am excited about the role and would like to make it work.`,
        '',
        `For this role in this city, ${market.source || '[source]'} puts base salary at about ${usd(market.market)}. The offer is ${usd(o.base)}, about ${usd(market.gap)} lower.`,
        '',
        `Is there room to bring the base closer to ${usd(market.market)}? [Add one line on what you bring: a skill, an internship, a project.]`,
        '',
        bye,
      ].join('\n'),
    });
  }

  const firstYearEquity = y1 ? y1.equity : 0;
  const laterEquity = target.results.base.years[2]?.equity ?? 0;
  templates.push({
    id: 'year-one-gap',
    title: 'Ask for a sign-on to cover a slow first year',
    when: 'Equity vests late (a cliff or a back-loaded schedule), so year 1 pays much less than later years.',
    subject: `${role} offer: first-year compensation`,
    body: [
      hello,
      '',
      `Thank you for the offer to join ${company}. I have one question about how the compensation is spread over time.`,
      '',
      o.equity.kind === 'none'
        ? 'By my count, first-year pay is lower than in later years. [Explain why.]'
        : `Because of the vesting schedule, about ${usd(firstYearEquity)} of equity vests in my first year, against about ${usd(laterEquity)} in year three.`,
      '',
      'Would you consider a larger sign-on bonus, or a second-year sign-on, to even that out? Something close to [amount] would cover the difference.',
      '',
      bye,
    ].join('\n'),
  });

  templates.push({
    id: 'questions',
    title: 'Ask the questions the letter leaves out',
    when: 'Before you compare anything: get the terms in writing.',
    subject: `${role} offer: a few questions`,
    body: [
      hello,
      '',
      `Thank you for the offer. Before I decide, could you confirm a few details in writing?`,
      '',
      '1. Equity: the exact vesting schedule, any cliff, and how often shares vest.',
      o.equity.kind === 'options'
        ? '2. Options: the strike price, the latest 409A value, the total shares outstanding, and how long I have to exercise if I leave.'
        : '2. Refreshers: whether annual equity refreshers are typical for this level, and roughly how large.',
      '3. Bonus: whether the target bonus is guaranteed or discretionary, and whether the first year is prorated.',
      '4. Sign-on and relocation: whether I would have to repay any of it if I leave, and over what period.',
      '5. Benefits: the 401(k) match and when it vests, and what I would pay each month for health insurance.',
      start ? `6. Start date: whether ${start} is fixed or can move.` : '6. Start date: which dates are possible.',
      '',
      bye,
    ].join('\n'),
  });

  templates.push({
    id: 'accept',
    title: 'Accept',
    when: 'You have decided. Restate the terms so there is a written record.',
    subject: `${role} offer: I accept`,
    body: [
      hello,
      '',
      `I am pleased to accept the offer to join ${company} as ${role}.`,
      '',
      'To confirm my understanding of the terms:',
      `- Base salary: ${usd(o.base)}`,
      o.bonusPct > 0 ? `- Target bonus: ${o.bonusPct}% of base` : null,
      o.signOn > 0 ? `- Sign-on bonus: ${usd(o.signOn)}${o.signOnYear2 > 0 ? ` in year one and ${usd(o.signOnYear2)} in year two` : ''}` : null,
      o.equity.kind === 'rsu' ? `- Equity: ${usd(o.equity.grantValue)} vesting over ${o.equity.vestYears} years` : null,
      o.equity.kind === 'options' ? `- Equity: ${o.equity.optionCount.toLocaleString('en-US')} options at a strike price of $${o.equity.strikePrice}` : null,
      start ? `- Start date: ${start}` : null,
      '',
      'Please send over anything I need to sign and the next steps.',
      '',
      bye,
    ]
      .filter((line): line is string => line !== null)
      .join('\n'),
  });

  templates.push({
    id: 'decline',
    title: 'Decline',
    when: 'You are going elsewhere. Short, kind and final.',
    subject: `${role} offer: my decision`,
    body: [
      hello,
      '',
      `Thank you for the offer to join ${company}, and for the time you and the team spent with me.`,
      '',
      'After a lot of thought I have decided to accept another offer. This was a hard decision, and it is not a reflection on the team or the role.',
      '',
      'I hope our paths cross again.',
      '',
      bye,
    ].join('\n'),
  });

  return templates;
}
