import type { Dispatch } from 'react';
import { checks } from '../engine/answer';
import type { CheckId } from '../engine/answer';
import type { Analysis } from '../engine/summary';
import { priceWords } from '../engine/plan';
import type { Action, AppState } from '../state';
import { EquityScenarios, TaxBreakdown, YearByYear } from './Breakdown';
import { CityCosts, LeavingEarly } from './Checks';
import { Ledger } from './Ledger';
import { FourYears } from './Plan';
import { StartupExit, YourTime } from './Time';
import { Frame, MEASURED, PER } from './kit';

/** One screen per question on the Answer screen: the same short answer, then the working. */
export function Detail({ id, state, analysis, dispatch }: { id: CheckId; state: AppState; analysis: Analysis; dispatch: Dispatch<Action> }) {
  const { lens, period, scenario, settings } = state;
  const check = checks(analysis.rows, lens, period, scenario, settings).find((c) => c.id === id);
  const props = { state, analysis, dispatch };
  const measure = lens === 'paper' && id === 'why' ? 'power' : lens;
  const growth = settings.scenarioGrowthPct[scenario];
  const price = `, if the share price ${priceWords(growth)}`;
  const measured = {
    why: `${MEASURED[measure]}, ${PER[period]}${growth === 0 ? '' : price}.`,
    years: `${MEASURED[lens]}${growth === 0 ? '' : price}.`,
    stock: undefined,
    leave: undefined,
    life: undefined,
  }[id];
  return (
    <Frame back="#answer" backLabel="Answer" title={check?.question ?? 'What if the stock drops?'} answer={check ? `${check.answer}.` : 'None of these offers has stock.'} measured={measured}>
      {id === 'why' ? (
        <>
          <Ledger key={analysis.rows.map((r) => r.offer.id).join()} {...props} />
          <TaxBreakdown {...props} />
        </>
      ) : null}
      {id === 'years' ? (
        <>
          <FourYears {...props} />
          <YearByYear {...props} />
        </>
      ) : null}
      {id === 'stock' && check ? <EquityScenarios {...props} /> : null}
      {id === 'leave' ? <LeavingEarly {...props} /> : null}
      {id === 'life' ? (
        <>
          <YourTime {...props} />
          <CityCosts {...props} />
          <StartupExit {...props} />
        </>
      ) : null}
    </Frame>
  );
}
