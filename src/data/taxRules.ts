/**
 * Tax figures for a single filer, taken from official government documents: federal rules for
 * tax year 2027, state and city rules for 2026.
 *
 * Every constant below names its source in SOURCES (same key). `status` says how
 * sure we are:
 *   - 'official-2027'   read in an official document that is dated or labelled 2027
 *   - 'official-2026'   read in an official document that is dated or labelled 2026
 *   - 'latest-official' the newest official figure found is for an earlier year or is
 *                       undated; the 2026 figure was not published when this was built
 *   - 'unverified'      the official page could not be opened; value comes from search
 *                       results quoting it. Treat with care.
 *
 * State and city gathered 2026-11-22, federal 2026-12-23. Full audit trail: docs/DATA-SOURCES.md.
 */

export interface Bracket {
  /** Lower bound of the band of taxable income. */
  over: number;
  /** Marginal rate as a decimal. */
  rate: number;
  /** Tax owed at the lower bound, as printed in the official schedule (if printed). */
  base?: number;
}

export type SourceStatus = 'official-2027' | 'official-2026' | 'latest-official' | 'unverified';

export interface Source {
  label: string;
  url: string;
  status: SourceStatus;
  note?: string;
}

/* ───────────────────────────── Federal ───────────────────────────── */

export const FEDERAL_2027 = {
  standardDeduction: 16_600,
  brackets: [
    { over: 0, rate: 0.1, base: 0 },
    { over: 12_800, rate: 0.12, base: 1_280 },
    { over: 52_025, rate: 0.22, base: 5_987 },
    { over: 109_125, rate: 0.24, base: 18_549 },
    { over: 208_325, rate: 0.32, base: 42_357 },
    { over: 264_550, rate: 0.35, base: 60_349 },
    { over: 661_375, rate: 0.37, base: 199_237.75 },
  ] satisfies Bracket[],
} as const;

export const FICA_2027 = {
  socialSecurityRate: 0.062,
  socialSecurityWageBase: 192_300,
  medicareRate: 0.0145,
  additionalMedicareRate: 0.009,
  additionalMedicareThreshold: 200_000,
} as const;

export const IRS_LIMITS_2027 = {
  /** 401(k) elective deferral limit, IRC 402(g)(1). */
  electiveDeferral: 25_500,
  /** Annual compensation limit for plan purposes, IRC 401(a)(17). */
  compensationLimit: 375_000,
  /** ESPP: stock purchasable per calendar year at grant-date value, IRC 423(b)(8). */
  esppStockLimit: 25_000,
  /** Qualified transportation fringe: monthly pre-tax limit for transit passes, and separately for parking, IRC 132(f). IRS Rev. Proc. 2026-35. */
  commuterMonthly: 350,
  /** HSA contribution limit, self-only coverage. IRS Rev. Proc. 2026-24. */
  hsaSelfOnly: 4_500,
  /** Flat federal withholding rate on supplemental wages such as bonuses (up to $1 million a year). IRS Publication 15. */
  supplementalWithholding: 0.22,
} as const;

/* ───────────────────────────── States ───────────────────────────── */

/**
 * State and city rules below are still 2026: most 2027 state figures were not confirmed when
 * the federal ones moved to 2027 on December 23, 2026. Where a state borrows a federal amount,
 * it keeps the 2026 one, so each state's rules stay on one year.
 */
export const FEDERAL_AMOUNTS_IN_STATE_RULES_2026 = {
  /** Colorado starts from federal taxable income. */
  standardDeduction: 16_100,
  /** Pay cap for state leave premiums in CO, MA, OR and WA. */
  socialSecurityWageBase: 184_500,
} as const;

export const NY_2026 = {
  standardDeduction: 8_000,
  brackets: [
    { over: 0, rate: 0.039, base: 0 },
    { over: 8_500, rate: 0.044, base: 332 },
    { over: 11_700, rate: 0.0515, base: 473 },
    { over: 13_900, rate: 0.054, base: 586 },
    { over: 80_650, rate: 0.059, base: 4_191 },
    { over: 215_400, rate: 0.0685, base: 12_141 },
    { over: 1_077_550, rate: 0.0965, base: 71_198 },
    { over: 5_000_000, rate: 0.103, base: 449_714 },
    { over: 25_000_000, rate: 0.109, base: 2_509_714 },
  ] satisfies Bracket[],
  /** Tax table benefit recapture, IT-2105-I (2026) worksheets 7, 8 and 9. */
  recapture: {
    startAgi: 107_650,
    phaseWidth: 50_000,
    flatRate: 0.059,
    midBracketStart: 215_400,
    midBase: 567,
    midIncrement: 2_047,
    highBracketStart: 1_077_550,
    highBase: 2_614,
    highIncrement: 30_172,
  },
  /** Disability insurance: 0.5% of wages, at most $0.60 a week. */
  sdiRate: 0.005,
  sdiMaxAnnual: 31.2,
  /** Paid Family Leave: 0.432% of wages, at most $411.91 a year. */
  pflRate: 0.00432,
  pflMaxAnnual: 411.91,
} as const;

export const NYC_2026 = {
  brackets: [
    { over: 0, rate: 0.03078, base: 0 },
    { over: 12_000, rate: 0.03762, base: 369 },
    { over: 25_000, rate: 0.03819, base: 858 },
    { over: 50_000, rate: 0.03876, base: 1_813 },
  ] satisfies Bracket[],
  /** School tax credit, fixed amount: $63 for a single filer with income of $250,000 or less. */
  schoolCreditFixed: 63,
  schoolCreditFixedIncomeLimit: 250_000,
  /** School tax credit, rate reduction amount (single): on city taxable income up to $500,000. */
  schoolCreditRateLow: 0.00171,
  schoolCreditBreak: 12_000,
  schoolCreditBaseAtBreak: 21,
  schoolCreditRateHigh: 0.00228,
  schoolCreditIncomeLimit: 500_000,
} as const;

export const CA_2026 = {
  standardDeduction: 5_900,
  brackets: [
    { over: 0, rate: 0.01, base: 0 },
    { over: 11_456, rate: 0.02, base: 114.56 },
    { over: 27_157, rate: 0.04, base: 428.58 },
    { over: 42_861, rate: 0.06, base: 1_056.74 },
    { over: 59_498, rate: 0.08, base: 2_054.96 },
    { over: 75_197, rate: 0.093, base: 3_310.88 },
    { over: 384_109, rate: 0.103, base: 32_039.7 },
    { over: 460_927, rate: 0.113, base: 39_951.95 },
    { over: 768_213, rate: 0.123, base: 74_675.27 },
  ] satisfies Bracket[],
  exemptionCredit: 158,
  /** Phase-out of the exemption credit: 2025 figures, 2026 not yet published. */
  exemptionPhaseoutAgi: 252_203,
  exemptionPhaseoutStep: 2_500,
  exemptionPhaseoutPerStep: 6,
  behavioralHealthThreshold: 1_000_000,
  behavioralHealthRate: 0.01,
  /** State Disability Insurance (includes Paid Family Leave), no wage cap. */
  sdiRate: 0.013,
} as const;

export const IL_2026 = { rate: 0.0495, exemption: 2_925, exemptionAgiLimit: 250_000 } as const;

export const MI_2026 = { rate: 0.0425, exemption: 5_900 } as const;

export const DETROIT = { rate: 0.024, exemption: 600 } as const;

export const PA_2026 = {
  rate: 0.0307,
  /** Employee unemployment compensation withholding, no wage cap. */
  ucRate: 0.0007,
} as const;

/** Philadelphia resident Wage Tax rate in effect from July 1, 2026. */
export const PHILADELPHIA = { rate: 0.03735 } as const;

export const GA_2026 = { rate: 0.0499, standardDeduction: 15_000 } as const;

/** Arizona: 2026 rate; the standard deduction is the 2025 figure (2026 not published). */
export const AZ_2026 = { rate: 0.025, standardDeduction: 15_750 } as const;

export const NC_2026 = { rate: 0.0399, standardDeduction: 12_750 } as const;

export const CO_2026 = {
  rate: 0.044,
  /** Above this federal AGI, the federal standard deduction over $1,000 is added back. */
  addBackAgi: 300_000,
  addBackFloor: 1_000,
  /** FAMLI employee premium, on wages up to the Social Security wage base. */
  famliRate: 0.0044,
} as const;

/** Denver Occupational Privilege Tax: $5.75 a month from the employee. */
export const DENVER = { occupationalPrivilegeMonthly: 5.75 } as const;

export const MA_2026 = {
  rate: 0.05,
  personalExemption: 4_400,
  /** Deduction for Social Security and Medicare tax paid, capped. */
  ficaDeductionCap: 2_000,
  surtaxThreshold: 1_107_750,
  surtaxRate: 0.04,
  /** PFML employee share: 0.18% family + 0.28% medical, up to the Social Security wage base. */
  pfmlRate: 0.0046,
} as const;

export const DC_2026 = {
  standardDeduction: 16_100,
  brackets: [
    { over: 0, rate: 0.04, base: 0 },
    { over: 10_000, rate: 0.06, base: 400 },
    { over: 40_000, rate: 0.065, base: 2_200 },
    { over: 60_000, rate: 0.085, base: 3_500 },
    { over: 250_000, rate: 0.0925, base: 19_650 },
    { over: 500_000, rate: 0.0975, base: 42_775 },
    { over: 1_000_000, rate: 0.1075, base: 91_525 },
  ] satisfies Bracket[],
} as const;

export const MD_2026 = {
  standardDeduction: 3_400,
  brackets: [
    { over: 0, rate: 0.02, base: 0 },
    { over: 1_000, rate: 0.03, base: 20 },
    { over: 2_000, rate: 0.04, base: 50 },
    { over: 3_000, rate: 0.0475, base: 90 },
    { over: 100_000, rate: 0.05, base: 4_697.5 },
    { over: 125_000, rate: 0.0525, base: 5_947.5 },
    { over: 150_000, rate: 0.055, base: 7_260 },
    { over: 250_000, rate: 0.0575, base: 12_760 },
    { over: 500_000, rate: 0.0625, base: 27_135 },
    { over: 1_000_000, rate: 0.065, base: 58_385 },
  ] satisfies Bracket[],
  /** Personal exemption by federal AGI (single): amount applies up to and including `upTo`. */
  exemptionSteps: [
    { upTo: 100_000, amount: 3_200 },
    { upTo: 125_000, amount: 1_600 },
    { upTo: 150_000, amount: 800 },
    { upTo: Number.POSITIVE_INFINITY, amount: 0 },
  ],
} as const;

export const BALTIMORE_CITY = { rate: 0.032 } as const;

export const MN_2026 = {
  standardDeduction: 15_300,
  brackets: [
    { over: 0, rate: 0.0535 },
    { over: 33_310, rate: 0.068 },
    { over: 109_430, rate: 0.0785 },
    { over: 203_150, rate: 0.0985 },
  ] satisfies Bracket[],
  /** Standard deduction limitation, Minn. Stat. 290.0123 subd. 5, 2026 thresholds. */
  limitStartAgi: 244_400,
  limitSecondAgi: 337_800,
  limitRateFirst: 0.03,
  limitRateSecond: 0.1,
  limitMaxShare: 0.8,
  /** Paid Leave: most an employer may collect from the employee. */
  paidLeaveRate: 0.0044,
  /** Minnesota's published 2026 Paid Leave wage cap (the state rounds the Social Security base). */
  paidLeaveWageCap: 185_000,
} as const;

export const MO_2026 = {
  standardDeduction: 16_100,
  brackets: [
    { over: 0, rate: 0, base: 0 },
    { over: 1_348, rate: 0.02, base: 0 },
    { over: 2_696, rate: 0.025, base: 27 },
    { over: 4_044, rate: 0.03, base: 61 },
    { over: 5_392, rate: 0.035, base: 101 },
    { over: 6_740, rate: 0.04, base: 148 },
    { over: 8_088, rate: 0.045, base: 202 },
    { over: 9_436, rate: 0.047, base: 263 },
  ] satisfies Bracket[],
  /** Deduction for federal income tax, RSMo 143.171: share allowed by Missouri AGI, capped. */
  federalTaxDeductionSteps: [
    { upTo: 25_000, share: 0.35 },
    { upTo: 50_000, share: 0.25 },
    { upTo: 100_000, share: 0.15 },
    { upTo: 125_000, share: 0.05 },
    { upTo: Number.POSITIVE_INFINITY, share: 0 },
  ],
  federalTaxDeductionCap: 5_000,
} as const;

export const ST_LOUIS = { rate: 0.01 } as const;

/**
 * Oregon 2026. Oregon had not published its final 2026 return instructions when this
 * was built, so these are the Department of Revenue's own "estimated indexed figures
 * for tax year 2026" (Publication OR-ESTIMATE) plus the 2026 withholding formulas for
 * the federal tax subtraction steps.
 */
export const OR_2026 = {
  standardDeduction: 2_900,
  brackets: [
    { over: 0, rate: 0.0475, base: 0 },
    { over: 4_550, rate: 0.0675, base: 216 },
    { over: 11_400, rate: 0.0875, base: 678 },
    { over: 125_000, rate: 0.099, base: 10_618 },
  ] satisfies Bracket[],
  /** Personal exemption credit, allowed only up to this much income. */
  exemptionCredit: 260,
  exemptionCreditAgiLimit: 100_000,
  /**
   * Federal tax subtraction: the most federal income tax you may subtract, by income. Oregon's tables
   * read "at least 125,000 but less than 130,000", so exactly $125,000 is already in the lower step.
   */
  federalTaxSubtractionSteps: [
    { below: 125_000, max: 8_750 },
    { below: 130_000, max: 7_000 },
    { below: 135_000, max: 5_250 },
    { below: 140_000, max: 3_500 },
    { below: 145_000, max: 1_750 },
    { below: Number.POSITIVE_INFINITY, max: 0 },
  ],
  /** Statewide transit tax on wages, no cap. */
  transitRate: 0.001,
  /** Paid Leave Oregon: employee pays 60% of the 1% contribution, up to the Social Security wage base. */
  paidLeaveRate: 0.006,
  /** Workers' Benefit Fund: employee half of 1.8 cents per hour worked. */
  workersBenefitPerHour: 0.009,
  assumedHoursPerYear: 2_080,
} as const;

/** City of Portland resident: Metro, Multnomah County and city personal taxes for 2026. */
export const PORTLAND_2026 = {
  /** Metro Supportive Housing Services tax on Oregon taxable income above the threshold. */
  metroRate: 0.01,
  metroThreshold: 128_000,
  /** Multnomah County Preschool for All tax. */
  preschoolRate: 0.015,
  preschoolThreshold: 125_000,
  preschoolExtraRate: 0.015,
  preschoolExtraThreshold: 250_000,
  /** Portland Arts Tax: a flat amount once income passes the threshold. */
  artsTax: 50,
  artsTaxIncomeThreshold: 20_000,
} as const;

export const WA_2026 = {
  /** Paid Family and Medical Leave: 1.13% total, employee pays up to 71.43% of it. */
  pfmlTotalRate: 0.0113,
  pfmlEmployeeShare: 0.7143,
  /** WA Cares long-term care premium, no wage cap. */
  waCaresRate: 0.0058,
} as const;

/* ───────────────────────────── Sources ───────────────────────────── */

/** The day the state and city figures were read from the documents listed below. */
export const TAX_SOURCES_READ = 'November 22, 2026';
/** The day the federal figures were read. */
export const FEDERAL_SOURCES_READ = 'December 23, 2026';

export const SOURCES: Record<string, Source[]> = {
  federal: [
    {
      label: 'IRS news release IR-2026-133: tax year 2027 brackets and $16,600 standard deduction (Rev. Proc. 2026-35)',
      url: 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts',
      status: 'official-2027',
    },
  ],
  fica: [
    {
      label: 'SSA Contribution and Benefit Base (2027: $192,300; 6.2% and 1.45% rates)',
      url: 'https://www.ssa.gov/oact/cola/cbb.html',
      status: 'official-2027',
    },
    {
      label: 'IRS Topic 560, Additional Medicare Tax (0.9% over $200,000 for single filers)',
      url: 'https://www.irs.gov/taxtopics/tc560',
      status: 'latest-official',
    },
  ],
  limits: [
    {
      label: 'IRS Notice 2026-66, 2027 retirement plan limits ($25,500 of your own 401(k) money; $375,000 of pay counted)',
      url: 'https://www.irs.gov/pub/irs-drop/n-26-66.pdf',
      status: 'official-2027',
    },
    {
      label: 'IRS Rev. Proc. 2026-24: 2027 HSA limit of $4,500 for self-only coverage',
      url: 'https://www.irs.gov/pub/irs-drop/rp-26-24.pdf',
      status: 'official-2027',
      note: 'State treatment of HSA money is not modelled.',
    },
    {
      label: 'IRS news release IR-2026-133: $350 a month in 2027 for transit passes and, separately, for parking',
      url: 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts',
      status: 'official-2027',
      note: 'Excluded from income tax, Social Security and Medicare (IRS Publication 15-B). State and city tax on these benefits is not modelled.',
    },
    {
      label: 'IRS Publication 15 (2026): supplemental wages such as bonuses are withheld at 22% (37% above $1 million)',
      url: 'https://www.irs.gov/publications/p15',
      status: 'official-2026',
      note: 'Read December 15, 2026. Withholding only; the tax itself is settled when you file.',
    },
  ],
  ny: [
    {
      label: 'NY Form IT-2105 instructions (2026): rate schedule, standard deduction, recapture worksheets 7 to 9',
      url: 'https://www.tax.ny.gov/pdf/current_forms/it/it2105i.pdf',
      status: 'official-2026',
    },
    {
      label: 'NYS-50-T-NYS (1/26) withholding tables (cross-check of thresholds)',
      url: 'https://www.tax.ny.gov/pdf/publications/withholding/nys50_t_nys.pdf',
      status: 'official-2026',
    },
    {
      label: 'NY Paid Family Leave updates for 2026 (0.432%, $411.91 maximum)',
      url: 'https://paidfamilyleave.ny.gov/2026',
      status: 'official-2026',
    },
    {
      label: 'NY Workers Compensation Board, disability benefits employee contribution (0.5%, 60 cents a week)',
      url: 'https://www.wcb.ny.gov/content/main/DisabilityBenefits/employee-disability-benefits.jsp',
      status: 'latest-official',
      note: 'Undated page describing current law.',
    },
  ],
  nyc: [
    {
      label: 'NY Form IT-2105 instructions (2026): New York City rates and school tax credit',
      url: 'https://www.tax.ny.gov/pdf/current_forms/it/it2105i.pdf',
      status: 'official-2026',
    },
  ],
  ca: [
    {
      label: 'California FTB Tax News, October 2026: 2026 rate schedules, standard deduction, exemption credit',
      url: 'https://www.ftb.ca.gov/about-ftb/newsroom/tax-news/2026/10.html',
      status: 'official-2026',
    },
    {
      label: 'California 2025 Form 540 booklet: exemption credit phase-out and Behavioral Health Services Tax',
      url: 'https://www.ftb.ca.gov/forms/2025/2025-540-booklet.pdf',
      status: 'latest-official',
      note: 'The 2026 phase-out threshold was not published yet; the 2025 threshold ($252,203) is used.',
    },
    {
      label: 'California EDD: 2026 SDI rate 1.3%, no wage limit',
      url: 'https://edd.ca.gov/en/payroll_taxes/rates_and_withholding',
      status: 'official-2026',
    },
  ],
  il: [
    {
      label: 'Illinois Booklet IL-700-T (2026): 4.95% rate, $2,925 exemption',
      url: 'https://tax.illinois.gov/content/dam/soi/en/web/tax/forms/withholding/documents/currentyear/il-700-t.pdf',
      status: 'official-2026',
    },
    {
      label: 'Illinois DOR: exemption allowance and $250,000 income limit',
      url: 'https://tax.illinois.gov/questionsandanswers/answer.851.html',
      status: 'official-2026',
    },
  ],
  mi: [
    {
      label: 'Michigan Treasury: 2026 rate 4.25%, personal exemption $5,900',
      url: 'https://www.michigan.gov/taxes/business-taxes/withholding/calendar-year-tax-information',
      status: 'official-2026',
    },
  ],
  detroit: [
    {
      label: 'City income tax booklet 5313 (tax year 2025): Detroit resident rate 2.4%, $600 exemption',
      url: 'https://www.michigan.gov/taxes/-/media/Project/Websites/taxes/Forms/City-IIT/TY2025/5313_City-Book.pdf',
      status: 'latest-official',
      note: 'The 2026 booklet was not published yet.',
    },
  ],
  pa: [
    {
      label: 'Pennsylvania Department of Revenue: personal income tax 3.07%, no standard deduction',
      url: 'https://www.pa.gov/agencies/revenue/resources/tax-types-and-information/personal-income-tax',
      status: 'latest-official',
      note: 'Current page, not labelled with a year.',
    },
    {
      label: 'Pennsylvania DLI: 2026 employee unemployment compensation withholding 0.07%',
      url: 'https://www.pa.gov/agencies/dli/resources/for-employers-and-educators/how-to-file/uc-tax/yearly-tax-highlights',
      status: 'official-2026',
    },
  ],
  philadelphia: [
    {
      label: 'City of Philadelphia Wage Tax: resident rate 3.735% from July 1, 2026',
      url: 'https://www.phila.gov/services/payments-assistance-taxes/business-taxes/wage-tax-employers/',
      status: 'official-2026',
    },
  ],
  ga: [
    {
      label: "Georgia DOR 2026 Employer's Withholding Tax Guide: 4.99% rate, $15,000 standard deduction",
      url: 'https://dor.georgia.gov/document/document/2026-employers-tax-guide-updated-june-2026/download',
      status: 'official-2026',
    },
  ],
  az: [
    {
      label: 'Arizona Form 140ES (2026): 2.5% rate',
      url: 'https://azdor.gov/sites/default/files/document/FORMS_INDIVIDUAL_2026_140ESBooklet.pdf',
      status: 'official-2026',
    },
    {
      label: 'Arizona DOR highlights: standard deduction $15,750 (tax year 2025)',
      url: 'https://azdor.gov/forms/individual-income-tax-highlights',
      status: 'latest-official',
      note: 'The 2026 standard deduction was not published yet.',
    },
  ],
  nc: [
    {
      label: 'North Carolina NC-30 (2026): 3.99% rate, $12,750 standard deduction',
      url: 'https://www.ncdor.gov/income-tax-withholding-tables-and-instructions-employers/open',
      status: 'official-2026',
    },
  ],
  co: [
    {
      label: 'Colorado Individual Income Tax Guide: starts from federal taxable income; high-income add-back',
      url: 'https://tax.colorado.gov/individual-income-tax-guide',
      status: 'official-2026',
    },
    {
      label: 'Colorado DR 1098 (2026) withholding worksheet: 4.40%',
      url: 'https://tax.colorado.gov/sites/default/files/documents/DR_1098_Colorado_Withholding_Worksheet_for_Employees.pdf',
      status: 'official-2026',
    },
    {
      label: 'Colorado Legislative Council forecast, September 2026: no TABOR refund for tax year 2026, so no rate cut',
      url: 'https://content.leg.colorado.gov/sites/default/files/2026-09/sept2026-forecast-with-cover-for-remediation-and-posting-accessible.pdf',
      status: 'official-2026',
      note: 'The Department of Revenue guide itself does not yet list a 2026 rate.',
    },
    {
      label: 'Colorado SB25-144 (enrolled): the 2026 FAMLI premium is 0.88% of wages',
      url: 'https://content.leg.colorado.gov/sites/default/files/documents/2025A/bills/2025a_144_enr.pdf',
      status: 'official-2026',
    },
    {
      label: 'Colorado FAMLI rule 7 CCR 1107-1: employer share is 50% of the premium; no premium above the Social Security wage base',
      url: 'https://www.sos.state.co.us/CCR/GenerateRulePdf.do?ruleVersionId=9914&fileName=7+CCR+1107-1',
      status: 'latest-official',
      note: 'So the employee pays at most 0.44%. The rule version opened may not be the newest.',
    },
  ],
  denver: [
    {
      label: 'Denver Business Tax FAQ: Occupational Privilege Tax, $5.75 a month from the employee',
      url: 'https://denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Department-of-Finance/Our-Divisions/Treasury/Business-Tax-Information/Business-Tax-FAQ',
      status: 'latest-official',
      note: 'Current page, not labelled with a year.',
    },
  ],
  ma: [
    {
      label: 'Massachusetts DOR Tax Rates: 5.00% on wages; 2026 surtax of 4% over $1,107,750',
      url: 'https://www.mass.gov/info-details/massachusetts-tax-rates',
      status: 'official-2026',
    },
    {
      label: 'Massachusetts DOR: personal exemption $4,400 (single)',
      url: 'https://www.mass.gov/info-details/massachusetts-personal-income-tax-exemptions',
      status: 'official-2026',
    },
    {
      label: 'M.G.L. c.62 s.3: deduction for Social Security and Medicare tax paid, up to $2,000',
      url: 'https://malegislature.gov/Laws/GeneralLaws/PartI/TitleIX/Chapter62/Section3',
      status: 'official-2026',
    },
    {
      label: 'Massachusetts DFML: 2026 PFML employee share 0.18% + 0.28%, capped at the Social Security maximum',
      url: 'https://www.mass.gov/info-details/paid-family-and-medical-leave-employer-contribution-rates-and-calculator',
      status: 'official-2026',
    },
  ],
  dc: [
    {
      label: 'DC 2026 D-40ES: rate table and $16,100 standard deduction',
      url: 'https://otr.cfo.dc.gov/sites/default/files/dc/sites/otr/publication/attachments/2026_D40ES_Book_wLinks04012026.pdf',
      status: 'official-2026',
    },
    {
      label: 'DC Office of Tax and Revenue: individual income tax rates',
      url: 'https://otr.cfo.dc.gov/page/dc-individual-and-fiduciary-income-tax-rates',
      status: 'official-2026',
    },
  ],
  md: [
    {
      label: 'Maryland Withholding Tax Facts 2026: state rate schedule and county rates',
      url: 'https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/legal-publications/facts/withholding-tax-facts-2026.pdf',
      status: 'official-2026',
    },
    {
      label: 'Maryland 2026 Withholding Guide: standard deduction $3,400',
      url: 'https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/instructions/withholding/2026/withholding-guide.pdf',
      status: 'official-2026',
      note: "The 2026 estimated-tax worksheet still prints $3,350. The difference is about $4 of tax.",
    },
    {
      label: 'Maryland payroll memo (Jan 1, 2026): personal exemption and its phase-out',
      url: 'https://www.marylandcomptroller.gov/content/dam/mdcomp/md/state-payroll/memos/2026/payroll-changes-effective-january-1-2026.pdf',
      status: 'official-2026',
    },
  ],
  baltimore: [
    {
      label: 'Maryland Withholding Tax Facts 2026: Baltimore City local rate 3.20%',
      url: 'https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/legal-publications/facts/withholding-tax-facts-2026.pdf',
      status: 'official-2026',
    },
  ],
  mn: [
    {
      label: 'Minnesota DOR: 2026 brackets and $15,300 standard deduction',
      url: 'https://www.revenue.state.mn.us/press-release/2025-12-16/minnesota-income-tax-brackets-standard-deduction-and-dependent-exemption',
      status: 'official-2026',
    },
    {
      label: 'Minnesota DOR: tax year 2026 inflation-adjusted amounts (standard deduction limitation thresholds)',
      url: 'https://www.revenue.state.mn.us/sites/default/files/2025-12/inflation-adjusted-amounts-2026.pdf',
      status: 'official-2026',
    },
    {
      label: 'Minn. Stat. 290.0123 subd. 5 (standard deduction limitation formula)',
      url: 'https://www.revisor.mn.gov/statutes/cite/290.0123',
      status: 'official-2026',
    },
    {
      label: 'Minnesota DEED: Paid Leave premium 0.88%, employees pay up to 0.44%',
      url: 'https://content.govdelivery.com/accounts/MNDEED/bulletins/422fdf7',
      status: 'official-2026',
      note: 'Wage cap: Minnesota documents print $185,000 for 2026 (the statute ties it to the Social Security base, $184,500). The app uses $185,000.',
    },
    {
      label: 'Minnesota DLI Paid Leave webinar (June 2026): 0.88% premium on wages up to $185,000; up to 0.44% from employees',
      url: 'https://dli.mn.gov/sites/default/files/pdf/June_2026_LS_Paid_Leave)Webinar.pdf',
      status: 'official-2026',
    },
  ],
  mo: [
    {
      label: 'Missouri MO-1040ES (2026): tax rate chart, $16,100 standard deduction, worked examples',
      url: 'https://dor.mo.gov/forms/MO-1040ES_2026.pdf',
      status: 'official-2026',
    },
    {
      label: 'RSMo 143.171: deduction for federal income tax',
      url: 'https://revisor.mo.gov/main/OneSection.aspx?section=143.171',
      status: 'latest-official',
      note: 'Statute in force; the 2026 return instructions were not published yet.',
    },
  ],
  stlouis: [
    {
      label: 'City of St. Louis Collector of Revenue: 1% earnings tax',
      url: 'https://www.stlouis-mo.gov/government/departments/collector/earnings-tax/index.cfm',
      status: 'latest-official',
      note: 'Current page, not labelled with a year.',
    },
  ],
  tx: [
    {
      label: 'Texas.gov: Texas does not have a state personal income tax',
      url: 'https://www.texas.gov/business-taxes/taxes',
      status: 'latest-official',
    },
  ],
  fl: [
    {
      label: 'Florida Department of Revenue: Florida does not impose a personal income tax',
      url: 'https://floridarevenue.com/faq/Pages/FAQDetails.aspx?FAQID=1466',
      status: 'latest-official',
    },
  ],
  or: [
    {
      label: 'Oregon Publication OR-ESTIMATE (2026): estimated 2026 rate chart, $2,900 standard deduction, $260 exemption credit, $8,750 federal tax subtraction',
      url: 'https://www.oregon.gov/dor/forms/FormsPubs/publication-or-estimate_101-026_2026.pdf',
      status: 'official-2026',
      note: 'Oregon calls these estimated figures. The final 2026 return instructions were not published. The 2026 withholding formulas use $2,910 and $263 instead.',
    },
    {
      label: 'Oregon 2026 withholding tax formulas: federal tax subtraction steps between $125,000 and $145,000',
      url: 'https://www.oregon.gov/dor/forms/FormsPubs/withholding-tax-formulas_206-436_2026.pdf',
      status: 'official-2026',
      note: 'A withholding table, used because the 2026 return table is not out. The 2025 return table has the same shape.',
    },
    {
      label: 'Oregon 2026 Combined Payroll Tax Report instructions: transit tax 0.1%, Paid Leave 1% (employee 60%) to $184,500, Workers\' Benefit Fund 1.8 cents an hour (half from the worker)',
      url: 'https://www.oregon.gov/dor/forms/FormsPubs/combined-payroll_211-155-2_2026.pdf',
      status: 'official-2026',
    },
  ],
  portland: [
    {
      label: 'City of Portland Revenue Division: Metro tax 1% above $128,000 (2026); Preschool for All 1.5% above $125,000 plus 1.5% above $250,000',
      url: 'https://www.portland.gov/revenue/personal-tax',
      status: 'official-2026',
    },
    {
      label: '2026 Metro Supportive Housing Services tax tables',
      url: 'https://multco.us/file/metro_%26_multnomah_county_opt_form_2026_-_english-2/download',
      status: 'official-2026',
    },
    {
      label: '2026 Multnomah County Preschool for All tax tables',
      url: 'https://multco.us/file/2026_multnomah_count_preschool_for_all_personal_income_tax_tables/download',
      status: 'official-2026',
    },
    {
      label: 'Portland Arts Tax, tax year 2026: $50, for income above $20,000',
      url: 'https://www.portland.gov/revenue/arts-tax',
      status: 'official-2026',
      note: 'Read through a summarising tool, so the exact income test wording is not confirmed.',
    },
  ],
  tn: [
    {
      label: 'Tennessee Department of Revenue, Hall Income Tax Manual: the tax never applied to wages and was repealed from 2021',
      url: 'https://www.tn.gov/content/dam/tn/revenue/documents/tax_manuals/august-2022/Hall-Income-Tax.pdf',
      status: 'latest-official',
    },
    {
      label: 'Tennessee General Assembly, HJR 17: the 2014 amendment bars any state or local tax on payroll or earned income',
      url: 'https://www.capitol.tn.gov/Bills/114/Bill/HJR0017.pdf',
      status: 'latest-official',
      note: 'This is why Nashville has no city wage tax. No Metro Nashville page was opened.',
    },
  ],
  wa: [
    {
      label: 'Washington DOR: no individual income tax',
      url: 'https://dor.wa.gov/taxes-rates/income-tax',
      status: 'official-2026',
    },
    {
      label: 'Washington Paid Leave: 2026 premium 1.13% up to $184,500, employee share up to 71.43%; WA Cares 0.58%',
      url: 'https://paidleave.wa.gov/employer-roles-responsibilities/',
      status: 'official-2026',
    },
  ],
  rpp: [
    {
      label: 'BEA Regional Price Parities by metropolitan area, 2025 (MARPP table, released Dec 10, 2026)',
      url: 'https://apps.bea.gov/regional/zip/MARPP.zip',
      status: 'latest-official',
      note: '2025 is the newest year published. The next release is scheduled for Dec 15, 2027.',
    },
    {
      label: 'BEA news release BEA 26-54 (Dec 10, 2026)',
      url: 'https://www.bea.gov/news/2026/real-personal-consumption-expenditures-state-and-real-personal-income-state-2025',
      status: 'latest-official',
    },
  ],
  metros: [
    {
      label: 'US Census Bureau, Vintage 2025 metropolitan area population estimates (July 1, 2025)',
      url: 'https://www2.census.gov/programs-surveys/popest/datasets/2020-2025/metro/totals/cbsa-est2025-alldata.csv',
      status: 'official-2026',
    },
  ],
};
