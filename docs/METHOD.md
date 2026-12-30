# How Offer Focus calculates

Plain-English description of every formula. The code is in `src/engine/`. Official figures and
their sources are in `src/data/taxRules.ts` and [`DATA-SOURCES.md`](DATA-SOURCES.md).

Everything is an **estimate for comparing offers**. It is not tax advice and not a paycheck
calculator.

## Who the model assumes you are

- Single filer, no dependents, under 65, standard deduction, wage income only.
- You live and work in the principal city of the metro you pick (for example Washington, DC
  itself, not a Virginia or Maryland suburb).
- 2027 federal tax law and 2026 state and city law are applied to every one of the four years. Most 2027 state figures were not confirmed on December 23, 2026.
- "Year 1" is the first 12 months after your start date. Each 12-month period is taxed as if it
  were one full tax year.

## Which offers are compared

An offer joins the comparison once it has a base salary above zero. An offer with no base salary
is a form not yet filled in: it is left out of every ranking, chart, table and the memo, and the
Answer screen names it. It is not ranked as an offer worth $0.

**Rounding on screen.** The model works in cents. A total is rounded to whole dollars first; every gap,
step and part shown is then taken from the rounded totals (`src/engine/format.ts`, `src/engine/shown.ts`).
So the headline gap is always the first total minus the second, and each breakdown column adds up.

## 1. Pay in each year

For offer year `y` (1 to 4):

| Piece | Formula |
|---|---|
| Base | `base x (1 + raise%)^(y-1)` |
| Bonus | `base in year y x bonus%` (assumes the target bonus is paid in full) |
| Sign-on | year 1 amount in year 1, year 2 amount in year 2 |
| Relocation | year 1 only, treated as taxable cash |
| Equity | value of shares or options vesting in that year (section 2) |
| ESPP gain | `contribution x d / (1 - d)` where `d` is the discount and `contribution = min(base x contribution%, $25,000 x (1 - d))` |
| 401(k) match | `min(min(base, $375,000) x match limit%, $25,500) x match rate%` (assumes you contribute enough to get all of it; $25,500 is the 2027 limit on your own contributions) |
| Employer HSA money | the yearly figure you typed, up to $4,500 (the 2027 self-only limit) |
| Other benefits | the yearly dollar figure you typed |

**Total comp** = base + bonus + sign-on + relocation + equity + ESPP gain + 401(k) match + employer HSA money + other benefits.

## 2. Equity vesting

A grant vests on regular dates: every 1, 3, 6 or 12 months after the start date.

- On each vest date you become vested up to the schedule's cumulative target for that month.
- **Even schedule:** target at month `m` is `m / total months`.
- **Custom yearly percentages** (for example 5/15/40/40): the target rises in a straight line
  within each year by that year's percentage.
- **Cliff:** nothing vests before the cliff month. The first vest date on or after the cliff
  releases everything accrued so far.

Value of a vest at month `m`, if the share price changes by `g` percent a year:

- **RSUs:** `grant value x fraction vesting x (1 + g)^(m/12)`
- **Options:** `options x fraction vesting x max(0, share price x (1 + g)^(m/12) - strike)`
- **Refreshers (RSUs):** a new grant of the refresher amount at each work anniversary (months
  12, 24, 36), vesting evenly with no cliff on the same vest frequency. Its dollar size is fixed
  on its grant day, so only price moves after that day change its value.

Scenarios are three values of `g`. The defaults are -20%, 0% and +20% a year. They are
assumptions you can change, not forecasts.

**Equity you cannot sell** (private company) is shown as paper value in total comp and is left
out of after-tax pay.

## 3. After-tax pay

```
payroll wages  = base + bonus + sign-on + relocation + sellable equity - health premiums
taxable income = payroll wages + ESPP gain
after-tax pay  = taxable income - all taxes below
```

- Health premiums are treated as pre-tax (a Section 125 plan) for every tax.
- Sellable RSUs are taxed as wages in the year they vest.
- The ESPP discount is taxed as income but not for Social Security or Medicare.
- Your own 401(k) contributions are **not** subtracted. After-tax pay is what you keep before
  your own saving. The employer match is shown separately because you cannot spend it now.

Taxes for a single filer, federal for 2027 and state and city for 2026:

| Tax | Rule |
|---|---|
| Federal income tax | 2027 brackets on `taxable income - $16,600` |
| Social Security | 6.2% of payroll wages up to $192,300 |
| Medicare | 1.45% of payroll wages + 0.9% above $200,000 |
| State income tax | See the table below |
| City or local tax | See the table below |
| State payroll taxes | See the table below |

### State and city rules

"Income" below means taxable income as defined above.

| Metro | State income tax | City / local | Employee payroll taxes |
|---|---|---|---|
| New York | NY schedule on `income - $8,000`. Recapture: if income is above $107,650 and NY taxable is $215,400 or less, tax moves in a straight line (over the next $50,000 of income) from the schedule to a flat 5.9% of NY taxable. If NY taxable is above $215,400: schedule + $567 + $2,047 x min(income - $215,400, $50,000) / $50,000. Fractions rounded to 4 places. | NYC schedule on NY taxable, less school tax credit: $63 if income is $250,000 or less, plus (if NY taxable is $500,000 or less) 0.171% of NY taxable up to $12,000, or $21 + 0.228% of the excess over $12,000 | Paid Family Leave 0.432%, max $411.91; disability 0.5%, max $31.20 |
| Los Angeles, Riverside, San Diego, San Francisco, San Jose | CA schedule on `income - $5,900`, less $158 exemption credit (credit shrinks $6 per $2,500 of income above $252,203), plus 1% of CA taxable above $1,000,000 | none | SDI 1.3%, no cap |
| Chicago | 4.95% x (`income - $2,925`); no exemption if income is above $250,000 | none | none |
| Dallas, Houston, San Antonio, Austin | none | none | none |
| Miami, Tampa, Orlando | none | none | none |
| Atlanta | 4.99% x (`income - $15,000`) | none | none |
| Washington, DC | DC schedule on `income - $16,100` | n/a | none (paid leave is employer-paid) |
| Philadelphia | 3.07% of income | Wage Tax 3.735% of income | PA unemployment 0.07% |
| Phoenix | 2.5% x (`income - $15,750`) | none | none |
| Boston | 5% x (`income - $4,400 - min($2,000, Social Security + Medicare paid)`), plus 4% above $1,107,750 | none | PFML 0.46% up to $184,500 |
| Detroit | 4.25% x (`income - $5,900`) | 2.4% x (`income - $600`) | none |
| Seattle | none | none | Paid Leave 1.13% x 71.43% up to $184,500; WA Cares 0.58%, no cap |
| Minneapolis | MN schedule on `income - standard deduction`. Deduction is $15,300, reduced above $244,400 of income by 3% of income between $244,400 and $337,800 plus 10% of income above $337,800, by at most 80% | none | Paid Leave 0.44% up to $185,000 |
| Denver | 4.4% x (`income - $16,100`); above $300,000 of income: 4.4% x (`income - $1,000`) | Occupational Privilege Tax $5.75 a month | FAMLI 0.44% up to $184,500 |
| Charlotte, Raleigh | 3.99% x (`income - $12,750`) | none | none |
| Baltimore | MD schedule on `income - $3,400 - exemption`; exemption is $3,200 up to $100,000 of income, $1,600 up to $125,000, $800 up to $150,000, then $0 | 3.2% of MD taxable | none |
| Portland | OR chart on `income - $2,900 - federal tax subtraction`, less a $260 credit if income is $100,000 or less. The subtraction is your federal income tax, up to $8,750 (falling in steps to $0 from exactly $125,000 to $145,000 of income). Oregon's 2026 figures are its own published estimates | Metro tax 1% of OR taxable above $128,000; Preschool for All 1.5% above $125,000 plus 1.5% above $250,000; Arts Tax $50 if income is above $20,000 | Paid Leave 0.6% up to $184,500; transit tax 0.1%; Workers' Benefit Fund 0.9 cents an hour (2,080 hours assumed) |
| Nashville | none | none | none |
| St. Louis | MO chart on `income - $16,100 - federal tax deduction`; deduction = federal income tax x 35% / 25% / 15% / 5% / 0% for income up to $25,000 / $50,000 / $100,000 / $125,000 / above, capped at $5,000 | Earnings tax 1% of income | none |

Where a state rule borrows a federal amount (Colorado's $16,100, the $184,500 cap on leave
premiums), it keeps the 2026 one, so each state stays on one year's rules.

Graduated schedules use the official printed "tax at the bottom of the bracket" amounts where the
state prints them.

## 4. Cost of living

Uses the Bureau of Economic Analysis **Regional Price Parity** (RPP), all items, for the metro
area, data year 2025 (the newest published; released December 10, 2026). 100 is the US average.

- **Purchasing power** = `after-tax pay / (RPP / 100)`. This restates your pay in
  average-US prices.
- **Left over** = `after-tax pay - yearly budget x (RPP / 100)`. The budget is what you say you
  would spend in an average-priced place; the same lifestyle is priced at each metro's level.

Limits: RPP is an average for the whole metro area and the average household. Your rent may differ
a lot. The data is for 2025.

## 5. Career value score

You rate each offer 1 to 5 on scope, brand, learning and exit options, and set a weight for each.

```
score = sum over factors of ( weight / total weight ) x ( rating - 1 ) / 4 x 100
```

All 1s score 0. All 5s score 100. If a factor with weight above zero is not rated, no score is
shown. Offer Focus holds no ratings or data about any employer.

## 6. Start dates

If two or more offers have start dates, each later offer shows what it gives up by starting
after the earliest one:

```
pay forgone = year-1 after-tax pay without sign-on or relocation x days later / 365
```

## 7. Leaving early, rent, commute and market check (added 2026-12-14)

- **Repayment if you leave after m months** (term T months): 0 when there is no clause or m >= T. Otherwise the year-1
  sign-on, plus relocation if it has the same clause, either in full or prorated as `amount x (T - m) / T`. A year-2
  sign-on is never repaid: it is simply not paid if you leave first. Amounts are gross; whether withheld tax comes back
  to you is not modelled.
- **401(k) match vesting**: the share vested after y completed years is 1 (immediate), 0 or 1 at N years (cliff), or
  0 before year 2 and then `(y - 1) / (N - 1)` up to 1 (graded; N = 6 gives 20% after 2 years ... 100% after 6).
  Match lost = match paid in during the first m months x (1 - share vested at floor(m / 12) years). A warning shows
  past a 3-year cliff or 6-year graded schedule, the federal maximums.
- **Rent check**: yearly rent / year-1 base salary, and / year-1 after-tax pay. Flagged above 30% of base: a rule of
  thumb, labelled as such.
- **Commute**: hours a year = minutes a day x office days a week x 48 weeks / 60 (48 is an estimate); none for remote
  offers. Cost a year = monthly cost x 12. Commuting cost is not taken off Left over, because the yearly spending you
  enter already includes transport.
- **Market check**: gap = your market figure - base. Worth after tax = year-1 after-tax pay with base at the market
  figure (bonus % and match follow base) minus year-1 after-tax pay as offered. An offer below the figure gets a
  negotiation email that quotes the figure and the source you typed.

## 8. Sentences under the charts and the letter (added 2026-12-20)

These repeat figures the model already produced. They add no new arithmetic.

- **What changes from year to year** (`yearNotes`, src/engine/plan.ts): finds the last year that has sign-on or
  relocation cash and compares it with the next year. If total pay falls by exactly that cash, the sentence gives one
  figure. If a raise or stock also moved the year, it gives the cash that ends and the net change as two figures.
  A sign-on that runs through year 4 gets no sentence.
- **Cliff sentence**: shown when the grant has a cliff and the first vest is at month 6 or later. It gives that month
  and the share of the grant that vests then. Month 12 counts as year 1 and month 13 as year 2, the same convention as
  section 2.
- **In plain words** (`equityStory`): the grant as entered, the split by year when it is uneven, the refresher you
  assumed, the four-year stock total under your three share-price what-ifs (the same figures as the table above it),
  and stock as a share of four-year pay when the middle what-if is flat. Options show the price minus the exercise
  price, never below zero. A grant with no vesting length gets no sentences, because the model pays nothing for it.
- **What to ask the recruiter** (`letterQuestions`, src/engine/letter.ts): one question for each pay term the reader
  did not find in the letter, plus follow-ups on terms it did find (is the bonus guaranteed, which share price sets the
  units). The questions are built from which fields were found, never from the letter's words, so they hold none of the
  letter's text. The only value quoted is the bonus percent.
  The reader matches patterns: a term it missed in an unusual sentence still gets a question.
- **Worth trying to change** (`letterFlags`, src/engine/plan.ts): the same term checks as Next step, run on the ticked
  values of a pasted letter: back-loaded stock, repayment in full or over more than 12 months, and a deadline under a
  week away. They hold figures you filled in and none of the letter's words.
- **Repayment example**: what you would owe halfway through the clause (`repaymentOwed`), now and with the change asked
  for. A clause of 12 months or less keeps its length: only the share is asked for.
- **Matching another offer**: the sign-on option is left out when it is more than a quarter of the base.

## What is not modelled

- Married, head-of-household or itemized returns; dependents; other income.
- Living in one place and working in another (commuter and reciprocal tax rules).
- Bonus that is not paid at target; stub-year bonuses.
- Tax you might recover on a sign-on you repay (the repayment itself is in section 7).
- Option taxes in detail (ISO vs NSO, AMT, exercise cost).
- HSA tax savings, overtime rules. (401(k) match vesting is in section 7.)
- Tax law changes after 2026 and inflation.
- New York uses a tax table (not the schedule) for taxable income under $65,000; the difference
  is a few dollars. New York taxable income above $5,000,000 is outside what was checked.
- Small credits a new grad might get: the California renter's credit (income up to $55,830) and
  low-income household credits in New York.
- Arizona: the extra standard deduction for charitable gifts. The $15,750 Arizona standard
  deduction is the 2025 figure; 2026 was not published.
- Oregon: the final 2026 return figures. Oregon's estimated-tax publication says $2,900 and $260;
  its withholding formulas say $2,910 and $263. The difference is a few dollars.
- Missouri: the deduction for federal income tax follows the statute. The 2026 return form was not
  out yet, so its 2026 status is unconfirmed. The effect is under $100 at typical incomes.
- Washington: people with an approved private long-term-care policy pay no WA Cares premium.
- Health premiums are capped at your pay for tax purposes.

## Steps ("cliffs") that are in the law itself

Some rules switch at a single dollar of income, so one more dollar of pay can cost more than a
dollar of tax. The model reproduces them:

| Where | At | Step |
|---|---|---|
| New York recapture | income above $223,400 | +$327.52 |
| New York City school tax credit | NY taxable above $500,000 | +$1,133.64 |
| New York City fixed school credit | income above $250,000 | +$63 |
| Colorado add-back | income above $300,000 | +$664.40 |
| Illinois exemption | income above $250,000 | +$144.79 |
| Maryland exemption | income above $100,000, $125,000, $150,000 | up to +$127 each |
| Missouri federal tax deduction | income above $25,000, $50,000, $100,000, $125,000 | up to about +$62 |
| Oregon exemption credit | income above $100,000 | +$260 |
| Oregon federal tax subtraction | income of $125,000, then every $5,000 to $145,000 | about +$150 to +$175 each |
| Portland Arts Tax | income above $20,000 | +$50 |
| California exemption credit | every $2,500 of income above $252,203 | +$6 |

Official schedules print the tax at each bracket edge in whole dollars. Using those printed
amounts can move tax by less than $1 at an edge.
