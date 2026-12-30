import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { LensKey, PeriodKey, Row } from '../engine/summary';

/** Small pieces shared by the screens. */

export const letterOf = (slot: number): string => String.fromCharCode(65 + slot);

export function useNarrow(query = '(max-width: 619px)'): boolean {
  const [narrow, setNarrow] = useState(() => typeof matchMedia === 'function' && matchMedia(query).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const q = matchMedia(query);
    const on = () => setNarrow(q.matches);
    on();
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, [query]);
  return narrow;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function useFlash(ms = 2500): [string, (message: string) => void] {
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), ms);
    return () => clearTimeout(t);
  }, [message, ms]);
  return [message, setMessage];
}

/** Today in your own time zone (toISOString would give the UTC date, a day ahead on a US evening). */
export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** What the figures on a screen measure, in words. */
export const MEASURED: Record<LensKey, string> = {
  paper: 'On paper',
  afterTax: 'After tax',
  power: 'After tax and cost of living',
  left: 'Left over after your spending',
};
export const PER: Record<PeriodKey, string> = { avg: '4-year average', y1: 'year 1', y2: 'year 2', y3: 'year 3', y4: 'year 4' };

export function Chevron() {
  return (
    <svg className="chevron" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
      <path d="M4 1.5 8.5 6 4 10.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function OfferName({ row }: { row: Row }) {
  return (
    <>
      <span className="chip" aria-hidden="true">
        {row.letter}
      </span>
      {row.name}
    </>
  );
}

/** A block on a detail screen. `more` keeps it closed until it is tapped. */
export function Panel({ id, title, lead, more, bare, children }: { id: string; title: string; lead?: ReactNode; more?: boolean; bare?: boolean; children: ReactNode }) {
  if (more) {
    return (
      <details className="panel is-more">
        <summary>
          <h2 id={id}>{title}</h2>
          <Chevron />
        </summary>
        <div className="panel-body">
          {lead ? <p className="panel-lead">{lead}</p> : null}
          {children}
        </div>
      </details>
    );
  }
  return (
    <section className="panel" aria-labelledby={id}>
      {/* `bare`: the screen's own heading already asks this question. */}
      <h2 id={id} className={bare ? 'visually-hidden' : undefined}>
        {title}
      </h2>
      {lead ? <p className="panel-lead">{lead}</p> : null}
      {children}
    </section>
  );
}

/** Rows that ask a question, show the short answer, and open the detail. */
export function Questions({ items }: { items: { href: string; question: string; answer: string }[] }) {
  return (
    <ul className="questions" role="list">
      {items.map((q) => (
        <li key={q.href}>
          <a href={q.href}>
            <span>
              <span className="question">{q.question}</span>
              <span className="question-answer">{q.answer}</span>
            </span>
            <Chevron />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** A detail screen: the way back, the question, the short answer, then the detail. */
export function Frame({ back, backLabel, title, answer, measured, children }: { back: string; backLabel: string; title: string; answer?: ReactNode; measured?: string; children: ReactNode }) {
  return (
    <div className="frame">
      <header className="frame-head no-print">
        <a className="back" href={back}>
          <Chevron />
          {backLabel}
        </a>
        <h1 tabIndex={-1}>{title}</h1>
        {answer ? <p className="frame-answer">{answer}</p> : null}
        {measured ? <p className="frame-measured">{measured}</p> : null}
      </header>
      {children}
    </div>
  );
}
