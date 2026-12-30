import { RPP_DATA_YEAR, getMetro } from '../data/metros';
import { exitWhatIf, timeValue } from './extras';
import { dateLabel, usd } from './format';
import type { Analysis, Insights } from './summary';
import { LENS_KEYS, LENS_LABEL, SCENARIO_LABEL, metric } from './summary';
import type { Settings } from './types';
import { FACTOR_KEYS, SCENARIO_KEYS } from './types';

export const FACTOR_LABEL = {
  scope: 'Scope',
  brand: 'Brand',
  learning: 'Learning',
  exit: 'Exit options',
} as const;

export const ASSUMPTIONS: readonly string[] = [
  'Estimates for comparing offers. Not tax, legal or financial advice.',
  'Single filer, standard deduction, wage income only, living and working in the named city.',
  '2027 federal and 2026 state and city tax rules applied to all four years.',
  `Cost of living uses Bureau of Economic Analysis Regional Price Parities for ${RPP_DATA_YEAR}, the newest published.`,
  'Bonus assumed paid at target. Equity that cannot be sold is left out of after-tax pay.',
  'Career value uses only my own ratings and weights.',
  'Pay per hour uses my own hours, time off and commute. A pre-tax commuter benefit lowers federal tax only.',
];

export interface MemoInput {
  analysis: Analysis;
  insights: Insights;
  settings: Settings;
  decision: string;
  changeMind: string;
  /** Date string to print on the memo. */
  today: string;
}

/** The one-page decision memo as Markdown. The on-screen memo shows the same content. */
export function memoMarkdown(input: MemoInput): string {
  const { analysis, insights, settings } = input;
  const rows = analysis.rows;
  const out: string[] = [];
  out.push('# Offer decision memo', '');
  out.push(`Prepared ${input.today} with Offer Focus.`, '');
  out.push('**Estimates, not tax advice.** Every figure assumes a single filer, the standard deduction, 2027 federal tax rules and 2026 state and city rules.', '');

  out.push('## Decision', '');
  out.push(input.decision.trim() || '_Not written yet._', '');

  out.push('## What the numbers say', '');
  for (const s of insights.sentences) out.push(`- ${s}`);
  out.push('');

  out.push('## Offers', '');
  out.push(`| | ${rows.map((r) => `${r.letter}. ${cell(r.name)}`).join(' | ')} |`);
  out.push(`|---|${rows.map(() => '---:').join('|')}|`);
  const line = (label: string, value: (i: number) => string) =>
    out.push(`| ${label} | ${rows.map((_, i) => cell(value(i))).join(' | ')} |`);
  line('Role', (i) => rows[i]!.offer.role || '-');
  line('City', (i) => rows[i]!.metroName);
  line('Start date', (i) => dateLabel(rows[i]!.offer.startDate) || '-');
  line('Decide by', (i) => dateLabel(rows[i]!.offer.deadline) || '-');
  line('Base salary', (i) => usd(rows[i]!.offer.base));
  for (let y = 1; y <= 4; y++) {
    line(`Year ${y} total comp`, (i) => usd(rows[i]!.results.base.years[y - 1]!.totalComp));
  }
  for (const lens of LENS_KEYS) {
    line(`${LENS_LABEL[lens]}, 4-year average`, (i) => usd(metric(rows[i]!.results.base, lens, 'avg')));
  }
  for (const key of SCENARIO_KEYS) {
    line(
      `Equity over 4 years, ${SCENARIO_LABEL[key].toLowerCase()} (${signed(settings.scenarioGrowthPct[key])}% a year)`,
      (i) => usd(rows[i]!.results[key].totals.equity),
    );
  }
  line('Year-1 pay per hour, after cost of living', (i) => {
    const t = timeValue(rows[i]!.offer, rows[i]!.results.base);
    return t ? `$${t.powerPerHour.toFixed(2)}` : '-';
  });
  line('Career value (0-100)', (i) => {
    const score = rows[i]!.career.score;
    return score === null ? 'not rated' : String(Math.round(score));
  });
  out.push('');

  const shares = FACTOR_KEYS.map((k) => `${FACTOR_LABEL[k].toLowerCase()} ${Math.round((rows[0]?.career.parts.find((p) => p.key === k)?.share ?? 0) * 100)}%`);
  out.push(`Career weights: ${shares.join(', ')}. Yearly budget used for "left over": ${usd(settings.livingBudget)}.`, '');

  const exits = rows.map((r) => ({ r, what: exitWhatIf(r.offer) })).filter((x) => x.what !== null);
  if (exits.length > 0) {
    out.push('## Startup what-if (not in any total)', '');
    out.push('Stock that cannot be sold yet, at an exit. Three examples, not forecasts. Before any tax; liquidation preferences are not modelled.', '');
    for (const { r, what } of exits) {
      const parts = (what?.outcomes ?? []).map((o) => `${o.label.toLowerCase()}: ${usd(o.value)}`);
      out.push(`- ${r.letter}. ${cell(r.name)}: ${parts.join('; ')}.`);
    }
    out.push('');
  }

  out.push('## What would change my mind', '');
  out.push(input.changeMind.trim() || '_Not written yet._', '');

  out.push('## Assumptions and limits', '');
  for (const a of ASSUMPTIONS) out.push(`- ${a}`);
  const notes = rows.flatMap((r) => r.results.base.warnings.map((w) => `${r.name}: ${w}`));
  for (const n of notes) out.push(`- ${n}`);
  const metros = [...new Set(rows.map((r) => r.offer.metroId))].map((id) => getMetro(id));
  out.push(`- Price levels used (US average = 100): ${metros.map((m) => `${m.name} ${m.rpp.toFixed(1)}`).join(', ')}.`);
  out.push('');
  return out.join('\n');
}

/** Make text safe inside a Markdown table cell. */
export function cell(text: string): string {
  return text.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|');
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}
