import { useEffect, useRef } from 'react';
import { METROS, RPP_DATA_YEAR } from '../data/metros';
import { SOURCES, TAX_SOURCES_READ } from '../data/taxRules';
import { PRICE_SOURCE, TAX_SOURCE } from '../engine/summary';
import type { SourceStatus } from '../data/taxRules';

const STATUS_LABEL: Record<SourceStatus, string> = {
  'official-2027': 'Official, 2027',
  'official-2026': 'Official, 2026',
  'latest-official': 'Official, latest available',
  unverified: 'Not confirmed',
};

/** The source and date of the tax figures (and, with `prices`, the price levels), with a link that opens the full list. */
export function SourceLine({ prices = false }: { prices?: boolean }) {
  return (
    <span className="source-line">
      {prices ? `${TAX_SOURCE} ${PRICE_SOURCE}` : TAX_SOURCE}{' '}
      <a href="#about/sources" aria-label={prices ? 'Sources for the tax figures and price levels' : 'Sources for the tax figures'}>
        Sources
      </a>
    </span>
  );
}

const GROUPS: readonly { title: string; keys: readonly string[] }[] = [
  { title: 'Federal', keys: ['federal', 'fica', 'limits'] },
  { title: 'Cost of living and metro list', keys: ['rpp', 'metros'] },
  { title: 'New York', keys: ['ny', 'nyc'] },
  { title: 'California', keys: ['ca'] },
  { title: 'Illinois', keys: ['il'] },
  { title: 'Texas, Florida and Tennessee', keys: ['tx', 'fl', 'tn'] },
  { title: 'Georgia', keys: ['ga'] },
  { title: 'District of Columbia', keys: ['dc'] },
  { title: 'Pennsylvania and Philadelphia', keys: ['pa', 'philadelphia'] },
  { title: 'Arizona', keys: ['az'] },
  { title: 'Massachusetts', keys: ['ma'] },
  { title: 'Michigan and Detroit', keys: ['mi', 'detroit'] },
  { title: 'Washington', keys: ['wa'] },
  { title: 'Minnesota', keys: ['mn'] },
  { title: 'Colorado and Denver', keys: ['co', 'denver'] },
  { title: 'North Carolina', keys: ['nc'] },
  { title: 'Maryland and Baltimore', keys: ['md', 'baltimore'] },
  { title: 'Missouri and St. Louis', keys: ['mo', 'stlouis'] },
  { title: 'Oregon and Portland', keys: ['or', 'portland'] },
];

export function About({ sources }: { sources: boolean }) {
  const list = useRef<HTMLDetailsElement>(null);
  // "Sources" links land on the open list, with keyboard focus on it.
  useEffect(() => {
    if (!sources || !list.current) return;
    list.current.open = true;
    list.current.scrollIntoView({ block: 'start' });
    list.current.querySelector('summary')?.focus({ preventScroll: true });
  }, [sources]);
  return (
    <div className="about">
      <h1 tabIndex={-1}>How this works, and what it leaves out</h1>

      <div className="about-grid">
        <div>
          <h2>Your data stays here</h2>
          <ul>
            <li>Your offers are saved only in this browser, so they are here when you come back. They are never sent: there is no account, no server and no analytics.</li>
            <li>A share link holds the numbers inside the link itself. Nothing is uploaded, and it exists only if you make one.</li>
            <li>"Clear my data" on My offers deletes them. So does clearing this site's data in your browser. A private window forgets them when it closes.</li>
            <li>Anyone who uses this browser can open them. On a shared computer, clear them when you are done.</li>
            <li>
              The page ships with a security policy that blocks it from contacting any server. You can check: open your browser's developer tools, go to the
              Network tab and use the app.
            </li>
            <li>"Save to file" writes a copy to your own device. "Open file" adds it back, here or in another browser.</li>
          </ul>
        </div>
        <div>
          <h2>What the model assumes</h2>
          <ul>
            <li>Single filer, standard deduction, wage income only, no dependents.</li>
            <li>You live and work in the city you pick, not a suburb in another state.</li>
            <li>2027 federal tax rules and 2026 state and city rules for all four years. Year 1 is your first 12 months.</li>
            <li>Bonus paid at target. Sellable stock is taxed as pay when it vests.</li>
            <li>Stock you cannot sell is shown as paper value and left out of after-tax pay.</li>
          </ul>
        </div>
        <div>
          <h2>What it does not cover</h2>
          <ul>
            <li>Joint or head-of-household returns, itemized deductions, other income.</li>
            <li>Tax you might get back on a bonus you repay, and stock you give up by leaving early.</li>
            <li>Option taxes in detail (ISO, AMT), investors paid back first at a sale (liquidation preferences), or the chance a startup fails. The startup what-if is three examples, not a forecast.</li>
            <li>Your own 401(k) and HSA contributions. State and city tax on a pre-tax commuter benefit (only federal tax is lowered). Rent, commute, hours and market pay are only your own figures.</li>
            <li>This is an estimate for comparing offers. It is not tax or financial advice.</li>
          </ul>
        </div>
      </div>

      <details className="sources" ref={list}>
        <summary>Sources for every tax figure and price level</summary>
        <p>
          Tax figures were read from the official documents below on {TAX_SOURCES_READ}. Each one is marked with how sure we
          are. Price levels are Bureau of Economic Analysis Regional Price Parities for {RPP_DATA_YEAR}.
        </p>
        {GROUPS.map((group) => (
          <div key={group.title} className="source-group">
            <h3>{group.title}</h3>
            <ul>
              {group.keys.flatMap((key) =>
                (SOURCES[key] ?? []).map((s) => (
                  <li key={`${key}-${s.url}-${s.label}`}>
                    <a href={s.url} target="_blank" rel="noreferrer noopener">
                      {s.label}
                    </a>
                    <span className={`status status-${s.status}`}>{STATUS_LABEL[s.status]}</span>
                    {s.note ? <span className="source-note">{s.note}</span> : null}
                  </li>
                )),
              )}
            </ul>
          </div>
        ))}
      </details>

      <details className="sources">
        <summary>Price levels for all {METROS.length} metro areas</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Metro area</th>
                <th scope="col">All items</th>
                <th scope="col">Housing</th>
              </tr>
            </thead>
            <tbody>
              {[...METROS]
                .sort((a, b) => b.rpp - a.rpp)
                .map((m) => (
                  <tr key={m.id}>
                    <th scope="row">{m.msa}</th>
                    <td>{m.rpp.toFixed(1)}</td>
                    <td>{m.rppHousing.toFixed(1)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <p className="field-hint">
          100 is the US average. Offer Focus uses the "all items" figure. Housing is shown because rent is where cities differ
          most.
        </p>
      </details>
    </div>
  );
}
