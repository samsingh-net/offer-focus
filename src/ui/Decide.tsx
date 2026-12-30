import { useEffect, useMemo, useRef, useState } from 'react';
import { timeValue } from '../engine/extras';
import type { Dispatch } from 'react';
import { emailTemplates } from '../engine/emails';
import { marketGap } from '../engine/extras';
import { dateLabel, usd } from '../engine/format';
import { ASSUMPTIONS, FACTOR_LABEL, memoMarkdown } from '../engine/memo';
import type { Analysis, Insights } from '../engine/summary';
import { LENS_KEYS, LENS_LABEL, PERIOD_LABEL, SCENARIO_LABEL, metric, rank } from '../engine/summary';
import type { FactorKey } from '../engine/types';
import { FACTOR_KEYS, SCENARIO_KEYS } from '../engine/types';
import { shareHash } from '../share';
import type { Action, AppState } from '../state';
import { comparisonCsv } from '../engine/csv';
import { CARD_HEIGHT, CARD_WIDTH, drawCard } from './card';
import { OfferName, Panel, copyText, downloadBlob, useFlash } from './kit';

interface Props {
  state: AppState;
  analysis: Analysis;
  insights: Insights;
  dispatch: Dispatch<Action>;
}

const FACTOR_HELP: Record<FactorKey, string> = {
  scope: 'How much you would own and decide.',
  brand: 'How much the name helps your next move.',
  learning: 'Mentors, feedback and how fast you would grow.',
  exit: 'The doors this job opens afterwards.',
};

/* ───────────────────────── Career value ───────────────────────── */

export function CareerValue({ state, analysis, dispatch }: Props) {
  const { weights } = state.settings;
  const total = FACTOR_KEYS.reduce((a, k) => a + Math.max(0, weights[k]), 0);
  const best = Math.max(-1, ...analysis.rows.map((r) => r.career.score ?? -1));

  return (
    <Panel id="career-title" title="Career value" lead="Say what matters to you, then rate each offer. The score is only your own ratings: Offer Focus has no opinion of any employer." bare>
      <div className="weights">
        <h3>How much each factor matters to you</h3>
        {FACTOR_KEYS.map((key) => (
          <label key={key} className="weight">
            <span className="weight-name">
              {FACTOR_LABEL[key]}
              <small>{FACTOR_HELP[key]}</small>
            </span>
            <input
              type="range"
              min={0}
              max={10}
              step={1}
              value={weights[key]}
              onChange={(e) =>
                dispatch({ type: 'patchSettings', patch: { weights: { ...weights, [key]: Number(e.currentTarget.value) } } })
              }
              aria-valuetext={`${total > 0 ? Math.round((weights[key] / total) * 100) : 0} percent of the score`}
            />
            <span className="weight-share figure">{total > 0 ? Math.round((weights[key] / total) * 100) : 0}%</span>
          </label>
        ))}
      </div>

      <div className="table-scroll">
        <table className="ratings">
          <thead>
            <tr>
              <th scope="col">Your rating, 1 to 5</th>
              {analysis.rows.map((row) => (
                <th scope="col" key={row.offer.id} className={`offer-${row.slot}`}>
                  <OfferName row={row} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FACTOR_KEYS.map((key) => (
              <tr key={key}>
                <th scope="row">{FACTOR_LABEL[key]}</th>
                {analysis.rows.map((row) => (
                  <td key={row.offer.id}>
                    <Stars row={row} factor={key} dispatch={dispatch} />
                  </td>
                ))}
              </tr>
            ))}
            <tr className="total-row">
              <th scope="row">
                Career value
                <small>0 to 100</small>
              </th>
              {analysis.rows.map((row) => (
                <td key={row.offer.id}>
                  {row.career.score === null ? (
                    <span className="unrated">
                      {total === 0 ? 'Set a weight' : `Rate ${row.career.missing.map((m) => FACTOR_LABEL[m].toLowerCase()).join(', ')}`}
                    </span>
                  ) : (
                    <span className={`score figure${row.career.score === best && analysis.rows.length > 1 ? ' is-best' : ''}`}>
                      {Math.round(row.career.score)}
                    </span>
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="ratings-phone">
        {analysis.rows.map((row) => (
          <div key={row.offer.id} className={`ratings-offer offer-${row.slot}`}>
            <h3>
              <OfferName row={row} />
              <span className="ratings-offer-score">
                {row.career.score === null ? 'not rated' : `${Math.round(row.career.score)} of 100`}
              </span>
            </h3>
            {FACTOR_KEYS.map((key) => (
              <div key={key} className="ratings-line">
                <span>{FACTOR_LABEL[key]}</span>
                <Stars row={row} factor={key} dispatch={dispatch} />
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="formula">
        Score = the sum, over the four factors, of (weight share) x (rating - 1) / 4 x 100. All 1s score 0, all 5s score 100.
      </p>
    </Panel>
  );
}

/* ───────────────────────── Decision memo ───────────────────────── */

export function DecisionMemo({ state, analysis, insights, dispatch }: Props) {
  const [flash, setFlash] = useFlash();
  const today = useMemo(() => new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }), []);
  const rows = analysis.rows;
  const markdown = () =>
    memoMarkdown({ analysis, insights, settings: state.settings, decision: state.decision, changeMind: state.changeMind, today });

  return (
    <section className="panel memo-panel" aria-labelledby="memo-title">
      <h2 id="memo-title" className="visually-hidden">
        Decision memo
      </h2>
      <div className="memo-actions no-print">
        <button type="button" className="button" onClick={() => window.print()}>
          Print or save as PDF
        </button>
        <button
          type="button"
          className="button is-quiet"
          onClick={async () => setFlash((await copyText(markdown())) ? 'Memo copied' : 'Copy failed. Use download instead.')}
        >
          Copy as text
        </button>
        <button
          type="button"
          className="button is-quiet"
          onClick={() => downloadBlob(new Blob([markdown()], { type: 'text/markdown' }), 'offer-decision-memo.md')}
        >
          Download .md
        </button>
        <button
          type="button"
          className="button is-quiet"
          onClick={() =>
            downloadBlob(new Blob([comparisonCsv(analysis, state.settings, state.scenario)], { type: 'text/csv' }), 'offer-comparison.csv')
          }
        >
          Download spreadsheet (.csv)
        </button>
        <span className="flash" role="status">
          {flash}
        </span>
      </div>

      <article className="memo" id="memo">
        <header className="memo-head">
          <h3>Offer decision memo</h3>
          <p>
            {today}. Estimates from Offer Focus. {state.isSample ? 'Fictional sample offers.' : ''}
          </p>
          <p className="advice-note">
            <strong>Estimates, not tax advice.</strong> Every figure assumes a single filer, the standard deduction, 2027 federal tax rules and 2026 state and city rules.
          </p>
        </header>

        <div className="memo-block">
          <h4>Decision</h4>
          <textarea
            className="memo-text"
            value={state.decision}
            onChange={(e) => dispatch({ type: 'setText', field: 'decision', value: e.currentTarget.value })}
            placeholder="For example: I am accepting B because…"
            rows={2}
            aria-label="Decision"
          />
          <p className="memo-text-print">{state.decision}</p>
        </div>

        <div className="memo-block">
          <h4>What the numbers say</h4>
          <ul>
            {insights.sentences.map((s) => (
              <li key={s}>{s}</li>
            ))}
            {insights.sentences.length === 0 ? <li>Add a second offer to compare.</li> : null}
          </ul>
        </div>

        <div className="memo-block">
          <p className="swipe-hint">Swipe the table sideways to see every offer.</p>
          <div className="table-scroll is-wide">
            <table className="memo-table">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="visually-hidden">Line</span>
                  </th>
                  {rows.map((r) => (
                    <th scope="col" key={r.offer.id}>
                      {r.letter}. {r.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <MemoRow label="Role" cells={rows.map((r) => r.offer.role || '-')} />
                <MemoRow label="City" cells={rows.map((r) => r.metroName)} />
                <MemoRow label="Start / decide by" cells={rows.map((r) => `${dateLabel(r.offer.startDate) || '-'} / ${dateLabel(r.offer.deadline) || '-'}`)} />
                <MemoRow label="Base salary" cells={rows.map((r) => usd(r.offer.base))} />
                <MemoRow
                  label="Year-1 pay per hour, after cost of living"
                  cells={rows.map((r) => {
                    const t = timeValue(r.offer, r.results.base);
                    return t ? `$${t.powerPerHour.toFixed(2)}` : '-';
                  })}
                />
                {[1, 2, 3, 4].map((y) => (
                  <MemoRow key={y} label={`Year ${y} total comp`} cells={rows.map((r) => usd(r.results.base.years[y - 1]?.totalComp ?? 0))} />
                ))}
                {LENS_KEYS.map((lens) => (
                  <MemoRow
                    key={lens}
                    strong={lens === 'power'}
                    label={`${LENS_LABEL[lens]}, 4-year average`}
                    cells={rows.map((r) => usd(metric(r.results.base, lens, 'avg')))}
                  />
                ))}
                {SCENARIO_KEYS.map((k) => (
                  <MemoRow
                    key={k}
                    label={`Equity, 4 years, ${SCENARIO_LABEL[k].toLowerCase()} (${state.settings.scenarioGrowthPct[k] > 0 ? '+' : ''}${state.settings.scenarioGrowthPct[k]}%/yr)`}
                    cells={rows.map((r) => usd(r.results[k].totals.equity))}
                  />
                ))}
                <MemoRow
                  strong
                  label="Career value (0 to 100)"
                  cells={rows.map((r) => (r.career.score === null ? 'not rated' : String(Math.round(r.career.score))))}
                />
              </tbody>
            </table>
          </div>
        </div>

        <div className="memo-block">
          <h4>What would change my mind</h4>
          <textarea
            className="memo-text"
            value={state.changeMind}
            onChange={(e) => dispatch({ type: 'setText', field: 'changeMind', value: e.currentTarget.value })}
            placeholder="For example: a higher base from A, or learning that B's team is being reorganised."
            rows={2}
            aria-label="What would change my mind"
          />
          <p className="memo-text-print">{state.changeMind}</p>
        </div>

        <footer className="memo-foot">
          <h4>Assumptions and limits</h4>
          <ul>
            {ASSUMPTIONS.map((a) => (
              <li key={a}>{a}</li>
            ))}
            {rows.flatMap((r) => r.results.base.warnings.map((w) => <li key={`${r.offer.id}-${w}`}>{r.name}: {w}</li>))}
          </ul>
        </footer>
      </article>
    </section>
  );
}

function MemoRow({ label, cells, strong }: { label: string; cells: string[]; strong?: boolean }) {
  return (
    <tr className={strong ? 'is-strong' : undefined}>
      <th scope="row">{label}</th>
      {cells.map((c, i) => (
        <td key={i}>{c}</td>
      ))}
    </tr>
  );
}

/* ───────────────────────── Negotiation emails ───────────────────────── */

export function Emails({ state, analysis }: Props) {
  const rows = analysis.rows;
  const [targetId, setTargetId] = useState(rows[0]?.offer.id ?? '');
  const [otherId, setOtherId] = useState(rows[1]?.offer.id ?? '');
  const [nameCompetitor, setNameCompetitor] = useState(false);
  const [openId, setOpenId] = useState('more-time');
  const [flash, setFlash] = useFlash();

  const target = rows.find((r) => r.offer.id === targetId) ?? rows[0];
  const other = rows.find((r) => r.offer.id === otherId && r.offer.id !== target?.offer.id) ?? rows.find((r) => r.offer.id !== target?.offer.id) ?? null;
  if (!target) return null;
  const templates = emailTemplates(target, other, { nameCompetitor, market: marketGap(target.offer, state.settings) });

  return (
    <Panel id="email-title" title="Negotiation emails" lead="Rewrite them in your own words, and check every figure before you send anything." bare>
      <div className="email-controls">
        <label>
          Writing to
          <select value={target.offer.id} onChange={(e) => setTargetId(e.currentTarget.value)}>
            {rows.map((r) => (
              <option key={r.offer.id} value={r.offer.id}>
                {r.letter}. {r.name}
              </option>
            ))}
          </select>
        </label>
        {rows.length > 1 ? (
          <label>
            Comparing with
            <select value={other?.offer.id ?? ''} onChange={(e) => setOtherId(e.currentTarget.value)}>
              {rows
                .filter((r) => r.offer.id !== target.offer.id)
                .map((r) => (
                  <option key={r.offer.id} value={r.offer.id}>
                    {r.letter}. {r.name}
                  </option>
                ))}
            </select>
          </label>
        ) : null}
        <label className="check">
          <input type="checkbox" checked={nameCompetitor} onChange={(e) => setNameCompetitor(e.currentTarget.checked)} />
          Name the other company
        </label>
      </div>
      <div className="emails">
        {templates.map((t) => {
          const open = openId === t.id;
          return (
            <div key={t.id} className={`email${open ? ' is-open' : ''}`}>
              <button type="button" className="email-head" aria-expanded={open} onClick={() => setOpenId(open ? '' : t.id)}>
                <span className="email-title">{t.title}</span>
                <span className="email-when">{t.when}</span>
              </button>
              {open ? (
                <div className="email-body">
                  <p className="email-subject">
                    <b>Subject:</b> {t.subject}
                  </p>
                  <pre>{t.body}</pre>
                  <div className="memo-actions">
                    <button
                      type="button"
                      className="button"
                      onClick={async () =>
                        setFlash((await copyText(`Subject: ${t.subject}\n\n${t.body}`)) ? 'Email copied' : 'Copy failed. Select the text instead.')
                      }
                    >
                      Copy email
                    </button>
                    <span className="flash" role="status">
                      {flash}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

/* ───────────────────────── Share link ───────────────────────── */

export function ShareLink({ state }: Pick<Props, 'state'>) {
  const [hideNames, setHideNames] = useState(true);
  const [flash, setFlash] = useFlash(6000);
  const [link, setLink] = useState('');
  const make = () => window.location.href.split('#')[0] + shareHash(state, state.lens, { hideNames });

  const copy = async () => {
    const url = make();
    const copied = await copyText(url);
    setLink(copied ? '' : url);
    setFlash(copied ? 'Link copied. Paste it to anyone you trust with the numbers.' : 'Copy failed. Select the link below instead.');
  };

  return (
    <Panel
      id="link-title"
      title="A link to this comparison"
      lead="They see the same answer and can try their own changes. The numbers sit inside the link and are not uploaded, so anyone who has the link can read them."
    >
      <div className="email-controls">
        <label className="check">
          <input
            type="checkbox"
            checked={hideNames}
            onChange={(e) => {
              setHideNames(e.currentTarget.checked);
              setLink('');
            }}
          />
          Hide company names
        </label>
      </div>
      <div className="memo-actions">
        <button type="button" className="button" onClick={copy}>
          Copy link
        </button>
        <span className="flash" role="status">
          {flash}
        </span>
      </div>
      {link ? <input className="share-url" type="text" readOnly value={link} aria-label="Link to this comparison" onFocus={(e) => e.currentTarget.select()} /> : null}
      <p className="formula">Pay, city, role and benefits are in the link. Dates, ratings, status, notes and your market figure are not.</p>
    </Panel>
  );
}

/* ───────────────────────── Share card ───────────────────────── */

export function ShareCard({ state, analysis }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hideNames, setHideNames] = useState(true);
  const [hideAmounts, setHideAmounts] = useState(false);
  const [flash, setFlash] = useFlash();
  const ranked = rank(analysis.rows, state.lens, state.period, state.scenario);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const colorIndex = new Map(analysis.rows.map((r) => [r.offer.id, r.slot]));
    const draw = () =>
      drawCard(canvas, { ranked, colorIndex, lens: state.lens, period: state.period, hideNames, hideAmounts, isSample: state.isSample });
    draw();
    // Redraw once the bundled fonts have loaded so the image uses them.
    void document.fonts?.ready.then(draw);
  });

  const toBlob = () =>
    new Promise<Blob | null>((resolve) => {
      const canvas = canvasRef.current;
      if (!canvas) resolve(null);
      else canvas.toBlob(resolve, 'image/png');
    });

  const save = async () => {
    const blob = await toBlob();
    if (blob) downloadBlob(blob, 'offer-focus-card.png');
    else setFlash('Could not create the image.');
  };

  const share = async () => {
    const blob = await toBlob();
    if (!blob) return setFlash('Could not create the image.');
    const file = new File([blob], 'offer-focus-card.png', { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'My offer comparison' });
        return;
      }
      if (navigator.clipboard && 'ClipboardItem' in window) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        return setFlash('Image copied');
      }
      setFlash('Sharing is not available here. Save the image instead.');
    } catch {
      setFlash('Nothing was shared.');
    }
  };

  return (
    <Panel
      id="share-title"
      title="A picture of the result"
      lead={`${LENS_LABEL[state.lens]}, ${PERIOD_LABEL[state.period].toLowerCase()}, as on the Answer screen. Drawn on your device.`}
    >
      <div className="email-controls">
        <label className="check">
          <input type="checkbox" checked={hideNames} onChange={(e) => setHideNames(e.currentTarget.checked)} />
          Hide company names
        </label>
        <label className="check">
          <input type="checkbox" checked={hideAmounts} onChange={(e) => setHideAmounts(e.currentTarget.checked)} />
          Hide dollar amounts (show percent gaps)
        </label>
      </div>
      <canvas
        ref={canvasRef}
        className="card-canvas"
        style={{ aspectRatio: `${CARD_WIDTH} / ${CARD_HEIGHT}` }}
        role="img"
        aria-label={`Results card: ${ranked.map((r, i) => `${i + 1}. ${hideNames ? `Offer ${r.row.letter}` : r.row.name}${hideAmounts ? '' : ` ${usd(r.value)}`}`).join('; ')}`}
      />
      <div className="memo-actions">
        <button type="button" className="button" onClick={save}>
          Save image
        </button>
        <button type="button" className="button is-quiet" onClick={share}>
          Share or copy image
        </button>
        <span className="flash" role="status">
          {flash}
        </span>
      </div>
    </Panel>
  );
}

function Stars({ row, factor, dispatch }: { row: Analysis['rows'][number]; factor: FactorKey; dispatch: Dispatch<Action> }) {
  const current = row.offer.ratings[factor];
  return (
    <div className={`stars offer-${row.slot}`} role="group" aria-label={`${FACTOR_LABEL[factor]} for ${row.name}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          aria-pressed={current === n}
          aria-label={`${n} out of 5${current === n ? ', selected. Press again to clear' : ''}`}
          className={n <= current ? 'is-on' : undefined}
          onClick={() =>
            dispatch({
              type: 'patchOffer',
              id: row.offer.id,
              patch: { ratings: { ...row.offer.ratings, [factor]: current === n ? 0 : n } },
            })
          }
        >
          {n}
        </button>
      ))}
    </div>
  );
}
