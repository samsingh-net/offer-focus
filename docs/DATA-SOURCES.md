# Data sources

Every tax figure and price level in Offer Focus, where it came from, and how sure we are.
Gathered on 2026-11-22. The figures themselves are in `src/data/taxRules.ts` and `src/data/metros.ts`.

## How the data was gathered and checked

1. Ten research helpers each read official documents for a group of jurisdictions (irs.gov,
   ssa.gov, bea.gov, census.gov and state and city government sites). Third-party sites were
   allowed only for finding the official document.
2. A second, independent helper audited each group: it re-opened the official source for every
   number and marked it match, mismatch, wrong year or could not verify. Mismatches were corrected.
3. Figures the helpers could not open (some government sites refuse automated requests) were
   then opened directly in a browser where possible: Massachusetts rate, exemption and paid-leave
   rate; the Social Security wage base; Washington paid-leave premium and cap.
4. A third pass compared about 480 numbers in the code against the audited data: zero mismatches.
5. Thirteen random offer cases were then worked out by fresh checkers straight from official
   documents, without seeing the code. See `TESTS.md`.


## Status labels

- **Official, dated 2026**: read in an official document dated or labelled for 2026.
- **Official, latest available**: the newest official figure found is for an earlier year or the
  page carries no year. The 2026 figure had not been published.
- **Not confirmed**: the official page could not be opened or now shows a later year. The value
  comes from search results quoting the official site.

## Sources

### Federal income tax (2027, read December 23, 2026)

- [IRS news release IR-2026-133: tax year 2027 brackets and $16,600 standard deduction (Rev. Proc. 2026-35)](https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts)  
  Official, dated 2027. The tax at each threshold is added up from the brackets below it.

### Social Security and Medicare

- [SSA Contribution and Benefit Base (2027: $192,300)](https://www.ssa.gov/oact/cola/cbb.html)  
  Official, dated 2027.
- [IRS Topic 560, Additional Medicare Tax (0.9% over $200,000 for single filers)](https://www.irs.gov/taxtopics/tc560)  
  Official, latest available.

### IRS plan limits

- [IRS Notice 2026-66, 2027 retirement plan limits](https://www.irs.gov/pub/irs-drop/n-26-66.pdf)  
  Official, dated 2027.
- [IRS Rev. Proc. 2026-24, 2027 HSA limits](https://www.irs.gov/pub/irs-drop/rp-26-24.pdf)  
  Official, dated 2027.

### New York State

- [NY Form IT-2105 instructions (2026): rate schedule, standard deduction, recapture worksheets 7 to 9](https://www.tax.ny.gov/pdf/current_forms/it/it2105i.pdf)  
  Official, dated 2026.
- [NYS-50-T-NYS (1/26) withholding tables (cross-check of thresholds)](https://www.tax.ny.gov/pdf/publications/withholding/nys50_t_nys.pdf)  
  Official, dated 2026.
- [NY Paid Family Leave updates for 2026 (0.432%, $411.91 maximum)](https://paidfamilyleave.ny.gov/2026)  
  Official, dated 2026.
- [NY Workers Compensation Board, disability benefits employee contribution (0.5%, 60 cents a week)](https://www.wcb.ny.gov/content/main/DisabilityBenefits/employee-disability-benefits.jsp)  
  Official, latest available (not 2026-dated). Undated page describing current law.

### New York City

- [NY Form IT-2105 instructions (2026): New York City rates and school tax credit](https://www.tax.ny.gov/pdf/current_forms/it/it2105i.pdf)  
  Official, dated 2026.

### California

- [California FTB Tax News, October 2026: 2026 rate schedules, standard deduction, exemption credit](https://www.ftb.ca.gov/about-ftb/newsroom/tax-news/2026/10.html)  
  Official, dated 2026.
- [California 2025 Form 540 booklet: exemption credit phase-out and Behavioral Health Services Tax](https://www.ftb.ca.gov/forms/2025/2025-540-booklet.pdf)  
  Official, latest available (not 2026-dated). The 2026 phase-out threshold was not published yet; the 2025 threshold ($252,203) is used.
- [California EDD: 2026 SDI rate 1.3%, no wage limit](https://edd.ca.gov/en/payroll_taxes/rates_and_withholding)  
  Official, dated 2026.

### Illinois

- [Illinois Booklet IL-700-T (2026): 4.95% rate, $2,925 exemption](https://tax.illinois.gov/content/dam/soi/en/web/tax/forms/withholding/documents/currentyear/il-700-t.pdf)  
  Official, dated 2026.
- [Illinois DOR: exemption allowance and $250,000 income limit](https://tax.illinois.gov/questionsandanswers/answer.851.html)  
  Official, dated 2026.

### Michigan

- [Michigan Treasury: 2026 rate 4.25%, personal exemption $5,900](https://www.michigan.gov/taxes/business-taxes/withholding/calendar-year-tax-information)  
  Official, dated 2026.

### Detroit

- [City income tax booklet 5313 (tax year 2025): Detroit resident rate 2.4%, $600 exemption](https://www.michigan.gov/taxes/-/media/Project/Websites/taxes/Forms/City-IIT/TY2025/5313_City-Book.pdf)  
  Official, latest available (not 2026-dated). The 2026 booklet was not published yet.

### Pennsylvania

- [Pennsylvania Department of Revenue: personal income tax 3.07%, no standard deduction](https://www.pa.gov/agencies/revenue/resources/tax-types-and-information/personal-income-tax)  
  Official, latest available (not 2026-dated). Current page, not labelled with a year.
- [Pennsylvania DLI: 2026 employee unemployment compensation withholding 0.07%](https://www.pa.gov/agencies/dli/resources/for-employers-and-educators/how-to-file/uc-tax/yearly-tax-highlights)  
  Official, dated 2026.

### Philadelphia

- [City of Philadelphia Wage Tax: resident rate 3.735% from July 1, 2026](https://www.phila.gov/services/payments-assistance-taxes/business-taxes/wage-tax-employers/)  
  Official, dated 2026.

### Georgia

- [Georgia DOR 2026 Employer's Withholding Tax Guide: 4.99% rate, $15,000 standard deduction](https://dor.georgia.gov/document/document/2026-employers-tax-guide-updated-june-2026/download)  
  Official, dated 2026.

### Arizona

- [Arizona Form 140ES (2026): 2.5% rate](https://azdor.gov/sites/default/files/document/FORMS_INDIVIDUAL_2026_140ESBooklet.pdf)  
  Official, dated 2026.
- [Arizona DOR highlights: standard deduction $15,750 (tax year 2025)](https://azdor.gov/forms/individual-income-tax-highlights)  
  Official, latest available (not 2026-dated). The 2026 standard deduction was not published yet.

### North Carolina

- [North Carolina NC-30 (2026): 3.99% rate, $12,750 standard deduction](https://www.ncdor.gov/income-tax-withholding-tables-and-instructions-employers/open)  
  Official, dated 2026.

### Colorado

- [Colorado Individual Income Tax Guide: starts from federal taxable income; high-income add-back](https://tax.colorado.gov/individual-income-tax-guide)  
  Official, dated 2026.
- [Colorado DR 1098 (2026) withholding worksheet: 4.40%](https://tax.colorado.gov/sites/default/files/documents/DR_1098_Colorado_Withholding_Worksheet_for_Employees.pdf)  
  Official, dated 2026.
- [Colorado Legislative Council forecast, September 2026: no TABOR refund for tax year 2026, so no rate cut](https://content.leg.colorado.gov/sites/default/files/2026-09/sept2026-forecast-with-cover-for-remediation-and-posting-accessible.pdf)  
  Official, dated 2026. The Department of Revenue guide itself does not yet list a 2026 rate.
- [Colorado SB25-144 (enrolled): the 2026 FAMLI premium is 0.88% of wages](https://content.leg.colorado.gov/sites/default/files/documents/2025A/bills/2025a_144_enr.pdf)  
  Official, dated 2026.
- [Colorado FAMLI rule 7 CCR 1107-1: employer share is 50% of the premium; no premium above the Social Security wage base](https://www.sos.state.co.us/CCR/GenerateRulePdf.do?ruleVersionId=9914&fileName=7+CCR+1107-1)  
  Official, latest available (not 2026-dated). So the employee pays at most 0.44%. The rule version opened may not be the newest.

### Denver

- [Denver Business Tax FAQ: Occupational Privilege Tax, $5.75 a month from the employee](https://denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Department-of-Finance/Our-Divisions/Treasury/Business-Tax-Information/Business-Tax-FAQ)  
  Official, latest available (not 2026-dated). Current page, not labelled with a year.

### Massachusetts

- [Massachusetts DOR Tax Rates: 5.00% on wages; 2026 surtax of 4% over $1,107,750](https://www.mass.gov/info-details/massachusetts-tax-rates)  
  Official, dated 2026.
- [Massachusetts DOR: personal exemption $4,400 (single)](https://www.mass.gov/info-details/massachusetts-personal-income-tax-exemptions)  
  Official, dated 2026.
- [M.G.L. c.62 s.3: deduction for Social Security and Medicare tax paid, up to $2,000](https://malegislature.gov/Laws/GeneralLaws/PartI/TitleIX/Chapter62/Section3)  
  Official, dated 2026.
- [Massachusetts DFML: 2026 PFML employee share 0.18% + 0.28%, capped at the Social Security maximum](https://www.mass.gov/info-details/paid-family-and-medical-leave-employer-contribution-rates-and-calculator)  
  Official, dated 2026.

### District of Columbia

- [DC 2026 D-40ES: rate table and $16,100 standard deduction](https://otr.cfo.dc.gov/sites/default/files/dc/sites/otr/publication/attachments/2026_D40ES_Book_wLinks04012026.pdf)  
  Official, dated 2026.
- [DC Office of Tax and Revenue: individual income tax rates](https://otr.cfo.dc.gov/page/dc-individual-and-fiduciary-income-tax-rates)  
  Official, dated 2026.

### Maryland

- [Maryland Withholding Tax Facts 2026: state rate schedule and county rates](https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/legal-publications/facts/withholding-tax-facts-2026.pdf)  
  Official, dated 2026.
- [Maryland 2026 Withholding Guide: standard deduction $3,400](https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/instructions/withholding/2026/withholding-guide.pdf)  
  Official, dated 2026. The 2026 estimated-tax worksheet still prints $3,350. The difference is about $4 of tax.
- [Maryland payroll memo (Jan 1, 2026): personal exemption and its phase-out](https://www.marylandcomptroller.gov/content/dam/mdcomp/md/state-payroll/memos/2026/payroll-changes-effective-january-1-2026.pdf)  
  Official, dated 2026.

### Baltimore City

- [Maryland Withholding Tax Facts 2026: Baltimore City local rate 3.20%](https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/legal-publications/facts/withholding-tax-facts-2026.pdf)  
  Official, dated 2026.

### Minnesota

- [Minnesota DOR: 2026 brackets and $15,300 standard deduction](https://www.revenue.state.mn.us/press-release/2025-12-16/minnesota-income-tax-brackets-standard-deduction-and-dependent-exemption)  
  Official, dated 2026.
- [Minnesota DOR: tax year 2026 inflation-adjusted amounts (standard deduction limitation thresholds)](https://www.revenue.state.mn.us/sites/default/files/2025-12/inflation-adjusted-amounts-2026.pdf)  
  Official, dated 2026.
- [Minn. Stat. 290.0123 subd. 5 (standard deduction limitation formula)](https://www.revisor.mn.gov/statutes/cite/290.0123)  
  Official, dated 2026.
- [Minnesota DEED: Paid Leave premium 0.88%, employees pay up to 0.44%](https://content.govdelivery.com/accounts/MNDEED/bulletins/422fdf7)  
  Official, dated 2026. Wage cap: Minnesota documents print $185,000 for 2026 (the statute ties it to the Social Security base, $184,500). The app uses $185,000.
- [Minnesota DLI Paid Leave webinar (June 2026): 0.88% premium on wages up to $185,000; up to 0.44% from employees](https://dli.mn.gov/sites/default/files/pdf/June_2026_LS_Paid_Leave)Webinar.pdf)  
  Official, dated 2026.

### Missouri

- [Missouri MO-1040ES (2026): tax rate chart, $16,100 standard deduction, worked examples](https://dor.mo.gov/forms/MO-1040ES_2026.pdf)  
  Official, dated 2026.
- [RSMo 143.171: deduction for federal income tax](https://revisor.mo.gov/main/OneSection.aspx?section=143.171)  
  Official, latest available (not 2026-dated). Statute in force; the 2026 return instructions were not published yet.

### St. Louis

- [City of St. Louis Collector of Revenue: 1% earnings tax](https://www.stlouis-mo.gov/government/departments/collector/earnings-tax/index.cfm)  
  Official, latest available (not 2026-dated). Current page, not labelled with a year.

### Texas

- [Texas.gov: Texas does not have a state personal income tax](https://www.texas.gov/business-taxes/taxes)  
  Official, latest available (not 2026-dated).

### Florida

- [Florida Department of Revenue: Florida does not impose a personal income tax](https://floridarevenue.com/faq/Pages/FAQDetails.aspx?FAQID=1466)  
  Official, latest available (not 2026-dated).

### Oregon

- [Oregon Publication OR-ESTIMATE (2026): estimated 2026 rate chart, $2,900 standard deduction, $260 exemption credit, $8,750 federal tax subtraction](https://www.oregon.gov/dor/forms/FormsPubs/publication-or-estimate_101-026_2026.pdf)  
  Official, dated 2026. Oregon calls these estimated figures. The final 2026 return instructions were not published. The 2026 withholding formulas use $2,910 and $263 instead.
- [Oregon 2026 withholding tax formulas: federal tax subtraction steps between $125,000 and $145,000](https://www.oregon.gov/dor/forms/FormsPubs/withholding-tax-formulas_206-436_2026.pdf)  
  Official, dated 2026. A withholding table, used because the 2026 return table is not out. The 2025 return table has the same shape.
- [Oregon 2026 Combined Payroll Tax Report instructions: transit tax 0.1%, Paid Leave 1% (employee 60%) to $184,500, Workers' Benefit Fund 1.8 cents an hour (half from the worker)](https://www.oregon.gov/dor/forms/FormsPubs/combined-payroll_211-155-2_2026.pdf)  
  Official, dated 2026.

### Portland

- [City of Portland Revenue Division: Metro tax 1% above $128,000 (2026); Preschool for All 1.5% above $125,000 plus 1.5% above $250,000](https://www.portland.gov/revenue/personal-tax)  
  Official, dated 2026.
- [2026 Metro Supportive Housing Services tax tables](https://multco.us/file/metro_%26_multnomah_county_opt_form_2026_-_english-2/download)  
  Official, dated 2026.
- [2026 Multnomah County Preschool for All tax tables](https://multco.us/file/2026_multnomah_count_preschool_for_all_personal_income_tax_tables/download)  
  Official, dated 2026.
- [Portland Arts Tax, tax year 2026: $50, for income above $20,000](https://www.portland.gov/revenue/arts-tax)  
  Official, dated 2026. Read through a summarising tool, so the exact income test wording is not confirmed.

### Tennessee (Nashville)

- [Tennessee Department of Revenue, Hall Income Tax Manual: the tax never applied to wages and was repealed from 2021](https://www.tn.gov/content/dam/tn/revenue/documents/tax_manuals/august-2022/Hall-Income-Tax.pdf)  
  Official, latest available (not 2026-dated).
- [Tennessee General Assembly, HJR 17: the 2014 amendment bars any state or local tax on payroll or earned income](https://www.capitol.tn.gov/Bills/114/Bill/HJR0017.pdf)  
  Official, latest available (not 2026-dated). This is why Nashville has no city wage tax. No Metro Nashville page was opened.

### Washington

- [Washington DOR: no individual income tax](https://dor.wa.gov/taxes-rates/income-tax)  
  Official, dated 2026.
- [Washington Paid Leave: 2026 premium 1.13% up to $184,500, employee share up to 71.43%; WA Cares 0.58%](https://paidleave.wa.gov/employer-roles-responsibilities/)  
  Official, dated 2026.

### Cost of living (BEA Regional Price Parities)

- [BEA Regional Price Parities by metropolitan area, 2025 (MARPP table, released Dec 10, 2026)](https://apps.bea.gov/regional/zip/MARPP.zip)  
  Official, latest available (not 2026-dated). Read on 2026-12-20 from `MARPP_MSA_2008_2025.csv` inside that file: line 1 ("RPPs: All items") and line 3 ("RPPs: Services: Housing"), year 2025, matched to each metro by its CBSA code. The file says: "Last updated: December 10, 2026-- new statistics for 2025; revised statistics for 2021-2024." The next release is scheduled for Dec 15, 2027 (per the news release below).
- [BEA news release BEA 26-54 (Dec 10, 2026), "Real Personal Consumption Expenditures by State and Real Personal Income by State, 2025"](https://www.bea.gov/news/2026/real-personal-consumption-expenditures-state-and-real-personal-income-state-2025)  
  Official, latest available (not 2026-dated).

### Metro list (Census)

- [US Census Bureau, Vintage 2025 metropolitan area population estimates (July 1, 2025)](https://www2.census.gov/programs-surveys/popest/datasets/2020-2025/metro/totals/cbsa-est2025-alldata.csv)  
  Official, dated 2026.

## Known weak spots

Counts: 50 official, dated 2026; 15 official, latest available (not 2026-dated).

| Item | Used | Why it is weak | Size of the effect |
|---|---|---|---|
| Oregon 2026 figures | $2,900 standard deduction, $260 exemption credit, withholding-table steps for the federal tax subtraction | Oregon's final 2026 return instructions are not published. Its estimated-tax publication and its withholding formulas disagree ($2,900 and $260 against $2,910 and $263) | A few dollars |
| Portland Arts Tax income test | $50 if income is above $20,000 | The page was read through a summarising tool | $50 |
| Tennessee and Nashville | no tax on wages | The Department of Revenue pages refused access. Based on the department's Hall tax manual and two General Assembly resolutions describing the 2014 constitutional amendment. No Metro Nashville page was opened | None expected |
| Colorado FAMLI employee share and cap | 0.44% up to $184,500 | The 0.88% total is in the enacted bill. The 50% employee share comes from the FAMLI rule and the cap is the Social Security base; the FAMLI site itself refused access | Under $10 |
| Minnesota Paid Leave wage cap | $185,000 | Two state documents print $185,000; the statute ties the cap to the Social Security base ($184,500) and one slide says $184,000 | About $2 |
| Arizona standard deduction | $15,750 | 2025 figure; 2026 not published | About $9 if 2026 turns out to be $16,100 |
| California exemption credit phase-out | starts at $252,203 | 2025 threshold; 2026 not published | At most $158, only above about $252,000 of income |
| Maryland standard deduction | $3,400 | Withholding guide says $3,400; the estimated-tax worksheet says $3,350 | About $4 |
| Missouri deduction for federal tax | applied per statute | 2026 return form not published; the 2026 estimate worksheet omits it | Under $100 at typical incomes |
| Detroit, Denver, St. Louis, Pennsylvania | latest published rates | Pages or booklets not dated 2026; rates unchanged for years | None expected |
| No city income tax in Chicago, Atlanta, Phoenix, Boston, Charlotte, Raleigh, Minneapolis, Seattle, and the California, Texas and Florida cities | none modelled | No official page states the absence outright; state revenue pages list no such tax | None expected |
| BEA price levels | 2025 data | Newest published; the next release is due Dec 15, 2027 | Price levels move slowly, but 2026 offers are compared at 2025 price levels |

## Added on 2026-11-22 (second pass)

- **Portland, OR** (26th by population) and **Nashville, TN** (34th) were added as extra metros.
  Portland uses Oregon's own estimated 2026 figures because the final ones are not out.
- **Colorado** is now confirmed: the 2026 FAMLI premium of 0.88% is in the enacted bill (SB25-144),
  and the State Controller certified no TABOR refund for tax year 2026, so the 4.40% rate stands.
- **Minnesota** Paid Leave cap changed from $184,500 to $185,000 after an independent checker found
  the state's own figure.

## Left out on purpose

- **Suburbs in another state** (for example Northern Virginia for Washington, DC, or New Jersey
  for New York, or Vancouver, WA for Portland): the model assumes you live and work in the named
  city.

## Added on 2026-12-14: leaving early, rent and commute, market check

Each figure below was read on the page on 2026-12-14 (a research pass, then a second fetch that quoted the text).

- **Commuter benefit limit, $340 a month** for transit passes and, separately, for parking (`IRS_LIMITS_2027.commuterMonthly`):
  [IRS Publication 15-B (2026), What's New](https://www.irs.gov/publications/p15b). Official, dated 2026.
- **401(k) match vesting limits** (3-year cliff, or graded 20% after 2 years to 100% after 6; `MATCH_VESTING_LEGAL_MAX`):
  [U.S. Department of Labor, EBSA FAQs on retirement plans and ERISA](https://www.dol.gov/agencies/ebsa/about-ebsa/our-activities/resource-center/faqs/retirement-plans-and-erisa).
  Official, no year on the page (the rule has applied since 2007).
- **California sign-on repayment rules** (agreements made on or after January 1, 2027: prorated, no interest, retention
  period of at most two years, among other conditions). AB 1697, signed September 30, 2026, moved AB 692 back a year:
  [Morgan Lewis, Oct 1, 2026](https://www.morganlewis.com/pubs/2026/10/californias-stay-or-pay-law-effective-date-delayed-and-additional-important-changes)
  for the contract date, [Cooley, Oct 8, 2026](https://www.cooley.com/news/insight/2026/2026-10-08-california-amends-stay-or-pay-law-to-january-1-2027-and-expands-exceptions)
  for the conditions, and [Foley & Lardner, October 2026](https://www.foley.com/insights/publications/2026/10/a-reprieve-not-a-reversal-california-revises-its-stay-or-pay-law/)
  for when repayment is allowed at all. Read 2026-12-23. Not confirmed in the statute itself. Shown only as a note, never used in a calculation.
- **New York sign-on repayment** (in effect since December 19, 2026; no repayment when the employer ends the job for a
  reason other than misconduct): [DLA Piper, September 2026](https://www.dlapiper.com/en/insights/publications/2026/09/new-york-trapped-at-work-act).
  A law firm's summary, read 2026-12-23. Not confirmed in the statute itself. Shown only as a note.
- **New York pay ranges in job ads** (employers with 4 or more workers):
  [New York Department of Labor](https://dol.ny.gov/pay-transparency). Official, read 2026-12-23.
- **Relocation money is taxed like pay**, except for some military and intelligence moves:
  [IRS Publication 15-B (2026)](https://www.irs.gov/publications/p15b). Official, read 2026-12-23.
- **Health plan waiting period, at most 90 days**: [45 CFR 147.116](https://www.law.cornell.edu/cfr/text/45/147.116). Read 2026-12-23.
- **Incentive stock options, 3 months to exercise after leaving**: [26 U.S.C. 422](https://www.law.cornell.edu/uscode/text/26/422). Read 2026-12-23.
- **Rent under 30% of gross pay**: a rule of thumb. No official source was confirmed, and the app labels it as a rule of thumb.
- **48 working weeks a year** for commuting time: an estimate (52 weeks less about four of holidays and time off), labelled
  in the app.
- **Market salary figures**: none are built in. The person enters a figure and its source. The app names two public
  sources to look in: [BLS Occupational Employment and Wage Statistics](https://www.bls.gov/oes/) and the
  [Department of Labor's foreign labor certification data](https://www.dol.gov/agencies/eta/foreign-labor/performance).

## Added on 2026-12-15: pre-tax benefits and sign-on withholding

Read on December 15, 2026 by a research pass that opened each page; the quotes below are from the opened pages.

- **HSA limit, $4,400 for self-only coverage in 2026** (`IRS_LIMITS_2027.hsaSelfOnly`):
  [IRS Publication 969](https://www.irs.gov/publications/p969): "For 2026, if you have self-only HDHP coverage, you can contribute up to $4,400."
  The same page says contributions by your employer, including through a cafeteria plan, can be excluded from income.
  Employer HSA money is therefore counted as pay (like the 401(k) match) and never taxed here. Official, dated 2026.
- **Commuter benefit and payroll taxes:** [IRS Publication 15-B (2026)](https://www.irs.gov/publications/p15b), section 2:
  excluded fringe benefits "aren't subject to federal income tax withholding, social security tax, Medicare tax" in most cases.
  The app now lowers federal income tax, Social Security and Medicare by the pre-tax commuter amount (capped at $340 a month
  and at what you spend). Official, dated 2026.
- **Supplemental withholding, 22% (37% above $1 million)** (`IRS_LIMITS_2027.supplementalWithholding`):
  [IRS Publication 15 (2026)](https://www.irs.gov/publications/p15): "The withholding rate on supplemental wages remains 22%".
  Used only in a note under the sign-on bonus; the model still taxes bonuses at your real rates. Official, dated 2026.
- **Not modelled, on purpose:** how states and cities treat HSA money and commuter benefits. The California and New Jersey
  pages could not be opened (errors), so state and city tax count these amounts in full and the app says so. Unsure, not guessed.
