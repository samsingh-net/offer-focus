import type { Dispatch } from 'react';
import { marketGap } from '../engine/extras';
import { usd } from '../engine/format';
import { asks } from '../engine/plan';
import type { Analysis, Insights } from '../engine/summary';
import { rank } from '../engine/summary';
import { hrefOf } from '../route';
import type { StepId } from '../route';
import type { Action, AppState } from '../state';
import { MarketCheck } from './Checks';
import { CareerValue, DecisionMemo, Emails, ShareCard, ShareLink } from './Decide';
import { Negotiate } from './Plan';
import { Frame, Questions, todayIso } from './kit';

interface Props {
  state: AppState;
  analysis: Analysis;
  insights: Insights;
  dispatch: Dispatch<Action>;
}

const STEP: Record<StepId, string> = {
  ask: 'What should I ask for?',
  market: 'Is the base salary fair?',
  emails: 'How do I write it?',
  career: 'Which job is better for me?',
  memo: 'Write down the decision',
  card: 'Share the comparison',
};

/** What to do with the answer: ask for more, then decide. */
export function NextStep({ state, analysis }: Props) {
  const { rows } = analysis;
  const money = rank(rows, 'power', 'avg', 'base');
  // The offer you would most likely ask to improve: second after tax and cost of living.
  const target = money[1]?.row ?? money[0]!.row;
  const ask = asks(target, rows.filter((r) => r !== target), state.settings, state.lens === 'paper' ? 'power' : state.lens, todayIso())[0];
  const gaps = rows.map((r) => ({ r, g: marketGap(r.offer, state.settings) })).filter((x) => x.g);
  const low = gaps.filter((x) => x.g!.gap > 0).sort((a, b) => b.g!.gap - a.g!.gap)[0];
  const scored = rows.filter((r) => r.career.score !== null).sort((a, b) => b.career.score! - a.career.score!);
  const best = scored.length === rows.length ? scored[0] : undefined;

  const answers: Record<StepId, string> = {
    ask: ask ? `${target.name}: ${ask.ask[0]!.toLowerCase()}${ask.ask.slice(1)}` : 'Questions to ask the recruiter',
    market: low ? `${low.r.name} is ${usd(low.g!.gap)} under your market figure` : gaps.length ? 'At or above your market figure' : 'Check it against a public figure',
    emails: 'Drafts filled in from your numbers',
    career: best && rows.length > 1 ? `${best.name} scores ${Math.round(best.career.score!)} of 100` : 'Rate scope, name, learning and options',
    memo: state.decision.trim() ? 'Your memo, ready to print' : 'One page to print or send',
    card: 'A link or an image, with names hidden',
  };
  const items = (ids: StepId[]) => ids.map((id) => ({ href: hrefOf({ screen: 'step', id }), question: STEP[id], answer: answers[id] }));
  return (
    <div className="next">
      <header className="next-head">
        <h1 tabIndex={-1}>Ask for more, then decide.</h1>
      </header>
      <div className="next-groups">
        <section aria-labelledby="ask-group">
          <h2 id="ask-group">Ask</h2>
          <Questions items={items(['ask', 'market', 'emails'])} />
        </section>
        <section aria-labelledby="decide-group">
          <h2 id="decide-group">Decide</h2>
          <Questions items={items(['career', 'memo', 'card'])} />
        </section>
      </div>
    </div>
  );
}

export function Step({ id, ...props }: Props & { id: StepId }) {
  // Re-seeded when the set of compared offers changes, so it opens on the current runner-up.
  const key = props.analysis.rows.map((r) => r.offer.id).join();
  return (
    <Frame back="#next" backLabel="Next step" title={STEP[id]}>
      {id === 'ask' ? <Negotiate key={key} {...props} /> : null}
      {id === 'market' ? <MarketCheck {...props} /> : null}
      {id === 'emails' ? <Emails key={key} {...props} /> : null}
      {id === 'career' ? <CareerValue {...props} /> : null}
      {id === 'memo' ? <DecisionMemo {...props} /> : null}
      {id === 'card' ? (
        <>
          <ShareLink {...props} />
          <ShareCard {...props} />
        </>
      ) : null}
    </Frame>
  );
}
