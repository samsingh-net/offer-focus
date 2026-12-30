import { cashFlow } from './plan';
import type { Analysis } from './summary';
import { SCENARIO_LABEL } from './summary';
import type { ScenarioKey, Settings } from './types';

/** One CSV field: quoted when it holds a comma, quote or line break; formula-like text is defused. */
export function csvField(value: string | number): string {
  if (typeof value === 'number') return Number.isFinite(value) ? String(Math.round(value)) : '';
  // A leading = + - @ would run as a formula in a spreadsheet: prefix it so it stays text.
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const HEADER = [
  'Offer',
  'Company',
  'City',
  'Year',
  'Base',
  'Bonus',
  'Sign-on',
  'Relocation',
  'Stock vesting',
  'Match and benefits',
  'Total compensation',
  'Taxes',
  'Health premium',
  'After tax',
  'After tax and cost of living',
  'Rent',
  'Kept after tax and rent',
];

/**
 * Every offer, year by year, as a spreadsheet file made on your device. Dollars, rounded.
 * Estimates: the first lines say which share-price case and where the method is described.
 */
export function comparisonCsv(analysis: Analysis, settings: Settings, scenario: ScenarioKey): string {
  const lines: string[] = [
    csvField(`Offer Focus estimates. Share price ${SCENARIO_LABEL[scenario].toLowerCase()} (${settings.scenarioGrowthPct[scenario]}% a year). Not tax, legal or financial advice.`),
    HEADER.map(csvField).join(','),
  ];
  for (const row of analysis.rows) {
    const result = row.results[scenario];
    const flow = cashFlow(result, row.offer);
    for (const y of result.years) {
      const f = flow[y.year - 1];
      lines.push(
        [
          row.letter,
          row.name,
          row.metroName,
          y.year,
          y.base,
          y.bonus,
          y.signOn,
          y.relocation,
          y.equity,
          y.match + y.hsa + y.esppGain + y.otherBenefits,
          y.totalComp,
          y.tax.total,
          y.healthPremium,
          y.afterTax,
          y.purchasingPower,
          f?.rent ?? 0,
          f?.kept ?? 0,
        ]
          .map(csvField)
          .join(','),
      );
    }
  }
  // The byte-order mark tells Excel the file is UTF-8, so accented company names survive.
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
