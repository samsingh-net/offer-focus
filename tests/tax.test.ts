import { describe, expect, it } from 'vitest';
import { METROS } from '../src/data/metros';
import {
  CA_2026,
  DC_2026,
  FEDERAL_2027,
  GA_2026,
  MD_2026,
  MN_2026,
  MO_2026,
  NYC_2026,
  NY_2026,
  OR_2026,
  PORTLAND_2026,
} from '../src/data/taxRules';
import type { Bracket } from '../src/data/taxRules';
import {
  bracketTax,
  californiaTax,
  computeTax,
  cumulativeBase,
  federalIncomeTax,
  ficaTax,
  marylandTaxable,
  minnesotaStandardDeduction,
  missouriFederalTaxDeduction,
  newYorkCityTax,
  newYorkStateTax,
  oregonTax,
} from '../src/engine/tax';

/**
 * Tax tests.
 *
 * "OFFICIAL" cases use a number printed in a government document (a rate
 * schedule's tax-at-threshold amount or a worked example in the instructions).
 * "DERIVED" cases apply the official formula by hand; the arithmetic is shown.
 * Sources are listed in docs/DATA-SOURCES.md.
 */

const tax = (metroId: string, wages: number) => computeTax({ incomeWages: wages, ficaWages: wages, metroId });
const line = (metroId: string, wages: number, id: string) =>
  tax(metroId, wages).lines.find((l) => l.id === id)?.amount ?? Number.NaN;

describe('federal income tax, 2027, single (IRS IR-2026-133, Rev. Proc. 2026-35)', () => {
  it('DERIVED: tax at each official bracket threshold', () => {
    // 10% x 12,800; + 12% x 39,225; + 22% x 57,100; + 24% x 99,200; + 32% x 56,225; + 35% x 396,825
    const printed: [number, number][] = [
      [12_800, 1_280],
      [52_025, 5_987],
      [109_125, 18_549],
      [208_325, 42_357],
      [264_550, 60_349],
      [661_375, 199_237.75],
    ];
    for (const [taxable, expected] of printed) {
      expect(bracketTax(FEDERAL_2027.brackets, taxable)).toBeCloseTo(expected, 2);
    }
  });

  it('the printed threshold amounts agree with adding up the brackets below them', () => {
    FEDERAL_2027.brackets.forEach((b, i) => {
      expect(cumulativeBase(FEDERAL_2027.brackets, i)).toBeCloseTo(b.base, 2);
    });
  });

  it('OFFICIAL: standard deduction is $16,600', () => {
    expect(federalIncomeTax(16_600)).toEqual({ tax: 0, taxable: 0 });
    expect(federalIncomeTax(10_000).tax).toBe(0);
  });

  it('DERIVED: $96,100 of wages -> $79,500 taxable -> 5,987 + 22% x 27,475 = $12,031.50', () => {
    const result = federalIncomeTax(96_100);
    expect(result.taxable).toBe(79_500);
    expect(result.tax).toBeCloseTo(12_031.5, 2);
  });

  it('DERIVED: $300,000 of wages -> $283,400 taxable -> 60,349 + 35% x 18,850 = $66,946.50', () => {
    expect(federalIncomeTax(300_000).tax).toBeCloseTo(66_946.5, 2);
  });
});

describe('Social Security and Medicare, 2027 (SSA contribution and benefit base; IRS Topic 560)', () => {
  it('OFFICIAL: 6.2% up to the $192,300 wage base, so the most anyone pays is $11,922.60', () => {
    expect(ficaTax(192_300).socialSecurity).toBeCloseTo(11_922.6, 2);
    expect(ficaTax(400_000).socialSecurity).toBeCloseTo(11_922.6, 2);
    expect(ficaTax(100_000).socialSecurity).toBeCloseTo(6_200, 2);
  });

  it('OFFICIAL rates: Medicare 1.45% with no cap, plus 0.9% above $200,000', () => {
    expect(ficaTax(100_000).medicare).toBeCloseTo(1_450, 2);
    // 250,000 x 1.45% = 3,625, plus 50,000 x 0.9% = 450.
    expect(ficaTax(250_000).medicare).toBeCloseTo(4_075, 2);
  });
});

describe('New York State (Form IT-2105 instructions, 2026)', () => {
  it('OFFICIAL: printed tax at each bracket threshold', () => {
    const printed: [number, number][] = [
      [8_500, 332],
      [11_700, 473],
      [13_900, 586],
      [80_650, 4_191],
      [215_400, 12_141],
      [1_077_550, 71_198],
    ];
    for (const [taxable, expected] of printed) {
      // New York prints these amounts rounded to whole dollars, so allow $1.
      // Reaching the threshold from the band below, and one dollar into the band above:
      expect(Math.abs(bracketTax(NY_2026.brackets, taxable) - expected)).toBeLessThanOrEqual(1);
      const rate = NY_2026.brackets.find((b) => b.over === taxable)?.rate ?? 0;
      expect(bracketTax(NY_2026.brackets, taxable + 1)).toBeCloseTo(expected + rate, 6);
    }
  });

  it('OFFICIAL: no recapture at or below $107,650 of income: $88,650 wages -> $80,650 taxable -> $4,191', () => {
    const result = newYorkStateTax(88_650);
    expect(result.taxable).toBe(80_650);
    // 586 + 5.4% x 66,750 = 4,190.50, which New York prints as $4,191.
    expect(result.tax).toBeCloseTo(4_190.5, 2);
    expect(Math.round(result.tax + 0.001)).toBe(4_191);
    expect(result.recaptured).toBe(false);
  });

  it('DERIVED worksheet 7: income of $157,650 or more with taxable <= $215,400 pays a flat 5.9%', () => {
    // 0.059 x 149,650 = 8,829.35
    expect(newYorkStateTax(157_650).tax).toBeCloseTo(8_829.35, 2);
  });

  it('DERIVED worksheet 7 halfway through the phase-in', () => {
    // Income 132,650, taxable 124,650. Schedule: 4,191 + 5.9% x 44,000 = 6,787.
    // Flat: 5.9% x 124,650 = 7,354.35. Fraction (132,650 - 107,650) / 50,000 = 0.5.
    // Tax = 6,787 + 0.5 x 567.35 = 7,070.675
    expect(newYorkStateTax(132_650).tax).toBeCloseTo(7_070.675, 3);
  });

  it('DERIVED worksheet 8: schedule + 567 + 2,047 once income is $50,000 past $215,400', () => {
    // Income 315,400, taxable 307,400. Schedule: 12,141 + 6.85% x 92,000 = 18,443.
    // Tax = 18,443 + 567 + 2,047 = 21,057
    expect(newYorkStateTax(315_400).tax).toBeCloseTo(21_057, 2);
  });

  it('OFFICIAL constants: worksheet 9 base equals worksheet 8 base plus its increment (567 + 2,047 = 2,614)', () => {
    const r = NY_2026.recapture;
    expect([r.midBase, r.midIncrement, r.highBase, r.highIncrement]).toEqual([567, 2_047, 2_614, 30_172]);
    expect(r.midBase + r.midIncrement).toBe(r.highBase);
  });

  it('payroll: Paid Family Leave is capped at $411.91 and disability insurance at $31.20 a year', () => {
    expect(line('new-york', 120_000, 'ny-pfl')).toBeCloseTo(411.91, 2);
    expect(line('new-york', 60_000, 'ny-pfl')).toBeCloseTo(259.2, 2);
    expect(line('new-york', 60_000, 'ny-sdi')).toBeCloseTo(31.2, 2);
  });
});

describe('New York City resident tax (Form IT-2105 instructions, 2026)', () => {
  it('OFFICIAL: printed tax at each bracket threshold (printed in whole dollars)', () => {
    // 3.078% x 12,000 = 369.36 -> printed $369; + 3.762% x 13,000 = 858.42 -> $858;
    // + 3.819% x 25,000 = 1,813.17 -> $1,813.
    expect(Math.abs(bracketTax(NYC_2026.brackets, 12_000) - 369)).toBeLessThanOrEqual(1);
    expect(Math.abs(bracketTax(NYC_2026.brackets, 25_000) - 858)).toBeLessThanOrEqual(1);
    expect(Math.abs(bracketTax(NYC_2026.brackets, 50_000) - 1_813)).toBeLessThanOrEqual(1);
    expect(bracketTax(NYC_2026.brackets, 50_001)).toBeCloseTo(1_813.03876, 5);
  });

  it('DERIVED: $100,000 taxable, $108,000 income', () => {
    // Schedule: 1,813 + 3.876% x 50,000 = 3,751.
    // School tax credit: 63 fixed + (21 + 0.228% x 88,000 = 221.64) = 284.64.
    // Tax = 3,751 - 284.64 = 3,466.36
    expect(newYorkCityTax(100_000, 108_000)).toBeCloseTo(3_466.36, 2);
  });

  it('the $63 fixed credit stops above $250,000 of income and the rate credit above $500,000 taxable', () => {
    const below = newYorkCityTax(240_000, 250_000);
    const above = newYorkCityTax(240_000, 250_001);
    expect(above - below).toBeCloseTo(63, 2);
    expect(newYorkCityTax(600_000, 608_000)).toBeCloseTo(bracketTax(NYC_2026.brackets, 600_000), 2);
  });
});

describe('California (FTB Tax News October 2026: 2026 Schedule X)', () => {
  it('OFFICIAL: printed tax at bracket thresholds', () => {
    expect(bracketTax(CA_2026.brackets, 11_456)).toBeCloseTo(114.56, 2);
    expect(bracketTax(CA_2026.brackets, 27_157)).toBeCloseTo(428.58, 2);
    expect(bracketTax(CA_2026.brackets, 75_197)).toBeCloseTo(3_310.88, 2);
    expect(bracketTax(CA_2026.brackets, 768_213)).toBeCloseTo(74_675.27, 2);
  });

  it('the printed threshold amounts agree with adding up the brackets below them', () => {
    CA_2026.brackets.forEach((b, i) => {
      expect(cumulativeBase(CA_2026.brackets, i)).toBeCloseTo(b.base, 1);
    });
  });

  it('DERIVED: $105,900 wages -> $100,000 taxable -> 3,310.88 + 9.3% x 24,803 = 5,617.559, less the $158 credit', () => {
    const result = californiaTax(105_900);
    expect(result.taxable).toBe(100_000);
    // 9.3% x 24,803 = 2,306.679
    expect(result.tax).toBeCloseTo(5_617.559 - 158, 3);
  });

  it('DERIVED: the exemption credit shrinks by $6 per $2,500 of income above the threshold', () => {
    // 10,000 over the threshold = 4 steps = $24 less credit.
    const at = californiaTax(CA_2026.exemptionPhaseoutAgi);
    const over = californiaTax(CA_2026.exemptionPhaseoutAgi + 10_000);
    const scheduleDiff =
      bracketTax(CA_2026.brackets, over.taxable) - bracketTax(CA_2026.brackets, at.taxable);
    expect(over.tax - at.tax - scheduleDiff).toBeCloseTo(24, 2);
  });

  it('OFFICIAL rate: SDI is 1.3% of all pay with no cap', () => {
    expect(line('los-angeles', 100_000, 'ca-sdi')).toBeCloseTo(1_300, 2);
    expect(line('san-francisco', 500_000, 'ca-sdi')).toBeCloseTo(6_500, 2);
  });
});

describe('flat-rate states (official 2026 rate and deduction; arithmetic derived)', () => {
  it('Illinois: 4.95% x (100,000 - 2,925) = 4,805.21; exemption lost above $250,000', () => {
    expect(line('chicago', 100_000, 'state')).toBeCloseTo(4_805.2125, 3);
    expect(line('chicago', 300_000, 'state')).toBeCloseTo(14_850, 2);
  });

  it('Michigan: 4.25% x (100,000 - 5,900) = 3,999.25; Detroit: 2.4% x (100,000 - 600) = 2,385.60', () => {
    expect(line('detroit', 100_000, 'state')).toBeCloseTo(3_999.25, 2);
    expect(line('detroit', 100_000, 'local')).toBeCloseTo(2_385.6, 2);
  });

  it('Pennsylvania: 3.07% of pay = 3,070; Philadelphia Wage Tax 3.735% = 3,735; PA UC 0.07% = 70', () => {
    expect(line('philadelphia', 100_000, 'state')).toBeCloseTo(3_070, 2);
    expect(line('philadelphia', 100_000, 'local')).toBeCloseTo(3_735, 2);
    expect(line('philadelphia', 100_000, 'pa-uc')).toBeCloseTo(70, 2);
  });

  it('Georgia: 4.99% x (100,000 - 15,000) = 4,241.50', () => {
    expect(line('atlanta', 100_000, 'state')).toBeCloseTo(4_241.5, 2);
  });

  it('OFFICIAL Georgia guide example: $541.67 subject to withholding x 4.99% = $27.03', () => {
    expect(Math.round(541.67 * GA_2026.rate * 100) / 100).toBe(27.03);
  });

  it('Arizona: 2.5% x (100,000 - 15,750) = 2,106.25', () => {
    expect(line('phoenix', 100_000, 'state')).toBeCloseTo(2_106.25, 2);
  });

  it('North Carolina: 3.99% x (100,000 - 12,750) = 3,481.275', () => {
    expect(line('charlotte', 100_000, 'state')).toBeCloseTo(3_481.275, 3);
    expect(line('raleigh', 100_000, 'state')).toBeCloseTo(3_481.275, 3);
  });

  it('Colorado: 4.4% of federal taxable income; add-back above $300,000', () => {
    // (100,000 - 16,100) x 4.4% = 3,691.60
    expect(line('denver', 100_000, 'state')).toBeCloseTo(3_691.6, 2);
    // (350,000 - 1,000) x 4.4% = 15,356
    expect(line('denver', 350_000, 'state')).toBeCloseTo(15_356, 2);
    expect(line('denver', 100_000, 'local')).toBeCloseTo(69, 2);
    expect(line('denver', 100_000, 'co-famli')).toBeCloseTo(440, 2);
  });

  it('Massachusetts: 5% x (100,000 - 4,400 - 2,000) = 4,680; PFML 0.46% = 460', () => {
    expect(line('boston', 100_000, 'state')).toBeCloseTo(4_680, 2);
    expect(line('boston', 100_000, 'ma-pfml')).toBeCloseTo(460, 2);
    // PFML (2026) stops at the 2026 Social Security wage base: 184,500 x 0.46% = 848.70
    expect(line('boston', 300_000, 'ma-pfml')).toBeCloseTo(848.7, 2);
  });
});

describe('District of Columbia (2026 D-40ES)', () => {
  it('OFFICIAL: printed tax at bracket thresholds', () => {
    expect(bracketTax(DC_2026.brackets, 10_000)).toBeCloseTo(400, 2);
    expect(bracketTax(DC_2026.brackets, 40_000)).toBeCloseTo(2_200, 2);
    expect(bracketTax(DC_2026.brackets, 60_000)).toBeCloseTo(3_500, 2);
    expect(bracketTax(DC_2026.brackets, 250_000)).toBeCloseTo(19_650, 2);
    expect(bracketTax(DC_2026.brackets, 500_000)).toBeCloseTo(42_775, 2);
  });

  it('DERIVED: $106,100 wages -> $90,000 taxable -> 3,500 + 8.5% x 30,000 = 6,050', () => {
    expect(line('washington', 106_100, 'state')).toBeCloseTo(6_050, 2);
  });
});

describe('Maryland and Baltimore City (Withholding Tax Facts 2026)', () => {
  it('OFFICIAL: printed tax at bracket thresholds', () => {
    expect(bracketTax(MD_2026.brackets, 100_000)).toBeCloseTo(4_697.5, 2);
    expect(bracketTax(MD_2026.brackets, 150_000)).toBeCloseTo(7_260, 2);
    expect(bracketTax(MD_2026.brackets, 250_000)).toBeCloseTo(12_760, 2);
    expect(bracketTax(MD_2026.brackets, 500_000)).toBeCloseTo(27_135, 2);
  });

  it('the printed threshold amounts agree with adding up the brackets below them', () => {
    MD_2026.brackets.forEach((b, i) => {
      expect(cumulativeBase(MD_2026.brackets, i)).toBeCloseTo(b.base, 2);
    });
  });

  it('DERIVED: $90,000 wages -> 90,000 - 3,400 - 3,200 = 83,400 taxable', () => {
    expect(marylandTaxable(90_000)).toBe(83_400);
    // State: 90 + 4.75% x 80,400 = 3,909. Baltimore City: 3.2% x 83,400 = 2,668.80.
    expect(line('baltimore', 90_000, 'state')).toBeCloseTo(3_909, 2);
    expect(line('baltimore', 90_000, 'local')).toBeCloseTo(2_668.8, 2);
  });

  it('OFFICIAL: the personal exemption steps down with income: 3,200 / 1,600 / 800 / 0', () => {
    expect(marylandTaxable(100_000)).toBe(100_000 - 3_400 - 3_200);
    expect(marylandTaxable(110_000)).toBe(110_000 - 3_400 - 1_600);
    expect(marylandTaxable(140_000)).toBe(140_000 - 3_400 - 800);
    expect(marylandTaxable(200_000)).toBe(200_000 - 3_400);
  });
});

describe('Minnesota (DOR 2026 brackets; Minn. Stat. 290.0123)', () => {
  it('DERIVED: all of $33,310 taxable is in the 5.35% bracket = 1,782.085', () => {
    expect(bracketTax(MN_2026.brackets, 33_310)).toBeCloseTo(1_782.085, 3);
  });

  it('OFFICIAL: standard deduction $15,300 up to $244,400 of income', () => {
    expect(minnesotaStandardDeduction(100_000)).toBe(15_300);
    expect(minnesotaStandardDeduction(244_400)).toBe(15_300);
  });

  it('DERIVED: the deduction shrinks by 3% then 10% of income above the thresholds, by at most 80%', () => {
    // At 337,800: 3% x 93,400 = 2,802 less.
    expect(minnesotaStandardDeduction(337_800)).toBeCloseTo(15_300 - 2_802, 2);
    // At 432,180: 2,802 + 10% x 94,380 = 12,240 = 80% of 15,300. Floor is 3,060.
    expect(minnesotaStandardDeduction(432_180)).toBeCloseTo(3_060, 2);
    expect(minnesotaStandardDeduction(900_000)).toBeCloseTo(3_060, 2);
  });
});

describe('Missouri and St. Louis (MO-1040ES 2026; 2026 withholding formula)', () => {
  it('OFFICIAL worked example 1: $4,000 taxable -> $27 + 2.5% x $1,304 = $59.60', () => {
    expect(bracketTax(MO_2026.brackets, 4_000)).toBeCloseTo(59.6, 2);
  });

  it('OFFICIAL worked example 2: $12,300 taxable -> $263 + 4.7% x $2,864 = $397.61', () => {
    expect(bracketTax(MO_2026.brackets, 12_300)).toBeCloseTo(397.61, 2);
  });

  it('OFFICIAL withholding-formula example: $35,000 gross - $16,100 = $18,900 -> $707.81', () => {
    expect(bracketTax(MO_2026.brackets, 35_000 - MO_2026.standardDeduction)).toBeCloseTo(707.81, 2);
  });

  it('the first $1,348 of taxable income is taxed at 0%', () => {
    expect(bracketTax(MO_2026.brackets, 1_348)).toBe(0);
  });

  it('DERIVED: deduction for federal income tax, by income band, capped at $5,000', () => {
    // $80,000 income is in the 15% band: 15% x 8,770 = 1,315.50
    expect(missouriFederalTaxDeduction(80_000, 8_770)).toBeCloseTo(1_315.5, 2);
    expect(missouriFederalTaxDeduction(110_000, 20_000)).toBeCloseTo(1_000, 2);
    expect(missouriFederalTaxDeduction(130_000, 20_000)).toBe(0);
    expect(missouriFederalTaxDeduction(20_000, 100_000)).toBe(5_000);
  });

  it('St. Louis earnings tax is 1% of pay', () => {
    expect(line('st-louis', 100_000, 'local')).toBeCloseTo(1_000, 2);
  });
});

describe('Washington and the states with no wage income tax', () => {
  it('OFFICIAL rates: WA Paid Leave 1.13% x 71.43% up to $184,500; WA Cares 0.58% uncapped', () => {
    expect(line('seattle', 100_000, 'wa-pfml')).toBeCloseTo(807.159, 3);
    expect(line('seattle', 300_000, 'wa-pfml')).toBeCloseTo(184_500 * 0.0113 * 0.7143, 3);
    expect(line('seattle', 300_000, 'wa-cares')).toBeCloseTo(1_740, 2);
    expect(line('seattle', 100_000, 'state')).toBe(0);
  });

  it('Texas and Florida metros have no state or city income tax', () => {
    for (const id of ['dallas', 'houston', 'san-antonio', 'austin', 'miami', 'tampa', 'orlando']) {
      const result = tax(id, 150_000);
      expect(result.stateIncome).toBe(0);
      expect(result.localIncome).toBe(0);
      expect(result.statePayroll).toBe(0);
    }
  });
});

describe('whole-tax checks across every metro', () => {
  it('DERIVED: Austin, $100,000: federal 12,889.50 + Social Security 6,200 + Medicare 1,450 = 20,539.50', () => {
    const result = tax('austin', 100_000);
    // Taxable 83,400 -> 5,987 + 22% x 31,375 = 12,889.50
    expect(result.federalIncome).toBeCloseTo(12_889.5, 2);
    expect(result.total).toBeCloseTo(20_539.5, 2);
  });

  it('the total always equals the sum of its lines', () => {
    for (const metro of METROS) {
      for (const wages of [0, 45_000, 90_000, 180_000, 260_000, 420_000, 900_000]) {
        const result = tax(metro.id, wages);
        const sum = result.lines.reduce((a, l) => a + l.amount, 0);
        expect(result.total).toBeCloseTo(sum, 6);
        for (const l of result.lines) expect(l.amount).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('more pay never means less take-home, apart from three steps that are in the law itself', () => {
    // Three official cliffs exist for a single filer on the standard deduction:
    //  1. New York recapture worksheet 8 starts once taxable income passes $215,400
    //     (income of $223,400). The worksheet adds 2,047 x 16% = $327.52 in one step.
    //  2. The NYC school tax credit (rate reduction amount) ends when city taxable income
    //     passes $500,000 (income of $508,000): 21 + 0.228% x 488,000 = $1,133.64 is lost.
    //  3. Colorado adds back the federal standard deduction above $1,000 once income
    //     passes $300,000: 4.4% x 15,100 = $664.40 in one step.
    // Everything else, in every metro, must be smooth.
    const cliffs = [
      { state: 'ny', at: NY_2026.recapture.midBracketStart + NY_2026.standardDeduction, maxDrop: 330 },
      { state: 'ny', at: NYC_2026.schoolCreditIncomeLimit + NY_2026.standardDeduction, maxDrop: 1_140 },
      { state: 'co', at: 300_000, maxDrop: 670 },
      // Oregon: the exemption credit ends at 100,000 and the federal tax subtraction steps down at 125,000.
      { state: 'or', at: 100_000, maxDrop: 10 },
      { state: 'or', at: 125_000, maxDrop: 10 },
    ];
    const problems: string[] = [];
    for (const metro of METROS) {
      let previous = -1;
      for (let wages = 20_000; wages <= 700_000; wages += 500) {
        const net = wages - tax(metro.id, wages).total;
        const cliff = cliffs.find(
          (c) => c.state === metro.state && wages - 500 <= c.at && wages > c.at,
        );
        if (cliff) {
          if (!(previous - net < cliff.maxDrop)) problems.push(`${metro.id}: cliff at ${cliff.at} is ${previous - net}`);
        } else if (!(net > previous)) {
          problems.push(`${metro.id}: take-home falls at ${wages} (${previous} -> ${net})`);
        }
        previous = net;
      }
    }
    expect(problems).toEqual([]);
  });

  it('DERIVED: the New York recapture step at $223,400 of income is $327.52', () => {
    const justBelow = newYorkStateTax(223_400).tax; // worksheet 7: 5.9% x 215,400 = 12,708.60
    const justAbove = newYorkStateTax(223_400.01).tax; // worksheet 8: 12,141 + 567 + 2,047 x 0.16
    expect(justBelow).toBeCloseTo(12_708.6, 2);
    expect(justAbove).toBeCloseTo(12_141 + 567 + 327.52, 1);
  });

  it('zero pay means zero tax everywhere except the flat Denver head tax', () => {
    for (const metro of METROS) {
      const result = tax(metro.id, 0);
      expect(result.total).toBeCloseTo(metro.local === 'denver' ? 69 : 0, 2);
    }
  });

  it('every schedule is sorted and starts at zero', () => {
    const schedules: readonly Bracket[][] = [
      [...FEDERAL_2027.brackets],
      [...NY_2026.brackets],
      [...NYC_2026.brackets],
      [...CA_2026.brackets],
      [...DC_2026.brackets],
      [...MD_2026.brackets],
      [...MN_2026.brackets],
      [...MO_2026.brackets],
    ];
    for (const schedule of schedules) {
      expect(schedule[0]?.over).toBe(0);
      for (let i = 1; i < schedule.length; i++) {
        expect((schedule[i] as Bracket).over).toBeGreaterThan((schedule[i - 1] as Bracket).over);
        expect((schedule[i] as Bracket).rate).toBeGreaterThanOrEqual((schedule[i - 1] as Bracket).rate);
      }
    }
  });
});

describe('Oregon and Portland (Oregon OR-ESTIMATE 2026; 2026 Metro and Preschool for All tables)', () => {
  it('OFFICIAL: printed tax at each bracket threshold of the 2026 estimated rate chart', () => {
    expect(bracketTax(OR_2026.brackets, 4_550)).toBeCloseTo(216, 0);
    expect(bracketTax(OR_2026.brackets, 11_400)).toBeCloseTo(678, 0);
    expect(bracketTax(OR_2026.brackets, 125_000)).toBeCloseTo(10_618, 0);
    OR_2026.brackets.forEach((b, i) => expect(Math.abs(cumulativeBase(OR_2026.brackets, i) - b.base)).toBeLessThanOrEqual(1));
  });

  it('DERIVED: $90,000 of wages', () => {
    // Federal tax: taxable 73,900 -> 5,800 + 22% x 23,500 = 10,970. Subtraction is capped at 8,750.
    // Oregon taxable = 90,000 - 2,900 - 8,750 = 78,350 -> 678 + 8.75% x 66,950 = 6,536.125, less 260 credit.
    const r = oregonTax(90_000, 10_970);
    expect(r.subtraction).toBe(8_750);
    expect(r.taxable).toBe(78_350);
    expect(r.tax).toBeCloseTo(6_276.125, 3);
  });

  it('OFFICIAL steps: the federal tax subtraction falls 8,750 / 7,000 / 5,250 / 3,500 / 1,750 / 0', () => {
    const maxAt = (agi: number) => oregonTax(agi, 99_999).subtraction;
    // Oregon prints "at least 125,000 but less than 130,000" (2025 return, Table 4) and "wages >= $125,000 and
    // <$130,000" (2026 withholding formulas), so each round figure is already in the lower step.
    expect([124_999.99, 125_000, 130_000, 135_000, 140_000, 145_000].map(maxAt)).toEqual([8_750, 7_000, 5_250, 3_500, 1_750, 0]);
    expect(oregonTax(60_000, 4_000).subtraction).toBe(4_000);
  });

  it('OFFICIAL: no exemption credit above $100,000 of income', () => {
    expect(oregonTax(100_000, 0).credit).toBe(260);
    expect(oregonTax(100_001, 0).credit).toBe(0);
  });

  it('OFFICIAL table rows: Metro tax is $120 at $140,000 taxable; Preschool for All is $9,375 at $500,000', () => {
    // Metro: 1% x (140,000 - 128,000) = 120. Top row: 3,720 at 500,000.
    // Preschool: 1.5% x 375,000 + 1.5% x 250,000 = 9,375.
    const local = (wages: number) => tax('portland', wages).lines.find((l) => l.id === 'local')!;
    const p = PORTLAND_2026;
    expect((140_000 - p.metroThreshold) * p.metroRate).toBeCloseTo(120, 6);
    expect((500_000 - p.metroThreshold) * p.metroRate).toBeCloseTo(3_720, 6);
    expect((500_000 - p.preschoolThreshold) * p.preschoolRate + (500_000 - p.preschoolExtraThreshold) * p.preschoolExtraRate).toBeCloseTo(9_375, 6);
    // Below both thresholds only the $50 Arts Tax applies.
    expect(local(90_000).amount).toBeCloseTo(50, 6);
  });

  it('OFFICIAL rates: Paid Leave 0.6% to $184,500, transit 0.1%, Workers Benefit Fund 0.9 cents x 2,080 hours', () => {
    expect(line('portland', 100_000, 'or-paid-leave')).toBeCloseTo(600, 2);
    expect(line('portland', 300_000, 'or-paid-leave')).toBeCloseTo(1_107, 2);
    expect(line('portland', 100_000, 'or-transit')).toBeCloseTo(100, 2);
    expect(line('portland', 100_000, 'or-wbf')).toBeCloseTo(18.72, 2);
  });

  it('Nashville has no state or city tax on wages', () => {
    const r = tax('nashville', 150_000);
    expect(r.stateIncome + r.localIncome + r.statePayroll).toBe(0);
  });
});
