// Token Radar's model, radar-3: size-aware comparables, validated held-out.
//
// One sealed snapshot in, one ranked board out. The board covers every slug in the
// snapshot's watchlist (the floor, never the ceiling) and adds the pre-token
// protocols below the floor that the watchlist's own rule would admit: no token,
// not a wrapped, staked or bridged product of one that trades, not an exchange,
// not a versioned pool. The starter's early radar let wrapped and staked products
// in (WBTC, Binance staked ETH, bridge tokens); this one applies the rule in full,
// so a row on the board is a protocol that could still launch a token of its own.
//
// Implied value is priced off the market that already trades, from the snapshot
// alone. Market cap does not scale one-for-one with TVL: across the live-token
// comparables, log market cap rises with log TVL at a pooled within-category
// slope of about 0.67, so a flat mcap/TVL multiple overvalues big protocols and
// undervalues small ones. Radar-3 therefore fits, per category, a log-log line
// with that one shared slope: each category gets an intercept (its multiple at
// $100M of TVL), shrunk toward the global intercept by n/(n+3) so a category
// with one comparable cannot set an extreme multiple. A row's multiple is the
// category multiple at $100M, scaled by (TVL/$100M)^(slope-1). Confidence is
// high with five or more comparables, medium with three or four, low below
// that. No protocol name is ever special-cased; the same function scores
// every row.
//
// The model is validated on the snapshot itself, held out: every live-token
// comparable is predicted by the same formula fitted without it
// (leave-one-out), and the board publishes the result — median absolute
// percentage error, the share predicted within a factor of two, rank
// correlation, and the residual spread that becomes each row's implied-value
// interval. The interval, not the point estimate, is the honest number.
//
//   slope        = pooled within-category d(log mcap)/d(log TVL)  (~0.67 here)
//   multiple_ref = category multiple at $100M TVL, intercept shrunk n/(n+3)
//   multiple     = multiple_ref x (TVL / $100M)^(slope - 1)
//   growth       = clamp(change_7d, -60, 120) per cent
//   growthMult   = 1 + (growth / 100) x 0.5, rounded to 4 decimals
//   maturity     = 0.6 + min(age_days, 1095) / 1095 x 0.4   (age unknown: 365), rounded to 4 decimals
//   implied      = max(1, round(tvl_usd x multiple x growthMult x maturity))
//                  with the multiple and both multipliers rounded to 4 decimals first,
//                  so the dashboard's shown working reproduces the stored value exactly
//
// The dashboard shows the working for every row: the multiple, how many live
// protocols set it, the three multipliers, the held-out interval around the
// value, and what farming the row costs over 90 days. An implied value is an
// estimate from public figures, never a price and never a prediction that a
// token launches.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  min_category_comps: number;
  high_confidence_comps: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
  min_category_comps: 3,
  high_confidence_comps: 5,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-3';

/** The TVL a category multiple is quoted at; a row's multiple scales from here by size. */
export const REF_TVL_USD = 100_000_000;

/** Category intercepts shrink toward the global one with weight n/(n+SHRINK_K). */
export const SHRINK_K = 3;

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 25;

/** How many comparables a detail view lists for a row's category. */
export const COMP_ROWS = 5;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  tier: 'watchlist' | 'early';
  age_days: number | null;
  implied_value_usd: number;
  /** Held-out interval around the implied value, from leave-one-out residuals. */
  implied_low_usd: number;
  implied_high_usd: number;
  /** Capital one farm position ties up, and the all-in 90-day cost of farming the row. */
  farm_capital_usd: number;
  farm_cost_90d_usd: number;
  model: {
    multiple: number;
    /** The category multiple at the $100M reference TVL, before the size scaling. */
    multiple_ref: number;
    comp_count: number;
    comp_source: 'category' | 'global';
    confidence: 'high' | 'medium' | 'low';
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** One live comparable behind a multiple: name, market cap, TVL, and the ratio. */
export interface CompRow {
  name: string;
  mcap_usd: number;
  tvl_usd: number;
  ratio: number;
}

/** The dashboard's compact view of one row, with its comparables beside it. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  tier: 'watchlist' | 'early';
  age_days: number | null;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  farm_capital_usd: number;
  farm_cost_90d_usd: number;
  multiple: number;
  multiple_ref: number;
  comp_count: number;
  comp_source: 'category' | 'global';
  confidence: 'high' | 'medium' | 'low';
  growth_multiplier: number;
  maturity_multiplier: number;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Held-out validation: leave-one-out predictions of the live comparables' own market caps. */
export interface Validation {
  method: string;
  n: number;
  median_ape: number;
  within_2x: number;
  within_3x: number;
  spearman: number;
  top_quartile_hit_rate: number;
  /** Actual/predicted residual factors: a row's interval is implied x [p25, p75]. */
  residual_p25: number;
  residual_p50: number;
  residual_p75: number;
}

/** The snapshot accounted for: every protocol lands in exactly one bucket. */
export interface Accounting {
  total: number;
  pre_token: number;
  live_token: number;
  comparables_used: number;
  watchlist: number;
  board_rows: number;
  early_rows: number;
  excluded_pre_token: number;
}

/** Everything the dashboard needs: the board, the live set, the comps, and the model. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  /** Pooled within-category d(log mcap)/d(log TVL) slope the multiples scale by. */
  slope: number;
  ref_tvl_usd: number;
  global_multiple: number;
  validation: Validation;
  accounting: Accounting;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
  comps: Record<string, CompRow[]>;
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

export const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** The median of a sorted array, or null when it is empty. */
function medianOf(sorted: number[]): number | null {
  if (sorted.length === 0) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** A percentile of a sorted array (nearest-rank), or null when it is empty. */
function percentileOf(sorted: number[], q: number): number | null {
  if (sorted.length === 0) return null;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * sorted.length)))]!;
}

/** The live-token comparables: non-CEX protocols with a recorded market cap and TVL. */
export function comparables(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter(
    (p) => !isPreToken(p) && p.category !== 'CEX' && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0,
  );
}

/**
 * The comparables table: one pooled log-log slope, a global intercept, and a
 * shrunk intercept per category. An intercept is log(multiple at REF_TVL_USD)
 * plus slope x log(REF_TVL_USD), so exp(intercept - slope x log(REF)) is the
 * category's multiple at the reference size.
 */
export interface CompsTable {
  byCategory: Map<string, { intercept: number; count: number }>;
  globalIntercept: number;
  slope: number;
  liveCount: number;
}

export function buildComps(snapshot: Snapshot): CompsTable {
  const live = comparables(snapshot);
  const byCategory = new Map<string, SnapshotProtocol[]>();
  for (const p of live) {
    const list = byCategory.get(p.category ?? 'Other') ?? [];
    list.push(p);
    byCategory.set(p.category ?? 'Other', list);
  }
  // Pooled within-category slope of log mcap on log TVL: demean each category
  // first, so the slope is how size prices inside a category, not which
  // categories happen to hold the big protocols.
  let num = 0;
  let den = 0;
  for (const list of byCategory.values()) {
    if (list.length < 2) continue;
    const xs = list.map((p) => Math.log(p.tvl_usd));
    const ys = list.map((p) => Math.log(p.mcap_usd!));
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = ys.reduce((a, b) => a + b, 0) / ys.length;
    for (let i = 0; i < list.length; i++) {
      num += (xs[i]! - mx) * (ys[i]! - my);
      den += (xs[i]! - mx) ** 2;
    }
  }
  const slope = den > 0 ? num / den : 1;
  const interceptOf = (list: SnapshotProtocol[]): number =>
    list.reduce((s, p) => s + (Math.log(p.mcap_usd!) - slope * Math.log(p.tvl_usd)), 0) / list.length;
  const globalIntercept = live.length > 0 ? interceptOf(live) : Math.log(0.25) - (slope - 1) * Math.log(REF_TVL_USD);
  const shrunk = new Map<string, { intercept: number; count: number }>();
  for (const [cat, list] of byCategory) {
    const w = list.length / (list.length + SHRINK_K);
    shrunk.set(cat, { intercept: w * interceptOf(list) + (1 - w) * globalIntercept, count: list.length });
  }
  return { byCategory: shrunk, globalIntercept, slope, liveCount: live.length };
}

/** A category's multiple at the reference TVL, from its (shrunk) intercept. */
export function multipleAtRef(intercept: number, slope: number): number {
  // Predicted mcap at REF is exp(intercept + slope x log REF); the multiple is that over REF.
  return Math.exp(intercept + (slope - 1) * Math.log(REF_TVL_USD));
}

/**
 * A row's multiple: its category's multiple at $100M of TVL, scaled by size —
 * (TVL/$100M)^(slope-1) — because market cap grows slower than TVL. A category
 * with no comparables at all uses the global intercept.
 */
export function multipleFor(
  category: string | null,
  tvlUsd: number,
  comps: CompsTable,
  model: ModelConstants = MODEL,
): { multiple: number; multipleRef: number; compCount: number; source: 'category' | 'global'; confidence: 'high' | 'medium' | 'low' } {
  const entry = category === null ? undefined : comps.byCategory.get(category);
  const intercept = entry !== undefined ? entry.intercept : comps.globalIntercept;
  const multipleRef = multipleAtRef(intercept, comps.slope);
  const sizeFactor = tvlUsd > 0 ? (tvlUsd / REF_TVL_USD) ** (comps.slope - 1) : 1;
  const count = entry?.count ?? 0;
  return {
    multiple: multipleRef * sizeFactor,
    multipleRef,
    compCount: count,
    source: entry !== undefined ? 'category' : 'global',
    confidence: count >= model.high_confidence_comps ? 'high' : count >= model.min_category_comps ? 'medium' : 'low',
  };
}

/** The three multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  comps: CompsTable,
  model: ModelConstants = MODEL,
): {
  implied: number;
  multiple: number;
  multipleRef: number;
  compCount: number;
  compSource: 'category' | 'global';
  confidence: 'high' | 'medium' | 'low';
  growthPct: number;
  growthMult: number;
  maturityMult: number;
  age: number | null;
} {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  // The three multipliers are rounded to four decimals BEFORE the implied value is
  // computed, so the number the dashboard shows reproduces the stored value exactly.
  const growthMult = round4(1 + (growthPct / 100) * model.growth_weight);
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = round4(model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range);
  const { multiple: rawMultiple, multipleRef: rawRef, compCount, source, confidence } = multipleFor(protocol.category, protocol.tvl_usd, comps, model);
  const multiple = round4(rawMultiple);
  const multipleRef = round4(rawRef);
  const base = protocol.tvl_usd * multiple;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult));
  return { implied, multiple, multipleRef, compCount, compSource: source, confidence, growthPct, growthMult, maturityMult, age };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Categories that are a wrapped, staked or bridged product of another protocol, or an exchange. */
const EXCLUDED_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** Exchange names a protocol name must not begin with. */
const EXCHANGE_NAMES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/** A whole word `wrapped`, `staked` or `staking` anywhere in the name. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Whether a protocol is one the board may rank: pre-token, and not a wrapped,
 * staked or bridged product of a token that already trades, not an exchange,
 * and not a versioned pool. This is the watchlist's own rule, applied to every
 * row the board adds below the floor.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGE_NAMES.some((e) => p.name.startsWith(e))) return false;
  return true;
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const comps = buildComps(snapshot);
  const { intervalFor } = backtest(snapshot, model);
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, { p: SnapshotProtocol; tier: 'watchlist' | 'early' }>();
  // The watchlist is the floor: every slug it names.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, { p, tier: 'watchlist' });
  }
  // The early radar: pre-token protocols below the watchlist floor that the
  // watchlist's own rule admits, by TVL. Never a replacement for a watchlist row.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  for (const p of early) chosen.set(p.slug, { p, tier: 'early' });

  const scored = [...chosen.values()].map(({ p, tier }) => {
    const v = impliedValue(p, snapshot.as_of, comps, model);
    return { p, tier, v };
  });
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => {
    const interval = intervalFor(s.p.category);
    const cost90 = farmCost90(s.p);
    return {
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token' as const,
    tier: s.tier,
    age_days: s.v.age,
    implied_value_usd: s.v.implied,
    implied_low_usd: Math.max(1, Math.round(s.v.implied * interval.low)),
    implied_high_usd: Math.max(1, Math.round(s.v.implied * interval.high)),
    farm_capital_usd: cost90.capital,
    farm_cost_90d_usd: cost90.total,
    model: {
      multiple: round4(s.v.multiple),
      multiple_ref: round4(s.v.multipleRef),
      comp_count: s.v.compCount,
      comp_source: s.v.compSource,
      confidence: s.v.confidence,
      growth_pct: s.v.growthPct,
      growth_multiplier: round4(s.v.growthMult),
      maturity_multiplier: round4(s.v.maturityMult),
      age_days: s.v.age,
    },
    farm_steps: farmSteps(s.p, s.v.age).map(stepText),
    };
  });
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/**
 * What farming one row costs over 90 days, all-in: the capital the position
 * ties up, the first transaction's gas, the setup gas, and one qualifying
 * action a week for 13 weeks. The same numbers the farm steps quote, summed.
 */
export function farmCost90(p: SnapshotProtocol): { capital: number; setupGas: number; weeklyGas: number; total: number } {
  const capital = capitalFor(p);
  const setupGas = capital >= 150 ? 8 : 4;
  const weeklyGas = 2 * 13;
  return { capital, setupGas, weeklyGas, total: capital + 3 + setupGas + weeklyGas };
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Lend $${capital} of USDC into ${name} on ${chain} and leave the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Add $${capital} of liquidity to ${name}'s main pool on ${chain} and leave it in place.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name}, then use the bridged funds inside its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and hold the receipt token.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedged position.`;
  if (c.includes('prediction')) return `Fund $${capital} and take one position in a market on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and hold the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of ${name}'s yield-bearing asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and leave the position open.`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is derived from
 * the protocol's own record (category, chains, TVL, age), never from a hand-written list of names.
 * Nothing here is a promise that a token launches, and no step ever asks for payment to claim one.
 * The last step sums the plan: what 90 days of farming this row costs, all-in.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const cost90 = farmCost90(p);
  return [
    {
      text: `Open a fresh wallet that holds only the funds you plan to farm, and store its seed phrase offline, never in a screenshot or a chat.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: actionFor(p, capital, chain),
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Do one qualifying action a week, a deposit, a borrow, a swap or a vote, so the wallet shows repeated use.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Keep the position open for at least ${hold} days so the activity lands in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, check the protocol's own points or rewards page, and claim only through the link that page publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Log the wallet, the dates and every transaction hash in a farm log, so you can repeat the position or unwind it cleanly.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
    {
      text: `Budget the whole plan before you start: $${cost90.total} all-in for 90 days on ${p.name} — $${cost90.capital} of capital in the position, about $${3 + cost90.setupGas} of setup gas, and about $${cost90.weeklyGas} of weekly-action gas. If that total is more than the row is worth to you, skip it and farm a cheaper row.`,
      cost: `$${cost90.total} over 90 days, $${cost90.capital} of it recoverable capital`,
      time: '90 days, start to finish',
    },
  ];
}

/** Ranks 0..n-1 of a numeric array, smallest first; ties keep input order. */
function ranksOf(values: number[]): number[] {
  const order = values.map((_, i) => i).sort((a, b) => values[a]! - values[b]! || a - b);
  const ranks = new Array<number>(values.length);
  order.forEach((idx, rank) => {
    ranks[idx] = rank;
  });
  return ranks;
}

/**
 * Held-out validation of the whole formula: each live comparable's market cap
 * is predicted by the model fitted on the snapshot without it
 * (leave-one-out), so no protocol grades its own homework. Also returns the
 * residual factors behind each row's interval: the 25th/75th percentile of
 * actual/predicted, per category where a category has eight or more
 * comparables, else the global spread.
 */
export function backtest(
  snapshot: Snapshot,
  model: ModelConstants = MODEL,
): { validation: Validation; intervalFor: (category: string | null) => { low: number; high: number } } {
  const comps = comparables(snapshot);
  const predicted: number[] = [];
  const actual: number[] = [];
  const residuals: { category: string; factor: number }[] = [];
  for (const held of comps) {
    const rest: Snapshot = { ...snapshot, protocols: snapshot.protocols.filter((p) => p !== held) };
    const v = impliedValue(held, snapshot.as_of, buildComps(rest), model);
    predicted.push(v.implied);
    actual.push(held.mcap_usd!);
    residuals.push({ category: held.category ?? 'Other', factor: held.mcap_usd! / v.implied });
  }
  const n = comps.length;
  const apes = predicted.map((pred, i) => Math.abs(pred - actual[i]!) / actual[i]!).sort((a, b) => a - b);
  const within = (f: number): number =>
    n === 0 ? 0 : predicted.filter((pred, i) => pred / actual[i]! >= 1 / f && pred / actual[i]! <= f).length / n;
  const rp = ranksOf(predicted);
  const ra = ranksOf(actual);
  const d2 = rp.reduce((s, r, i) => s + (r - ra[i]!) ** 2, 0);
  const spearman = n > 1 ? 1 - (6 * d2) / (n * (n * n - 1)) : 0;
  const k = Math.floor(n / 4);
  const topPred = new Set(predicted.map((_, i) => i).sort((a, b) => predicted[b]! - predicted[a]!).slice(0, k));
  const topActual = new Set(actual.map((_, i) => i).sort((a, b) => actual[b]! - actual[a]!).slice(0, k));
  const factors = residuals.map((r) => r.factor).sort((a, b) => a - b);
  const validation: Validation = {
    method: 'leave-one-out on live-token comparables: each market cap predicted by the formula fitted without it',
    n,
    median_ape: round4(medianOf(apes) ?? 0),
    within_2x: round4(within(2)),
    within_3x: round4(within(3)),
    spearman: round4(spearman),
    top_quartile_hit_rate: round4(k === 0 ? 0 : [...topPred].filter((i) => topActual.has(i)).length / k),
    residual_p25: round4(percentileOf(factors, 0.25) ?? 1),
    residual_p50: round4(percentileOf(factors, 0.5) ?? 1),
    residual_p75: round4(percentileOf(factors, 0.75) ?? 1),
  };
  const byCategory = new Map<string, number[]>();
  for (const r of residuals) {
    const list = byCategory.get(r.category) ?? [];
    list.push(r.factor);
    byCategory.set(r.category, list);
  }
  const intervalFor = (category: string | null): { low: number; high: number } => {
    const list = category === null ? undefined : byCategory.get(category);
    if (list !== undefined && list.length >= 8) {
      const sorted = [...list].sort((a, b) => a - b);
      return { low: percentileOf(sorted, 0.25) ?? validation.residual_p25, high: percentileOf(sorted, 0.75) ?? validation.residual_p75 };
    }
    return { low: validation.residual_p25, high: validation.residual_p75 };
  };
  return { validation, intervalFor };
}

/** Every protocol in the snapshot, accounted for in exactly one bucket. */
export function accounting(snapshot: Snapshot, board: BoardRow[]): Accounting {
  const pre = snapshot.protocols.filter(isPreToken);
  return {
    total: snapshot.protocols.length,
    pre_token: pre.length,
    live_token: snapshot.protocols.length - pre.length,
    comparables_used: comparables(snapshot).length,
    watchlist: snapshot.watchlist.length,
    board_rows: board.length,
    early_rows: board.filter((r) => r.tier === 'early').length,
    excluded_pre_token: pre.filter((p) => !isRankable(p)).length,
  };
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** The live comparables behind one category's multiple, best market cap first. */
export function compsForCategory(snapshot: Snapshot, category: string | null): CompRow[] {
  if (category === null) return [];
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category === category && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0)
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0))
    .slice(0, COMP_ROWS)
    .map((p) => ({ name: p.name, mcap_usd: p.mcap_usd!, tvl_usd: p.tvl_usd, ratio: round4(p.mcap_usd! / p.tvl_usd) }));
}

/** A board row's compact form for data.js, with its comparables beside it. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    tier: row.tier,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    implied_low_usd: row.implied_low_usd,
    implied_high_usd: row.implied_high_usd,
    farm_capital_usd: row.farm_capital_usd,
    farm_cost_90d_usd: row.farm_cost_90d_usd,
    multiple: row.model.multiple,
    multiple_ref: row.model.multiple_ref,
    comp_count: row.model.comp_count,
    comp_source: row.model.comp_source,
    confidence: row.model.confidence,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const comps = buildComps(snapshot);
  const early = board.filter((r) => r.tier === 'early').length;
  const compMap: Record<string, CompRow[]> = {};
  for (const cat of new Set(board.map((r) => r.category ?? 'Other'))) {
    compMap[cat] = compsForCategory(snapshot, cat === 'Other' ? null : cat);
  }
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    slope: round4(comps.slope),
    ref_tvl_usd: REF_TVL_USD,
    global_multiple: round4(multipleAtRef(comps.globalIntercept, comps.slope)),
    validation: backtest(snapshot, model).validation,
    accounting: accounting(snapshot, board),
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map(radarRow),
    live,
    comps: compMap,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
