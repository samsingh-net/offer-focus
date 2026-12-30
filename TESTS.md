# Tests

How Offer Focus is checked, and five end-to-end cases worked out by hand.


> **December 23, 2026: federal rules moved from 2026 to 2027.** The hand-checked and random cases below were worked out by their checkers under 2026 rules, and that working is kept as written. In the test files their federal income tax and Social Security lines were moved to 2027 by a separate script that uses only the two published schedules, after it had reproduced every 2026 figure to within 3 cents. State and city lines are unchanged, except Missouri's, which depends on federal tax.

## Run the tests

```powershell
npm test
```

562 tests in 27 files.

| File | Tests | What it checks |
|---|---:|---|
| `tests/vesting.test.ts` | 25 | Cliffs, vest dates, custom yearly percentages, refreshers, options, price scenarios. Every schedule vests exactly 100%, and the starting split for a custom schedule adds up to 100 for 1 to 6 years. |
| `tests/tax.test.ts` | 61 | Federal, Social Security, Medicare, 18 states and DC, 7 city or local taxes, state payroll taxes, for all 29 metros. |
| `tests/comp.test.ts` | 40 | Yearly pay, 401(k) match, ESPP, unsellable equity, start dates, career score, number formatting, pre-tax benefits, the sign-on withholding note. |
| `tests/extras.test.ts` | 39 | Repayment clauses, 401(k) match vesting, the cost of leaving early, rent and commute checks, market check, pay per hour, the startup what-if. |
| `tests/letter.test.ts` | 43 | The offer-letter reader: each figure and date goes to the words it follows; company names. |
| `tests/letter-strange.test.ts` | 61 | Letter wordings the reader once got wrong with confidence: ranges, split sign-ons, repayment terms, uneven vesting, cities named for another reason. |
| `tests/letter-blind.test.ts` | 97 | Layouts and wordings from the blind test: a town and its state on two lines, monthly pay, tables, page headers, old offers repeated in new ones, email threads, relative deadlines. |
| `tests/outputs.test.ts` | 18 | Summary sentences, negotiation emails, memo table, saved-file validation. |
| `tests/equity-story.test.ts` | 13 | The plain-word sentences about a stock grant: RSUs and options, an uneven split, refreshers, the three share-price what-ifs (one hand-computed), what cannot be sold. |
| `tests/random-checks.test.ts` | 14 | Thirteen random cases computed by independent checkers from official sources (below). |
| `tests/year-notes.test.ts` | 11 | The sentences under the year charts: one-time cash that stops (in any year, with or without a raise) and the vesting cliff. |
| `tests/blank-offers.test.ts` | 9 | An offer with no base salary is left out of the comparison and named; the others keep their letter and colour slot. |
| `tests/handoff.test.ts` | 7 | Offer names arriving in the address: names only, pay-shaped values dropped. |
| `tests/plan.test.ts` | 20 | Year-by-year leader, cash kept, what to ask for, questions with a reason, terms of a letter worth changing, the call script. |
| `tests/letter-questions.test.ts` | 8 | The questions for the recruiter: one for each pay term the letter leaves out, and none of the letter's words kept. |
| `tests/hand-checked.test.ts` | 6 | The five cases below: the engine must match the hand computation to within 2 cents on 20 figures in each of 4 years. |
| `tests/sections.test.ts` | 5 | The "N of M filled" counts on the Offers form sections. |
| `tests/samples.test.ts` | 4 | The fictional demo offers are valid and labelled fictional. |
| `tests/csv.test.ts` | 3 | The spreadsheet export, including formula-safe cells. |
| `tests/answer.test.ts` | 12 | The answer sentence, the question rows and their short answers, and that the gap equals first total minus second for every measure, year and share price. |
| `tests/shown.test.ts` | 17 | Whole-dollar rounding: every breakdown column adds up to the total on screen, and parts add up to their line. |
| `tests/offer-list.test.ts` | 21 | The offer list: no limit, at most four compared, adding never deletes, status, remove and undo, opening a file. |
| `tests/storage.test.ts` | 9 | Saving in the browser: one key, blocked, full and unreadable storage, clearing, older files. |
| `tests/route.test.ts` | 4 | Screen addresses, old links, and nothing but a screen name in the address. |
| `tests/sources.test.ts` | 3 | The source lines shown beside the figures name the tax year, the price source and their dates. |
| `tests/address.test.ts` | 3 | Moving saved offers from the old address to the new one, once. |
| `tests/share.test.ts` | 9 | The share link: what it holds, what it leaves out, damaged links. |

The interface is also checked in a real browser before each release: layout at phone and desktop widths, contrast, large text,
saving, and that the page makes no network requests. Those scripts are not in this repository.

The letter reader is scored separately on 60 letters it had not seen. They are not in this repository.

## What "official" means in the tax tests

- **OFFICIAL** tests assert a number printed in a government document: the tax at each bracket
  threshold in IRS Rev. Proc. 2025-32 Table 3, California's 2026 Schedule X, the DC and Maryland
  2026 schedules, New York's recapture constants, and the three worked examples Missouri prints
  ($4,000 taxable gives $59.60; $12,300 gives $397.61; $35,000 gross gives $707.81).
- **DERIVED** tests apply an official rate or formula by hand, with the arithmetic in a comment.
  Flat-rate states print a rate and a deduction but no worked annual example, so their tests are
  derived.
- New York and New York City print threshold amounts in whole dollars, so those tests allow $1.
- Vesting has no government worked example. Vesting tests are hand-computed from the schedule's
  definition and backed by invariants.

Sources for every figure: [`docs/DATA-SOURCES.md`](docs/DATA-SOURCES.md).

## Thirteen random cases checked from official sources

A second, stricter check. Six fresh AI checkers were each told to invent random new-grad offers
in assigned cities and to work out every tax by hand **from official government documents they
opened themselves**. They were not allowed to read this project's code, data or docs. Their
answers were then compared with the app, tax by tax, to within 2 cents.

| # | City | Wages | Federal | Social Security | Medicare | State | City/local | State payroll | Result |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| 1 | seattle | $227,746.00 | $44,182.72 | $11,439.00 | $3,552.03 | $0.00 | $0.00 | $2,810.14 | Match |
| 2 | phoenix | $124,072.00 | $18,511.28 | $7,692.46 | $1,799.04 | $2,708.05 | $0.00 | $0.00 | See note |
| 3 | tampa | $174,482.00 | $30,609.68 | $10,817.88 | $2,529.99 | $0.00 | $0.00 | $0.00 | Match |
| 4 | new-york | $282,700.00 | $62,079.25 | $11,439.00 | $4,843.45 | $18,817.05 | $9,902.42 | $443.11 | Match |
| 5 | st-louis | $93,668.00 | $11,776.96 | $5,807.42 | $1,358.19 | $3,382.18 | $936.68 | $0.00 | See note |
| 6 | denver | $280,155.00 | $61,188.50 | $11,439.00 | $4,783.64 | $11,618.42 | $69.00 | $811.80 | Match |
| 7 | boston | $143,112.00 | $23,080.88 | $8,872.94 | $2,075.12 | $6,835.60 | $0.00 | $658.32 | Match, see note |
| 8 | baltimore | $289,684.00 | $64,523.65 | $11,439.00 | $5,007.58 | $14,846.33 | $9,161.09 | $0.00 | Match |
| 9 | new-york | $237,666.00 | $47,357.12 | $11,439.00 | $3,785.15 | $14,596.75 | $8,196.58 | $443.11 | Match |
| 10 | san-diego | $144,128.00 | $23,324.72 | $8,935.94 | $2,089.86 | $9,014.76 | $0.00 | $1,873.66 | See note |
| 11 | chicago | $108,956.00 | $15,140.32 | $6,755.27 | $1,579.86 | $5,248.53 | $0.00 | $0.00 | Match |
| 12 | minneapolis | $307,480.00 | $70,752.25 | $11,439.00 | $5,425.78 | $23,271.12 | $0.00 | $814.00 | Match, see note |
| 13 | philadelphia | $186,424.00 | $33,475.76 | $11,439.00 | $2,703.15 | $5,723.22 | $6,962.94 | $130.50 | Match |

Result: **9 cases matched the app outright. 1 found a real difference, now fixed. 3 differed for
reasons on the checker's side.** In detail:

- **phoenix.** The checker's main answer was $2,699.30, using a $16,100 Arizona standard deduction inferred from the statute's inflation rule. The only figure Arizona has published is $15,750 (2025), which the app uses; the checker's own alternative with $15,750 is $2,708.05 and that is what is asserted here. The gap is $8.75.
- **st-louis.** The checker reported $3,382.28. Its own working multiplies 4.7% x 66,365.46 and writes 3,119.2766; the product is 3,119.1766, so the correct total is 263 + 3,119.18 = $3,382.18, which is what the app gives. A 10-cent arithmetic slip by the checker, not a difference in method.
- **boston.** The checker could not open mass.gov and took the 5% rate, $4,400 exemption and 0.46% paid-leave rate from search summaries. Those three figures were separately read on mass.gov in a browser on 2026-11-22 (see docs/DATA-SOURCES.md).
- **san-diego.** The checker could not open the Franchise Tax Board site and used California's 2025 schedule, standard deduction ($5,706) and exemption credit ($153), giving $9,158.88. The app uses the 2026 figures the FTB published in October 2026 ($5,900 deduction, $158 credit, indexed brackets): 3,310.88 + 9.3% x (138,228 - 75,197) - 158 = $9,014.76, which is asserted here. So this case checks federal tax, payroll taxes and SDI independently, but not California's 2026 schedule. That schedule is covered by the official-figure tests in tax.test.ts.
- **minneapolis.** This case found a real difference. The app capped Minnesota Paid Leave at the $184,500 Social Security base ($811.80). Minnesota's own 2026 documents print a $185,000 cap ($814.00). The app was changed to $185,000.

Things this check covered that the earlier ones did not: New York's high-income recapture
worksheet (two cases, both matched to the cent), the New York City school tax credit above and
below its $250,000 limit, Minnesota's shrinking standard deduction, Missouri's deduction for
federal tax, Maryland's exemption phase-out and Baltimore's local tax, Philadelphia's wage tax,
and Washington's and Massachusetts' paid-leave premiums.

Limits: the checkers are AI helpers, not accountants. Some official sites refused them (the
California tax board, Massachusetts, the Social Security Administration), and where that happened
the note above says what they used instead. The figures in the table are the ones the tests
assert. Sources each checker opened are listed per case in `tests/random-checks.json`.

## How the five cases were checked

> NOTE: the cost-of-living lines in the worked cases below use the 2024 price levels the checkers
> were given. On 2026-12-20 the app moved to the BEA 2025 levels. The two cost-of-living figures
> in `tests/hand-checked-cases.json` (purchasing power and left over) were recomputed for 2025 by
> the same two formulas from the checkers’ own after-tax figures; every figure before that step
> is unchanged, and the test still compares the engine with them to within 2 cents.

Each case was computed by hand by an independent checker (a separate AI helper) that was given
only `docs/METHOD.md`, the official figures in `src/data/taxRules.ts` and the metro table. It was
not allowed to read or run the engine. Its numbers were then compared with the engine's output.

Result: **all five cases match in every year, on every figure, to the cent.** The comparison is
now a permanent test (`tests/hand-checked.test.ts`). The checkers' raw output is in
`tests/hand-checked-cases.json`.

What this does and does not show: it shows the code does what the written method says. It does
not show the method matches a tax return you would file. That depends on the assumptions listed
in `docs/METHOD.md`. No human accountant has reviewed these cases.

All cases use a yearly budget of $40,000 for "left over".

## Case 1. Plain salary in Baltimore (Maryland tax, city tax, exemption phase-out)

**Inputs.** Baltimore, MD. Base $95,000. Bonus 5%. Sign-on $5,000. 401(k) match 100% up to 3%. Health premium $90 a month. No equity. Share price flat. Type these into a blank offer.

| Year | Total comp | Taxable pay | Federal | Social Security + Medicare | State | City | State payroll | After tax | After cost of living | Left over |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | $107,600.00 | $103,670.00 | $13,977.40 | $7,930.76 | $4,634.33 | $3,157.44 | $0.00 | $73,970.08 | $70,793.57 | $32,175.28 |
| 2 | $102,600.00 | $98,670.00 | $12,877.40 | $7,548.26 | $4,320.83 | $2,946.24 | $0.00 | $70,977.28 | $67,929.29 | $29,182.48 |
| 3 | $102,600.00 | $98,670.00 | $12,877.40 | $7,548.26 | $4,320.83 | $2,946.24 | $0.00 | $70,977.28 | $67,929.29 | $29,182.48 |
| 4 | $102,600.00 | $98,670.00 | $12,877.40 | $7,548.26 | $4,320.83 | $2,946.24 | $0.00 | $70,977.28 | $67,929.29 | $29,182.48 |

**Working (as written by the checker).**

```text
CASE 1, YEAR 1 (Baltimore, MD; single filer; 2026 figures; no raise, so base is $95,000 every year)

Pay pieces
- Base = $95,000.00
- Bonus = 5% x 95,000 = $4,750.00
- Sign-on (year 1) = $5,000.00
- Relocation = 0, equity = 0, ESPP gain = 0, other benefits = 0
- 401(k) match = min(95,000, 360,000) x 3% x 100% = $2,850.00
- Total comp = 95,000 + 4,750 + 5,000 + 2,850 = $107,600.00

Health premium (pre-tax for every tax): 90 x 12 = $1,080.00
Payroll wages = 95,000 + 4,750 + 5,000 - 1,080 = $103,670.00
Taxable income = payroll wages + ESPP gain (0) = $103,670.00

Federal income tax
- Taxable for federal = 103,670 - 16,100 standard deduction = 87,570
- Bracket starts at 50,400 (22%, tax at bottom $5,800): 5,800 + 0.22 x (87,570 - 50,400) = 5,800 + 0.22 x 37,170 = 5,800 + 8,177.40 = $13,977.40

Social Security: 6.2% x 103,670 (below the 184,500 base) = $6,427.54
Medicare: 1.45% x 103,670 = $1,503.215 (no additional 0.9%, wages are below 200,000)

Maryland state income tax
- Income 103,670 is above 100,000 and at most 125,000, so the personal exemption is $1,600.
- MD taxable = 103,670 - 3,400 standard deduction - 1,600 exemption = $98,670
- Bracket starts at 3,000 (4.75%, tax at bottom $90): 90 + 0.0475 x (98,670 - 3,000) = 90 + 0.0475 x 95,670 = 90 + 4,544.325 = $4,634.325

Baltimore City local tax: 3.2% x MD taxable 98,670 = $3,157.44
State payroll taxes: none for Baltimore = $0.00

Total tax = 13,977.40 + 6,427.54 + 1,503.215 + 4,634.325 + 3,157.44 + 0 = $29,699.92
After-tax pay = 103,670.00 - 29,699.92 = $73,970.08

Cost of living: Baltimore rpp = 104.487, so factor 1.04487
- Purchasing power = 73,970.08 / 1.04487 = $70,793.57
- Left over = 73,970.08 - 40,000 x 1.04487 = 73,970.08 - 41,794.80 = $32,175.28

YEARS 2 to 4 (identical to each other; no sign-on, no raise)
- Total comp = 95,000 + 4,750 + 2,850 = $102,600.00
- Payroll wages = taxable income = 95,000 + 4,750 - 1,080 = $98,670.00
- Federal: 5,800 + 0.22 x (98,670 - 16,100 - 50,400 = 32,170) = $12,877.40
- Social Security 6.2% x 98,670 = $6,117.54; Medicare 1.45% x 98,670 = $1,430.715
- Maryland: income is 100,000 or less, so exemption is $3,200 (not $1,600). MD taxable = 98,670 - 3,400 - 3,200 = 92,070. Tax = 90 + 0.0475 x (92,070 - 3,000) = 90 + 4,230.825 = $4,320.825
- Baltimore City: 3.2% x 92,070 = $2,946.24
- Total tax = $27,692.72; after-tax = $70,977.28
- Purchasing power = 70,977.28 / 1.04487 = $67,929.29; left over = 70,977.28 - 41,794.80 = $29,182.48
```

**Also checked.** Four-year totals: total comp $415,400.00 (107,600 + 3 x 102,600); after-tax pay $286,901.92 (73,970.08 + 3 x 70,977.28); purchasing power $274,581.45 (computed from unrounded yearly values: 70,793.5724 + 3 x 67,929.2926).

**Choices the checker had to make.**

- Medicare ($1,503.215 year 1; $1,430.715 years 2-4) and Maryland tax ($4,634.325; $4,320.825) land on a half cent; I kept them unrounded rather than rounding each tax line to cents. Rounding each line to the cent could shift a total by one cent.
- Year 1 payroll wages ($103,670) are over $100,000, so Maryland's exemption drops to $1,600 in year 1 but is $3,200 in years 2 to 4. I used income = taxable income as defined in METHOD.md, which is after subtracting health premiums, as the test for the exemption.
- Maryland standard deduction: taxRules.ts uses $3,400 (the Maryland estimated-tax worksheet prints $3,350). I used $3,400 as the data file says.
- Total purchasing power in extra is the sum of unrounded yearly values; summing the rounded yearly figures gives $274,581.46.

## Case 2. Big bonus in New York (state recapture and city tax)

**Inputs.** New York, NY. Base $110,000. Bonus 45%. Sign-on $15,000. Relocation $5,000. 401(k) match 100% up to 4%. Health premium $150 a month. No equity. Share price flat. This is the fictional sample offer "Brasswhistle Capital".

| Year | Total comp | Taxable pay | Federal | Social Security + Medicare | State | City | State payroll | After tax | After cost of living | Left over |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | $183,900.00 | $177,700.00 | $31,382.00 | $13,594.05 | $10,012.30 | $6,009.02 | $443.11 | $116,259.52 | $103,283.96 | $71,234.32 |
| 2 | $163,900.00 | $157,700.00 | $26,582.00 | $12,064.05 | $8,832.30 | $5,279.42 | $443.11 | $104,499.12 | $92,836.12 | $59,473.92 |
| 3 | $163,900.00 | $157,700.00 | $26,582.00 | $12,064.05 | $8,832.30 | $5,279.42 | $443.11 | $104,499.12 | $92,836.12 | $59,473.92 |
| 4 | $163,900.00 | $157,700.00 | $26,582.00 | $12,064.05 | $8,832.30 | $5,279.42 | $443.11 | $104,499.12 | $92,836.12 | $59,473.92 |

**Working (as written by the checker).**

```text
ASSUMPTIONS: single filer, 2026 law for all years, standard deduction, New York metro (NY state + NYC). Budget $40,000, raise 0%, RPP 112.563 (factor 1.12563). No equity, so the base scenario changes nothing. The year-2 sign-on is $0 because none was stated.

YEAR 1
Pay
Base = 110,000.00. Bonus = 110,000 x 45% = 49,500.00. Sign-on = 15,000.00. Relocation = 5,000.00 (taxable cash).
401(k) match = min(110,000, 360,000) x 4% x 100% = 4,400.00. Equity, ESPP and other benefits = 0.
Total comp = 110,000 + 49,500 + 15,000 + 5,000 + 4,400 = 183,900.00.

Taxable income
Health premium = 150 x 12 = 1,800.00 (pre-tax for every tax).
Payroll wages = 110,000 + 49,500 + 15,000 + 5,000 - 1,800 = 177,700.00. ESPP gain = 0, so taxable income = 177,700.00.

Federal income tax
Federal taxable = 177,700 - 16,100 = 161,600. Bracket: 24% over 105,700, base 17,966.
Tax = 17,966 + 0.24 x (161,600 - 105,700 = 55,900) = 17,966 + 13,416 = 31,382.00.

FICA
Social Security = 177,700 x 6.2% = 11,017.40 (under the 184,500 cap).
Medicare = 177,700 x 1.45% = 2,576.65 (no 0.9% add-on, under 200,000).

New York State income tax
NY taxable = 177,700 - 8,000 = 169,700.
Schedule tax = 4,191 + 5.9% x (169,700 - 80,650 = 89,050) = 4,191 + 5,253.95 = 9,444.95 (for reference only).
Recapture: income 177,700 is above 107,650 and NY taxable 169,700 is at most 215,400. Fraction = (177,700 - 107,650) / 50,000 = 1.401, capped at 1.0000.
State tax = flat 5.9% x 169,700 = 10,012.30.

New York City income tax
NYC schedule on NY taxable 169,700: 1,813 + 3.876% x (169,700 - 50,000 = 119,700) = 1,813 + 4,639.572 = 6,452.572.
School tax credit: fixed $63 (income 177,700 is at most 250,000). Rate part (NY taxable at most 500,000): 21 + 0.228% x (169,700 - 12,000 = 157,700) = 21 + 359.556 = 380.556. Total credit = 63 + 380.556 = 443.556.
NYC tax = 6,452.572 - 443.556 = 6,009.016, shown as 6,009.02.

State payroll taxes
Paid Family Leave = 177,700 x 0.432% = 767.664, capped at 411.91.
Disability = 177,700 x 0.5% = 888.50, capped at 31.20.
Total = 411.91 + 31.20 = 443.11.

Totals
Total tax = 31,382 + 11,017.40 + 2,576.65 + 10,012.30 + 6,009.016 + 443.11 = 61,440.476, shown as 61,440.48.
After-tax pay = 177,700 - 61,440.476 = 116,259.524, shown as 116,259.52.
Purchasing power = 116,259.524 / 1.12563 = 103,283.96.
Left over = 116,259.524 - 40,000 x 1.12563 (= 45,025.20) = 71,234.32.

YEAR 2
Sign-on and relocation drop out (the year-2 sign-on is $0). Payroll wages = 110,000 + 49,500 - 1,800 = 157,700. Total comp = 163,900.
Federal taxable = 141,600; tax = 17,966 + 0.24 x 35,900 = 26,582.00.
Social Security = 9,777.40. Medicare = 2,286.65.
NY taxable = 149,700. Recapture fraction = 50,050 / 50,000 = 1.001, capped at 1, so state tax = 5.9% x 149,700 = 8,832.30.
NYC schedule = 1,813 + 3.876% x 99,700 = 5,677.372. Credit = 63 + 21 + 0.228% x 137,700 (313.956) = 397.956. NYC tax = 5,279.416, shown as 5,279.42.
State payroll = 443.11 (both caps reached again).
Total tax = 53,200.876, shown as 53,200.88. After-tax = 104,499.124, shown as 104,499.12. Purchasing power = 92,836.12. Left over = 59,473.92.

YEARS 3 AND 4
Same as year 2 (raise 0%, no new sign-on, no relocation, no equity), so every figure matches year 2.
```

**Also checked.** New York recapture worksheet: Year 1 and year 2 both use the same one, the worksheet for NY taxable income of $215,400 or less with income above $107,650. The 2026 data file lists the recapture worksheets as 7, 8 and 9, and I map this branch to Worksheet 7 by inference (see ambiguities). Year 1: income $177,700 is $70,050 above the $107,650 start, which is more than the $50,000 phase width, so the fraction is 1.0 and the state tax is the flat 5.9% of NY taxable ($169,700), not the schedule. Year 2: income $157,700 is $50,050 above the start, so the raw fraction is 1.0010, capped at 1.0, and the tax is again the flat 5.9% of NY taxable ($149,700). Year 2 is only $50 past the point where recapture is complete. Neither year reaches the $215,400 NY taxable branch (the schedule plus $567 plus $2,047 x fraction). Four-year totals: total comp $675,600.00 (183,900 + 3 x 163,900). After-tax pay $429,756.90 (116,259.524 + 3 x 104,499.124, unrounded). Summing the cent-rounded yearly figures gives $429,756.88; the difference is rounding.

**Choices the checker had to make.**

- Worksheet numbering: METHOD.md describes the recapture branches by formula only and does not name worksheet numbers. taxRules.ts only says the recapture follows IT-2105-I worksheets 7, 8 and 9. I read the branch for NY taxable of $215,400 or less (flat 5.9% once fully phased in) as Worksheet 7, the branch for NY taxable above $215,400 as Worksheet 8, and the very-high-income branch (highBracketStart $1,077,550) as Worksheet 9. That mapping is inferred; I did not open the IRS/NYS form itself. The computed amounts do not depend on the numbering.
- Year 2 is only $50 above the end of the recapture phase-in (income 157,700 vs 107,650 + 50,000 = 157,650). The raw fraction 1.0010 must be capped at 1.0 as I assumed. If the engine did not cap it, year 2 state tax would differ by 0.001 x (9,444.95 minus 8,832.30), which is negligible, but the method text implies a straight-line move that ends at the flat rate.
- Year-2 sign-on: the case lists one sign-on of $15,000 labelled year 1 and none for year 2, so I used $0.
- Rounding: I carried unrounded values and rounded to cents only for output. Summing the cent-rounded yearly after-tax figures gives $429,756.88 vs $429,756.90 unrounded (the extra field reports the unrounded sum).
- NYC school credit: I applied the 0.171% / 0.228% rate part to NY taxable income (169,700 and 149,700) as METHOD.md says, in addition to the fixed $63.
- State payroll: PFL and disability caps are computed against payroll wages (after the health premium); either way both caps bind, so the result is the same.

## Case 3. RSUs with a cliff, refreshers and an ESPP in San Francisco

**Inputs.** San Francisco, CA. Base $150,000. Bonus 10%. Sign-on $25,000. RSUs $180,000 over 4 years, 12-month cliff, quarterly. Refreshers $30,000 a year, each over 4 years. 401(k) match 50% up to 6%. Health premium $120 a month. ESPP 15% discount, 5% of base. Other benefits $2,400. Share price flat. This is the fictional sample offer "Quillfeather Systems".

| Year | Total comp | Taxable pay | Federal | Social Security + Medicare | State | City | State payroll | After tax | After cost of living | Left over |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | $243,223.53 | $234,883.53 | $46,466.73 | $15,127.66 | $17,455.03 | $0.00 | $3,036.28 | $152,797.83 | $132,163.19 | $106,552.63 |
| 2 | $225,723.53 | $217,383.53 | $40,906.05 | $14,716.41 | $15,827.53 | $0.00 | $2,808.78 | $143,124.77 | $123,796.43 | $96,879.57 |
| 3 | $233,223.53 | $224,883.53 | $43,266.73 | $14,892.66 | $16,525.03 | $0.00 | $2,906.28 | $147,292.83 | $127,401.62 | $101,047.63 |
| 4 | $240,723.53 | $232,383.53 | $45,666.73 | $15,068.91 | $17,222.53 | $0.00 | $3,003.78 | $151,421.58 | $130,972.80 | $105,176.38 |

**Working (as written by the checker).**

```text
CASE 3, San Francisco CA, base scenario (0% share-price change a year). San Francisco: CA state tax, no city tax, CA SDI 1.3% no cap, RPP 115.613 (1.15613).

YEAR 1
Pay pieces
- Base = $150,000 (raise 0%). Bonus = 10% x 150,000 = $15,000. Sign-on = $25,000. Relocation = $0.
- Equity, initial RSU grant $180,000 over 48 months, quarterly vests, 12-month cliff, even schedule. Nothing vests before month 12. The vest at month 12 releases everything accrued: 12/48 = 25% x 180,000 = $45,000 (share price 0% change, factor 1). Months 3, 6, 9 vest nothing. So year-1 initial-grant equity = $45,000. Refreshers: first one is granted at month 12 and starts vesting at month 15, so $0 in year 1. Equity = $45,000.
- ESPP: d = 0.15. Contribution = min(5% x 150,000 = 7,500; 25,000 x 0.85 = 21,250) = $7,500. Gain = 7,500 x 0.15 / 0.85 = $1,323.53.
- 401(k) match = min(150,000; 360,000) x 6% x 50% = $4,500.
- Other benefits = $2,400. Health premium = 120 x 12 = $1,440 (pre-tax).
- Total comp = 150,000 + 15,000 + 25,000 + 0 + 45,000 + 1,323.53 + 4,500 + 2,400 = $243,223.53.
Taxable income
- Payroll wages = 150,000 + 15,000 + 25,000 + 0 + 45,000 - 1,440 = $233,560.00.
- Taxable income = 233,560 + 1,323.53 (ESPP) = $234,883.53.
Federal income tax: 234,883.53 - 16,100 = 218,783.53. Bracket starts at 201,775 (32%, base 41,024): 41,024 + 0.32 x (218,783.53 - 201,775 = 17,008.53) = 41,024 + 5,442.73 = $46,466.73.
Social Security: 6.2% x min(233,560; 184,500) = 0.062 x 184,500 = $11,439.00.
Medicare: 1.45% x 233,560 = 3,386.62; plus 0.9% x (233,560 - 200,000 = 33,560) = 302.04; total $3,688.66. (ESPP gain is excluded from both FICA taxes.)
California income tax: CA taxable = 234,883.53 - 5,900 = 228,983.53. Bracket starts at 75,197 (9.3%, base 3,310.88): 3,310.88 + 0.093 x (228,983.53 - 75,197 = 153,786.53) = 3,310.88 + 14,302.15 = 17,613.03. Exemption credit $158 (income 234,883.53 is below the 252,203 phase-out start, so no reduction). 17,613.03 - 158 = $17,455.03. Income is under $1,000,000 so no 1% add-on.
City tax: none = $0.
State payroll: CA SDI 1.3% x payroll wages 233,560 = $3,036.28.
Total tax = 46,466.73 + 11,439.00 + 3,688.66 + 17,455.03 + 0 + 3,036.28 = $82,085.70.
After-tax pay = 234,883.53 - 82,085.70 = $152,797.83.
Purchasing power = 152,797.83 / 1.15613 = $132,163.19.
Left over = 152,797.83 - 40,000 x 1.15613 (= 46,245.20) = $106,552.63.

YEAR 2 changes: no sign-on. Equity = initial 4 quarterly vests x 11,250 = 45,000 plus refresher 1 (granted month 12, $30,000, 4 vests x 1,875 = 7,500) = $52,500. Payroll wages 216,060; taxable 217,383.53. Federal 40,906.05, SS 11,439.00 (still capped), Medicare 3,277.41, CA 15,827.53, SDI 2,808.78, total tax 74,258.76, after-tax 143,124.77.
YEAR 3 changes: equity = 45,000 + refresher 1 (7,500) + refresher 2 (granted month 24, vests months 27-36, 7,500) = $60,000. Payroll wages 223,560; taxable 224,883.53. Federal 43,266.73, Medicare 3,453.66, CA 16,525.03, SDI 2,906.28, total tax 77,590.70, after-tax 147,292.83.
YEAR 4 changes: equity = 45,000 + 7,500 x 3 refreshers (refresher 3 granted month 36, vests months 39-48) = $67,500. Payroll wages 231,060; taxable 232,383.53. Federal 45,666.73, Medicare 3,629.91, CA 17,222.53, SDI 3,003.78, total tax 80,961.95, after-tax 151,421.58.
In all years: ESPP gain 1,323.53, match 4,500, other 2,400, SS 11,439.00, local tax 0, income always below the CA credit phase-out start, so the credit stays $158. Purchasing power and left over use RPP 1.15613 (budget cost 46,245.20 a year).
```

**Also checked.** DOWN scenario (-20% a year) equity vesting value per year, initial grant + refreshers = total: Year 1: initial $36,000.00 + refreshers $0.00 = $36,000.00 Year 2: initial $31,374.59 + refreshers $6,536.37 = $37,910.97 (rounded from 31,374.5923 + 6,536.3734) Year 3: initial $25,099.67 + refreshers $11,765.47 = $36,865.15 Year 4: initial $20,079.74 + refreshers $15,948.75 = $36,028.49 Year 2 arithmetic (down, g = -0.20): Initial grant: vests at months 15, 18, 21, 24, each 1/16 of $180,000 = $11,250 (the month-12 cliff vest of 25% = $45,000 falls in year 1).   11,250 x 0.8^(15/12) = 11,250 x 0.756593 = 8,511.67   11,250 x 0.8^(18/12) = 11,250 x 0.715542 = 8,049.84   11,250 x 0.8^(21/12) = 11,250 x 0.676718 = 7,613.07   11,250 x 0.8^(24/12) = 11,250 x 0.640000 = 7,200.00   Sum = 31,374.59 Refresher 1 (granted month 12, $30,000, vests quarterly from month 15, each 1/16 = $1,875; its price moves count from its grant day, exponent (m-12)/12):   1,875 x 0.8^(3/12) = 1,875 x 0.945742 = 1,773.27   1,875 x 0.8^(6/12) = 1,875 x 0.894427 = 1,677.05   1,875 x 0.8^(9/12) = 1,875 x 0.845897 = 1,586.06   1,875 x 0.8^(12/12) = 1,875 x 0.800000 = 1,500.00   Sum = 6,536.37 Year 2 total = 31,374.59 + 6,536.37 = 37,910.97 (the other refreshers are granted at months 24 and 36 and start vesting in later years). Base-scenario equity for reference: initial $45,000 a year; refreshers $0 / $7,500 / $15,000 / $22,500.

**Choices the checker had to make.**

- State payroll base: I applied the CA SDI 1.3% to payroll wages (which exclude the ESPP discount, like Social Security and Medicare), not to taxable income. If the engine applies SDI to taxable income including the ESPP gain, SDI is $17.20 higher each year (1.3% x 1,323.53).
- Refreshers: I used exactly three (months 12, 24, 36). A refresher at month 48 would start vesting after the 4-year window, so it does not matter here. Refresher vests start one quarter after grant (month 15 for the first), and its price exponent counts months from its own grant day.
- Cliff and year boundaries: the month-12 vest (25% of the initial grant) is counted in year 1 (months 1-12), and the vest at month 24, 36 or 48 belongs to years 2, 3 and 4.
- Sign-on has no year-2 amount, so it is $0 in years 2-4.
- California exemption credit: Method text says the credit shrinks above 252,203 of income; taxable income is below that in every year, so no reduction applies. Credit is subtracted from tax after the schedule.

## Case 4. Back-loaded vesting and a split sign-on in Seattle, share price up 20% a year

**Inputs.** Seattle, WA. Base $135,000. Bonus 12%. Sign-on $30,000 in year 1 and $20,000 in year 2. Relocation $8,000. RSUs $140,000 over 4 years, 12-month cliff, every 6 months, 5% / 15% / 40% / 40%. 401(k) match 50% up to 4%. Health premium $60 a month. Share price up 20% a year. This is the fictional sample offer "Otterworks" with the share price set to Up.

| Year | Total comp | Taxable pay | Federal | Social Security + Medicare | State | City | State payroll | After tax | After cost of living | Left over |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | $200,300.00 | $196,880.00 | $35,985.20 | $14,293.76 | $0.00 | $0.00 | $2,631.11 | $143,969.93 | $129,547.41 | $99,516.73 |
| 2 | $202,822.61 | $199,402.61 | $36,590.63 | $14,330.34 | $0.00 | $0.00 | $2,645.74 | $145,835.90 | $131,226.46 | $101,382.70 |
| 3 | $246,452.35 | $243,032.35 | $49,074.35 | $15,350.26 | $0.00 | $0.00 | $2,898.80 | $175,708.94 | $158,106.90 | $131,255.74 |
| 4 | $264,962.82 | $261,542.82 | $54,997.70 | $15,785.26 | $0.00 | $0.00 | $3,006.16 | $187,753.70 | $168,945.05 | $143,300.50 |

**Working (as written by the checker).**

```text
YEAR 1 (all figures from METHOD.md, taxRules.ts, metros.ts; Seattle, WA; raise 0%; UP scenario +20%/yr)

1. Pay
- Base = 135,000.00
- Bonus = 12% x 135,000 = 16,200.00
- Sign-on (year 1 amount) = 30,000.00
- Relocation (year 1) = 8,000.00, taxable cash
- Equity vesting in year 1: the only vest is at month 12. Schedule 5/15/40/40, linear within each year, so the target at month 6 is 2.5% and at month 12 is 5%. The month-6 vest date is before the 12-month cliff, so nothing vests. At month 12 (first vest date on or after the cliff) the 2.5% + 2.5% = 5% accrued is released. Value = 140,000 x 0.05 x 1.2^(12/12) = 7,000 x 1.2 = 8,400.00
- ESPP gain = 0 (no ESPP)
- 401(k) match = min(135,000, 360,000) x 4% x 50% = 135,000 x 0.04 x 0.5 = 2,700.00
- Other benefits = 0
- Total comp = 135,000 + 16,200 + 30,000 + 8,000 + 8,400 + 0 + 2,700 + 0 = 200,300.00

2. Taxable wages
- Health premium = 60 x 12 = 720 (pre-tax for every tax)
- Payroll wages = 135,000 + 16,200 + 30,000 + 8,000 + 8,400 - 720 = 196,880.00
- Taxable income = payroll wages + ESPP gain (0) = 196,880.00

3. Federal income tax
- Federal taxable = 196,880 - 16,100 = 180,780.00
- Bracket starting at 105,700 (24%, base 17,966): 17,966 + (180,780 - 105,700) x 0.24 = 17,966 + 75,080 x 0.24 = 17,966 + 18,019.20 = 35,985.20

4. FICA
- Social Security = 6.2% x min(196,880, 184,500) = 0.062 x 184,500 = 11,439.00
- Medicare = 1.45% x 196,880 = 2,854.76; additional Medicare 0.9% x max(0, 196,880 - 200,000) = 0; total 2,854.76

5. State, local, state payroll
- Washington state income tax = 0; city/local = 0 (metros.ts: Seattle has local null)
- Paid Leave employee = 1.13% x 71.43% x min(196,880, 184,500) = 0.0113 x 0.7143 x 184,500 = 1,489.21 (1,489.208355)
- WA Cares = 0.58% x 196,880 (no cap) = 1,141.90 (1,141.904)
- State payroll total = 2,631.11 (2,631.112355)

6. Totals
- Total tax = 35,985.20 + 11,439.00 + 2,854.76 + 0 + 0 + 2,631.11 = 52,910.07
- After-tax pay = 196,880.00 - 52,910.07 = 143,969.93 (equity is sellable, so it is included)

7. Cost of living (Seattle RPP 111.133)
- Purchasing power = 143,969.93 / 1.11133 = 129,547.41
- Left over = 143,969.93 - 40,000 x 1.11133 = 143,969.93 - 44,453.20 = 99,516.73

LATER YEARS
- Year 2: base, bonus and match unchanged (0% raise). Sign-on 20,000, no relocation. Equity = 13,802.61 (month 18) + 15,120.00 (month 24) = 28,922.61. Wages = 135,000 + 16,200 + 20,000 + 28,922.61 - 720 = 199,402.61. Federal taxable 183,302.61 gives 17,966 + 77,602.61 x 0.24 = 36,590.63. Social Security stays at the 184,500 cap (11,439.00). Medicare 2,891.34 (still under the 200,000 threshold). WA Cares 1,156.54; Paid Leave 1,489.21 (capped). Total tax 53,566.71; after-tax 145,835.90.
- Year 3: no sign-on or relocation. Equity = 44,168.35 + 48,384.00 = 92,552.35. Wages = 135,000 + 16,200 + 92,552.35 - 720 = 243,032.35. Federal taxable 226,932.35 falls in the 201,775 bracket (32%): 41,024 + 25,157.35 x 0.32 = 49,074.35. Medicare 1.45% x 243,032.35 + 0.9% x 43,032.35 = 3,524.00 + 387.29 = 3,911.26. Social Security capped. WA Cares 1,409.59; Paid Leave 1,489.21. Total tax 67,323.41; after-tax 175,708.94.
- Year 4: equity = 53,002.02 + 58,060.80 = 111,062.82. Wages = 135,000 + 16,200 + 111,062.82 - 720 = 261,542.82. Federal taxable 245,442.82 (32% bracket): 41,024 + 43,667.82 x 0.32 = 54,997.70. Medicare = 3,792.42 + 553.84 = 4,346.26. Social Security capped. WA Cares 1,516.95; Paid Leave 1,489.21. Total tax 73,789.11; after-tax 187,753.70.
- Purchasing power and left over in later years use the same 1.11133 factor (see the fields above).
```

**Also checked.** VEST SCHEDULE (UP scenario, +20% a year; value = 140,000 x fraction x 1.2^(month/12)): - Month 6: cumulative target 2.5%, but before the 12-month cliff, so nothing vests. - Month 12: fraction 5.0% (cliff releases everything accrued so far, 2.5% + 2.5%); value 7,000 x 1.2 = $8,400.00 (year 1) - Month 18: fraction 7.5%; value 10,500 x 1.2^1.5 (1.314534) = $13,802.61 (year 2) - Month 24: fraction 7.5%; value 10,500 x 1.44 = $15,120.00 (year 2) - Month 30: fraction 20.0%; value 28,000 x 1.2^2.5 (1.577441) = $44,168.35 (year 3) - Month 36: fraction 20.0%; value 28,000 x 1.728 = $48,384.00 (year 3) - Month 42: fraction 20.0%; value 28,000 x 1.2^3.5 (1.892929) = $53,002.02 (year 4) - Month 48: fraction 20.0%; value 28,000 x 2.0736 = $58,060.80 (year 4) Fractions sum to 100%. EQUITY VESTING IN EACH YEAR, BASE SCENARIO (0%): year 1 $7,000.00; year 2 $21,000.00; year 3 $56,000.00; year 4 $56,000.00 (total $140,000.00). Health premium: 60 x 12 = $720 a year, deducted pre-tax in every year (included in the wage figures above). Payroll-tax split: Paid Leave (employee) / WA Cares per year: Y1 1,489.21 / 1,141.90; Y2 1,489.21 / 1,156.54; Y3 1,489.21 / 1,409.59; Y4 1,489.21 / 1,516.95. Paid Leave hits the $184,500 cap in every year. Constants: Seattle price parity 111.133, so the budget is priced at 40,000 x 1.11133 = $44,453.20 a year. Figures are rounded to cents at the end only. The engine may round at different points, so a cent or two of difference is possible.

**Choices the checker had to make.**

- Month 12 vest date assigned to year 1 (months 1-12 = year 1), and the month-6 vest (2.5%) is dropped before the cliff then released at month 12 together with the next 2.5%.
- The WA Paid Leave and WA Cares premiums are applied to payroll wages (after the health premium deduction), following the stated rule that health premiums are pre-tax for every tax. The equity vest is valued in the year of vest at the price implied by 1.2^(m/12).
- Paid Leave rate is computed unrounded as 0.0113 x 0.7143 = 0.00807159 and not rounded to 0.81%.
- Left over uses the full RPP 111.133 (budget 40,000 x 1.11133), and purchasing power divides after-tax pay by 1.11133.

## Case 5. Startup options that cannot be sold, in Austin

**Inputs.** Austin, TX. Base $125,000. Sign-on $5,000. 24,000 options, strike $2.50, share value $6.00, private company, 4 years, 12-month cliff, monthly. Other benefits $1,200. Share price flat. This is the fictional sample offer "Moonpine Labs".

| Year | Total comp | Taxable pay | Federal | Social Security + Medicare | State | City | State payroll | After tax | After cost of living | Left over |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | $152,200.00 | $130,000.00 | $19,934.00 | $9,945.00 | $0.00 | $0.00 | $0.00 | $100,121.00 | $102,095.53 | $60,894.60 |
| 2 | $147,200.00 | $125,000.00 | $18,734.00 | $9,562.50 | $0.00 | $0.00 | $0.00 | $96,703.50 | $98,610.63 | $57,477.10 |
| 3 | $147,200.00 | $125,000.00 | $18,734.00 | $9,562.50 | $0.00 | $0.00 | $0.00 | $96,703.50 | $98,610.63 | $57,477.10 |
| 4 | $147,200.00 | $125,000.00 | $18,734.00 | $9,562.50 | $0.00 | $0.00 | $0.00 | $96,703.50 | $98,610.63 | $57,477.10 |

**Working (as written by the checker).**

```text
CASE 5, Austin TX, base scenario (share price change 0% a year), raise 0%, living budget $40,000.

YEAR 1
Step 1. Pay.
 Base = $125,000.00 x (1 + 0%)^0 = $125,000.00. Bonus = $0.00. Sign-on (year 1) = $5,000.00. Relocation = $0.00. ESPP gain = $0.00. 401(k) match = $0.00. Other benefits = $1,200.00.

Step 2. Equity vesting (options, 24,000, 4 years = 48 months, even schedule, 12-month cliff, monthly vest dates).
 Even schedule: cumulative target at month m is m / 48. Nothing vests before month 12. At month 12 the first vest date releases everything accrued so far: 12/48 = 25% = 6,000 options. Each month after that releases 1/48 = 500 options.
 Value per option at 0% a year: max(0, $6.00 x (1.00)^(m/12) - $2.50) = $3.50, the same at every month.
 Year 1 (months 1 to 12) contains only the cliff vest: 6,000 x $3.50 = $21,000.00.
 (Years 2, 3 and 4 each have 12 monthly vests of 500 = 6,000 options x $3.50 = $21,000.00.)
 These options are not sellable (private company), so the $21,000.00 is paper value only.

Step 3. Total comp = base + bonus + sign-on + relocation + equity + ESPP gain + match + other benefits
 = 125,000 + 0 + 5,000 + 0 + 21,000 + 0 + 0 + 1,200 = $152,200.00.

Step 4. Taxable pay. Health premium = $0.
 Payroll wages = base + bonus + sign-on + relocation + SELLABLE equity - health premiums = 125,000 + 0 + 5,000 + 0 + 0 - 0 = $130,000.00. (The unsellable options are left out.)
 Taxable income = payroll wages + ESPP gain = 130,000 + 0 = $130,000.00.

Step 5. Taxes (2026, single).
 Federal income tax: taxable income minus standard deduction = 130,000 - 16,100 = 113,900. This falls in the 24% bracket, which starts at 105,700 with $17,966 tax at the bottom. Tax = 17,966 + 0.24 x (113,900 - 105,700) = 17,966 + 0.24 x 8,200 = 17,966 + 1,968 = $19,934.00.
 Social Security: 6.2% x 130,000 (under the $184,500 base) = $8,060.00.
 Medicare: 1.45% x 130,000 = $1,885.00. The 0.9% additional tax does not apply (wages under $200,000).
 State income tax (Texas) = $0.00. City or local tax = $0.00. State payroll taxes = $0.00.
 Total tax = 19,934 + 8,060 + 1,885 = $29,879.00.

Step 6. After-tax pay = taxable income - total tax = 130,000 - 29,879 = $100,121.00.

Step 7. Cost of living. Austin RPP = 98.066, so the factor is 0.98066.
 Purchasing power = 100,121 / 0.98066 = $102,095.53 (102,095.5275 before rounding).
 Budget priced in Austin = 40,000 x 0.98066 = $39,226.40.
 Left over = 100,121 - 39,226.40 = $60,894.60.

YEAR 2: no sign-on, so payroll wages and taxable income fall to $125,000. Federal taxable 125,000 - 16,100 = 108,900; tax = 17,966 + 0.24 x 3,200 = $18,734.00. Social Security 6.2% x 125,000 = $7,750.00. Medicare 1.45% x 125,000 = $1,812.50. Total tax $28,296.50. After-tax $96,703.50. Purchasing power 96,703.50 / 0.98066 = $98,610.63. Left over 96,703.50 - 39,226.40 = $57,477.10. Total comp = 125,000 + 21,000 + 1,200 = $147,200.00.
YEAR 3: identical to year 2 (0% raise, 6,000 options vest at $3.50 each, no sign-on).
YEAR 4: identical to year 2.
```

**Also checked.** Paper equity value vesting in each year (not sellable, so it is in total comp but not in after-tax pay). BASE (0% a year) for reference: $21,000.00 in each of years 1 to 4. DOWN scenario (-20% a year), per option value at month m = max(0, 6.00 x 0.8^(m/12) - 2.50):  Year 1: $13,800.00. Cliff vest at month 12: 6,000 options. Price = 6.00 x 0.8^(12/12) = 6.00 x 0.8 = $4.80. Value per option = 4.80 - 2.50 = $2.30. Value = 6,000 x 2.30 = $13,800.00.  Year 2: $10,573.72  Year 3: $5,458.98  Year 4: $1,388.38  In year 4 the options vesting in the last months are underwater, so max(0, ...) sets them to zero. The price falls to $2.50 at about month 45.6 (0.8^(m/12) = 0.41667), so months 46 to 48 contribute $0.00, for example month 48 is 6.00 x 0.4096 = 2.4576, below the 2.50 strike. UP scenario (+20% a year), per option value at month m = max(0, 6.00 x 1.2^(m/12) - 2.50):  Year 1: $28,200.00. Cliff vest at month 12: price = 6.00 x 1.2 = $7.20. Value per option = 7.20 - 2.50 = $4.70. Value = 6,000 x 4.70 = $28,200.00.  Year 2: $32,749.71  Year 3: $42,299.66  Year 4: $53,759.59 How year 2 was summed: year 2 holds the 12 monthly vest dates at months 13, 14, ..., 24. Each releases 500 options (1/48 of 24,000). For each month m, I computed the option value 500 x max(0, 6.00 x (1+g)^(m/12) - 2.50) at the share price for that month, and added the 12 results, without rounding until the end. Down: month 13 = $1,105.78, descending by about 4% a month to month 24 = $670.00 (500 x (4.8 x ... ) i.e. 6.00 x 0.64 = 3.84 - 2.50 = 1.34 x 500); total $10,573.72. Up: month 13 = $2,405.11, rising to month 24 = $3,070.00 (6.00 x 1.44 = 8.64 - 2.50 = 6.14 x 500); total $32,749.71. Years 3 and 4 were summed the same way over months 25 to 36 and 37 to 48.  In the down and up scenarios, total comp for each year changes by (scenario equity - 21,000); taxes and after-tax pay stay as in the base case because the options cannot be sold.

**Choices the checker had to make.**

- Taxes use payroll wages that leave out the unsellable options entirely (per METHOD.md); I did not tax option exercise or vesting (ISO/NSO/AMT are listed as not modelled).
- Even schedule with a 12-month cliff: I read the cliff vest as 12/48 = 25% (6,000 options) at month 12, then 500 per month. Month 12 falls in year 1 (months 1 to 12), so year 1 gets the cliff and years 2 to 4 get 12 monthly vests each.
- The sign-on bonus is in year 1 payroll wages, which makes year 1 taxable income $130,000.
- Down scenario: options that finish underwater (price below the $2.50 strike) are valued at zero via the max(0, ...) rule, which affects the last months of year 4 only.

