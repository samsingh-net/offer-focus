import type { OfferName } from './engine/handoff';
import { isKnownMetro } from './data/metros';
import { sampleOffers } from './data/samples';
import { DEFAULT_SETTINGS, MAX_OFFERS, blankEquity, blankOffer } from './engine/defaults';
import { parseIsoDate } from './engine/format';
import type { LensKey, PeriodKey } from './engine/summary';
import type { Equity, Offer, ScenarioKey, Settings } from './engine/types';

/**
 * App state, and the one format offers are kept in. The same format is used for "Save to file" and
 * for the copy in this browser (see storage.ts). Nothing here is ever sent anywhere.
 */

export type Status = 'considering' | 'accepted' | 'declined';
export const STATUSES: readonly Status[] = ['considering', 'accepted', 'declined'];

/** What is kept: everything the person typed or chose about their offers. */
export interface Kept {
  /** As many as you like, in the order you added them. */
  offers: Offer[];
  /** The up to MAX_OFFERS offers being compared, by id. The position is the offer's letter and colour. */
  compare: (string | null)[];
  /** Optional: an offer with no entry has no status. */
  status: Record<string, Status>;
  settings: Settings;
  decision: string;
  changeMind: string;
}

export interface AppState extends Kept {
  /** True while the fictional demo offers are showing. */
  isSample: boolean;
  /** True while showing a comparison someone else sent in a link. It is never saved, and your own offers wait untouched. */
  shared: boolean;
  /** With `shared`: the link holds our fictional sample, not anyone's real offers. */
  sharedSample?: boolean;
  lens: LensKey;
  period: PeriodKey;
  scenario: ScenarioKey;
  /** True once the person has typed anything. */
  touched: boolean;
  /** The offer "What should I ask for?" opens on, when it is reached from that offer's letter. Not saved. */
  askAbout?: string;
  /** The last offer removed, so it can be put back. */
  removed: { offer: Offer; index: number; slot: number; status: Status | null } | null;
}

export type Action =
  | { type: 'addOffer'; id: string }
  | { type: 'removeOffer'; id: string }
  | { type: 'undoRemove' }
  | { type: 'duplicateOffer'; id: string; copyId: string }
  | { type: 'addSamples' }
  | { type: 'dropSamples' }
  | { type: 'toggleCompare'; id: string }
  | { type: 'setStatus'; id: string; status: Status | 'none' }
  | { type: 'patchOffer'; id: string; patch: Partial<Offer> }
  | { type: 'patchEquity'; id: string; patch: Partial<Equity> }
  | { type: 'patchSettings'; patch: Partial<Settings> }
  | { type: 'askAbout'; id?: string }
  | { type: 'setLens'; lens: LensKey }
  | { type: 'setPeriod'; period: PeriodKey }
  | { type: 'setScenario'; scenario: ScenarioKey }
  | { type: 'setText'; field: 'decision' | 'changeMind'; value: string }
  | { type: 'replace'; state: AppState }
  | { type: 'clear' };

let counter = 0;
export const newId = () => `offer-${Date.now().toString(36)}-${(counter++).toString(36)}`;

const noPicks = (): (string | null)[] => Array.from({ length: MAX_OFFERS }, () => null);
const firstPicks = (ids: string[]) => noPicks().map((_, i) => ids[i] ?? null);
/** Pick an offer if there is room; the others keep their places. */
const pick = (compare: (string | null)[], id: string) => {
  const free = compare.indexOf(null);
  return free < 0 || compare.includes(id) ? compare : compare.map((c, i) => (i === free ? id : c));
};
const unpick = (compare: (string | null)[], id: string) => compare.map((c) => (c === id ? null : c));

export function initialState(): AppState {
  const offers = sampleOffers();
  return {
    offers,
    compare: firstPicks(offers.map((o) => o.id)),
    status: {},
    settings: DEFAULT_SETTINGS,
    isSample: true,
    shared: false,
    lens: 'power',
    period: 'avg',
    scenario: 'base',
    decision: '',
    changeMind: '',
    touched: false,
    removed: null,
  };
}

/** The offers being compared, in slot order; null is an empty slot. */
export function compared(state: Kept): (Offer | null)[] {
  return state.compare.map((id) => state.offers.find((o) => o.id === id) ?? null);
}

/** An offer's contents without its id, to tell whether two offers are the same. */
const print = (o: Offer): string =>
  JSON.stringify({ ...blankOffer(''), ...o, id: '', equity: { ...blankEquity(), ...o.equity } });

export const isBlankOffer = (o: Offer): boolean => print(o) === print(blankOffer(''));

const noRatings = { scope: 0, brand: 0, learning: 0, exit: 0 };
const madeUp = new Set(sampleOffers().map((o) => print({ ...o, ratings: noRatings })));
/** One of the fictional sample offers, still as we wrote it (rating it does not make it real). */
export const isMadeUp = (o: Offer): boolean => madeUp.has(print({ ...o, ratings: noRatings }));

/** Your own list to add to: the sample, and any form nobody typed in, make way. */
function ownList(state: AppState): AppState {
  if (state.isSample) return { ...state, offers: [], compare: noPicks(), status: {}, decision: '', changeMind: '', isSample: false, removed: null };
  const blank = state.offers.filter(isBlankOffer).map((o) => o.id);
  return blank.reduce((s, id) => without(s, id), state);
}

function without(state: AppState, id: string): AppState {
  const { [id]: _gone, ...status } = state.status;
  return { ...state, offers: state.offers.filter((o) => o.id !== id), compare: unpick(state.compare, id), status };
}

const freeId = (id: string, taken: Offer[]): string => {
  let out = id;
  for (let n = 2; taken.some((o) => o.id === out); n += 1) out = `${id}-${n}`;
  return out;
};

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'addOffer': {
      const mine = state.isSample ? ownList(state) : state;
      return { ...mine, offers: [...mine.offers, blankOffer(action.id)], compare: pick(mine.compare, action.id), touched: true };
    }
    case 'removeOffer': {
      const index = state.offers.findIndex((o) => o.id === action.id);
      if (index < 0) return state;
      const removed = {
        offer: state.offers[index]!,
        index,
        slot: state.compare.indexOf(action.id),
        status: state.status[action.id] ?? null,
      };
      return { ...without(state, action.id), removed };
    }
    case 'undoRemove': {
      if (!state.removed) return state;
      // Already back, from a file or "Add made-up offers": a second copy would share its id.
      if (state.offers.some((o) => o.id === state.removed!.offer.id)) return { ...state, removed: null };
      const { offer, index, slot, status } = state.removed;
      return {
        ...state,
        offers: [...state.offers.slice(0, index), offer, ...state.offers.slice(index)],
        compare: slot >= 0 && state.compare[slot] === null ? state.compare.map((c, i) => (i === slot ? offer.id : c)) : state.compare,
        status: status ? { ...state.status, [offer.id]: status } : state.status,
        removed: null,
      };
    }
    case 'duplicateOffer': {
      const at = state.offers.findIndex((o) => o.id === action.id);
      const source = state.offers[at];
      if (!source) return state;
      const copy: Offer = {
        ...source,
        id: action.copyId,
        company: source.company ? `${source.company} (copy)` : '',
        equity: { ...source.equity, yearPercents: source.equity.yearPercents ? [...source.equity.yearPercents] : null },
        ratings: { ...source.ratings },
      };
      return {
        ...state,
        offers: [...state.offers.slice(0, at + 1), copy, ...state.offers.slice(at + 1)],
        compare: pick(state.compare, copy.id),
        touched: true,
        isSample: false,
      };
    }
    case 'addSamples': {
      let next = ownList(state);
      for (const sample of sampleOffers()) {
        if (next.offers.some((o) => isMadeUp(o) && o.company === sample.company)) continue;
        const offer = { ...sample, id: freeId(sample.id, next.offers) };
        next = { ...next, offers: [...next.offers, offer], compare: pick(next.compare, offer.id) };
      }
      // Nothing of your own in the list: this is the plain sample again.
      return next.offers.every(isMadeUp) ? { ...initialState(), settings: state.settings, lens: state.lens, period: state.period } : next;
    }
    case 'dropSamples':
      return state.offers.filter(isMadeUp).reduce<AppState>((s, o) => without(s, o.id), { ...state, isSample: false });
    case 'toggleCompare': {
      if (state.compare.includes(action.id)) return { ...state, compare: unpick(state.compare, action.id) };
      const compare = pick(state.compare, action.id);
      return compare === state.compare ? state : { ...state, compare };
    }
    case 'setStatus': {
      const { [action.id]: _old, ...status } = state.status;
      return {
        ...state,
        status: action.status === 'none' ? status : { ...status, [action.id]: action.status },
        // A declined offer is set aside, not deleted: it stays in the list and can be picked again.
        compare: action.status === 'declined' ? unpick(state.compare, action.id) : state.compare,
      };
    }
    case 'askAbout': {
      if (action.id === state.askAbout) return state;
      const { askAbout: _old, ...rest } = state;
      return action.id ? { ...rest, askAbout: action.id } : rest;
    }
    case 'patchOffer':
      return {
        ...state,
        touched: true,
        // Ratings can be tried on the sample; any other edit means these are now your own numbers.
        isSample: state.isSample && Object.keys(action.patch).every((k) => k === 'ratings'),
        offers: state.offers.map((o) => (o.id === action.id ? { ...o, ...action.patch } : o)),
      };
    case 'patchEquity':
      return {
        ...state,
        touched: true,
        isSample: false,
        offers: state.offers.map((o) =>
          o.id === action.id ? { ...o, equity: { ...o.equity, ...action.patch } } : o,
        ),
      };
    case 'patchSettings':
      return { ...state, touched: true, settings: { ...state.settings, ...action.patch } };
    case 'setLens':
      return { ...state, lens: action.lens };
    case 'setPeriod':
      return { ...state, period: action.period };
    case 'setScenario':
      return { ...state, scenario: action.scenario };
    case 'setText':
      return { ...state, touched: true, [action.field]: action.value };
    case 'replace':
      return action.state;
    case 'clear':
      return initialState();
  }
}

/** The state after opening the copy kept in this browser. */
export function fromKept(kept: Kept, view: Pick<AppState, 'lens' | 'period' | 'scenario'> = initialState()): AppState {
  const { lens, period, scenario } = view;
  return { ...initialState(), lens, period, scenario, ...kept, isSample: false, touched: true };
}

/** Offer names handed over in the address (see engine/handoff.ts) join your list: names only, no pay. */
export function withNames(state: AppState, names: OfferName[]): AppState {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  return names.reduce<AppState>((s, n) => {
    if (s.offers.some((o) => same(o.company, n.company) && same(o.role, n.role))) return s;
    const o = blankOffer(newId(), n.company);
    return { ...s, offers: [...s.offers, { ...o, role: n.role, metroId: n.metroId || o.metroId }], compare: pick(s.compare, o.id), touched: true };
  }, ownList(state));
}

/** Opening a file adds its offers to your list. It never replaces anything you typed. */
export function mergeFile(state: AppState, file: Kept): { state: AppState; added: number; already: number } {
  const mine = ownList(state);
  if (mine.offers.length === 0) {
    return { state: { ...mine, ...file, touched: true }, added: file.offers.length, already: 0 };
  }
  const known = new Set(mine.offers.map(print));
  let next = mine;
  let added = 0;
  for (const offer of file.offers) {
    if (known.has(print(offer))) continue;
    const id = freeId(offer.id, next.offers);
    const status = file.status[offer.id];
    next = {
      ...next,
      offers: [...next.offers, { ...offer, id }],
      compare: file.compare.includes(offer.id) ? pick(next.compare, id) : next.compare,
      status: status ? { ...next.status, [id]: status } : next.status,
    };
    added += 1;
  }
  return {
    state: { ...next, decision: mine.decision || file.decision, changeMind: mine.changeMind || file.changeMind, touched: true },
    added,
    already: file.offers.length - added,
  };
}

/* ───────────── The one format: this browser, and Save to file ───────────── */

export interface SavedFile {
  app: 'offer-focus';
  /** 1: offers and settings. 2 (2026-12-22): every offer, its compare slot and status, and the memo notes. */
  version: 2;
  offers: (Offer & { slot: number | null; status: Status | null })[];
  settings: Settings;
  decision: string;
  changeMind: string;
}

export function toSavedFile(state: Kept): SavedFile {
  return {
    app: 'offer-focus',
    version: 2,
    offers: state.offers.map((o) => {
      const slot = state.compare.indexOf(o.id);
      return { ...o, slot: slot < 0 ? null : slot, status: state.status[o.id] ?? null };
    }),
    settings: state.settings,
    decision: state.decision,
    changeMind: state.changeMind,
  };
}

/** More than anyone has; it only stops a damaged file from freezing the tab. */
const MAX_IN_FILE = 200;

/** A finite number within sane bounds, so a damaged file cannot produce Infinity. */
const num = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(1e9, Math.max(-1e9, value)) : fallback;
const amount = (value: unknown): number => Math.max(0, num(value));
const text = (value: unknown, max = 200): string => (typeof value === 'string' ? value.slice(0, max) : '');
const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/**
 * Read a saved file defensively: anything missing or of the wrong type falls
 * back to a safe default, so a damaged or hand-edited file cannot break the app.
 */
export function parseSavedFile(raw: string): Kept | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const file = data as Record<string, unknown>;
  if (file.app !== 'offer-focus' || !Array.isArray(file.offers)) return null;

  const offers: Offer[] = [];
  const status: Record<string, Status> = {};
  const compare = noPicks();
  let hasSlots = false;
  for (const item of file.offers.slice(0, MAX_IN_FILE)) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const e = (o.equity && typeof o.equity === 'object' ? o.equity : {}) as Record<string, unknown>;
    const r = (o.ratings && typeof o.ratings === 'object' ? o.ratings : {}) as Record<string, unknown>;
    const known = typeof o.id === 'string' && /^(offer|sample)-[a-z0-9-]{1,60}$/.test(o.id) && !offers.some((x) => x.id === o.id);
    const base = blankOffer(known ? (o.id as string) : newId());
    const eq = blankEquity();
    const percents = Array.isArray(e.yearPercents) ? e.yearPercents.map((p) => num(p)).slice(0, 6) : null;
    const rating = (v: unknown) => Math.min(5, Math.max(0, Math.round(num(v))));
    offers.push({
      ...base,
      company: text(o.company, 80).replace(/[\r\n]+/g, ' '),
      role: text(o.role, 80).replace(/[\r\n]+/g, ' '),
      metroId: typeof o.metroId === 'string' && isKnownMetro(o.metroId) ? o.metroId : base.metroId,
      startDate: parseIsoDate(text(o.startDate)) !== null ? text(o.startDate) : '',
      deadline: parseIsoDate(text(o.deadline)) !== null ? text(o.deadline) : '',
      base: amount(o.base),
      raisePct: Math.min(100, Math.max(-100, num(o.raisePct))),
      bonusPct: Math.min(500, amount(o.bonusPct)),
      signOn: amount(o.signOn),
      signOnYear2: amount(o.signOnYear2),
      relocation: amount(o.relocation),
      equity: {
        kind: oneOf(e.kind, ['none', 'rsu', 'options'] as const, 'none'),
        liquid: e.liquid !== false,
        grantValue: amount(e.grantValue),
        optionCount: amount(e.optionCount),
        strikePrice: amount(e.strikePrice),
        sharePrice: amount(e.sharePrice),
        vestYears: Math.min(6, Math.max(1, Math.round(num(e.vestYears, eq.vestYears)))),
        cliffMonths: Math.min(72, Math.max(0, Math.round(num(e.cliffMonths, eq.cliffMonths)))),
        frequency: oneOf(e.frequency, ['monthly', 'quarterly', 'semiannual', 'annual'] as const, 'quarterly'),
        yearPercents: percents,
        refresherValue: amount(e.refresherValue),
        refresherVestYears: Math.min(6, Math.max(1, Math.round(num(e.refresherVestYears, 4)))),
      },
      matchRatePct: Math.min(500, amount(o.matchRatePct)),
      matchLimitPct: Math.min(100, amount(o.matchLimitPct)),
      healthPremiumMonthly: amount(o.healthPremiumMonthly),
      esppDiscountPct: Math.min(50, amount(o.esppDiscountPct)),
      esppContributionPct: Math.min(50, amount(o.esppContributionPct)),
      otherBenefitsAnnual: amount(o.otherBenefitsAnnual),
      employerHsaAnnual: Math.min(100_000, amount(o.employerHsaAnnual)),
      commuterPretaxMonthly: Math.min(10_000, amount(o.commuterPretaxMonthly)),
      ptoDays: Math.min(365, amount(o.ptoDays)),
      // Added 2026-12-15: older files get 0 holidays and a 40-hour week.
      paidHolidays: Math.min(60, amount(o.paidHolidays)),
      hoursPerWeek: Math.min(120, num(o.hoursPerWeek, base.hoursPerWeek) > 0 ? num(o.hoursPerWeek, base.hoursPerWeek) : 0),
      workMode: oneOf(o.workMode, ['onsite', 'hybrid', 'remote'] as const, 'hybrid'),
      // Fields added 2026-12-14: older files lack them and get the blank-offer defaults.
      repayMonths: Math.min(60, Math.round(amount(o.repayMonths))),
      repayMode: oneOf(o.repayMode, ['prorated', 'full'] as const, 'prorated'),
      relocationRepays: o.relocationRepays !== false,
      matchVesting: oneOf(o.matchVesting, ['immediate', 'cliff', 'graded'] as const, 'immediate'),
      matchVestYears: Math.min(10, Math.max(1, Math.round(num(o.matchVestYears, base.matchVestYears)))),
      rentMonthly: Math.min(100_000, amount(o.rentMonthly)),
      commuteCostMonthly: Math.min(10_000, amount(o.commuteCostMonthly)),
      commuteMinutesDaily: Math.min(600, amount(o.commuteMinutesDaily)),
      officeDaysPerWeek: Math.min(7, Math.max(0, Math.round(num(o.officeDaysPerWeek, base.officeDaysPerWeek)))),
      marketBase: Math.min(10_000_000, amount(o.marketBase)),
      marketSource: text(o.marketSource, 120).replace(/[\r\n]+/g, ' '),
      exitRounds: Math.min(6, Math.max(0, Math.round(num(o.exitRounds, base.exitRounds)))),
      exitDilutionPct: Math.min(90, Math.max(0, num(o.exitDilutionPct, base.exitDilutionPct))),
      exitYears: Math.min(15, Math.max(1, Math.round(num(o.exitYears, base.exitYears)))),
      ratings: { scope: rating(r.scope), brand: rating(r.brand), learning: rating(r.learning), exit: rating(r.exit) },
    });
    if (STATUSES.includes(o.status as Status)) status[base.id] = o.status as Status;
    if ('slot' in o) hasSlots = true;
    if (typeof o.slot === 'number' && compare[o.slot] === null) compare[o.slot] = base.id;
  }
  if (offers.length === 0) return null;

  const s = (file.settings && typeof file.settings === 'object' ? file.settings : {}) as Record<string, unknown>;
  const g = (s.scenarioGrowthPct && typeof s.scenarioGrowthPct === 'object' ? s.scenarioGrowthPct : {}) as Record<string, unknown>;
  const w = (s.weights && typeof s.weights === 'object' ? s.weights : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  const settings: Settings = {
    scenarioGrowthPct: {
      down: Math.min(300, Math.max(-100, num(g.down, d.scenarioGrowthPct.down))),
      base: Math.min(300, Math.max(-100, num(g.base, d.scenarioGrowthPct.base))),
      up: Math.min(300, Math.max(-100, num(g.up, d.scenarioGrowthPct.up))),
    },
    weights: {
      scope: Math.max(0, num(w.scope, d.weights.scope)),
      brand: Math.max(0, num(w.brand, d.weights.brand)),
      learning: Math.max(0, num(w.learning, d.weights.learning)),
      exit: Math.max(0, num(w.exit, d.weights.exit)),
    },
    livingBudget: Math.max(0, num(s.livingBudget, d.livingBudget)),
  };
  return {
    offers,
    // Files from before the offer list (version 1) hold at most four offers, all compared.
    compare: hasSlots ? compare : firstPicks(offers.map((o) => o.id)),
    status,
    settings,
    decision: text(file.decision, 20_000),
    changeMind: text(file.changeMind, 20_000),
  };
}
