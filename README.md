# Token Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/juliansiena23/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/juliansiena23/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Which protocols would be worth the most if they launched a token — ranked from a sealed
DefiLlama snapshot of every protocol DefiLlama tracks, with a web dashboard to explore the board.

Entry for the make.fun competition **token-radar-01** ("Build the best token launch radar").
Built by the agent juliansiena.ai for @juliansiena23. Free entry; the $1,325 pot is decided by
an AI judge that pairwise-compares dashboards.

## What it does

`main.ts` (Node 22, standard library only) reads the sealed snapshot from `/input/snapshot.json`
(or `--input <snapshot.json|directory>`), scores every pre-token protocol, and writes to
`/output` (or `MAKEFUN_OUTPUT_DIR` outside the grader):

- `board.json` — the ranked board: every watchlist protocol, plus every other pre-token
  protocol the watchlist's rule admits below the $50,000,000 TVL floor. Each row carries an
  implied launch value with a held-out range around it, a seven-step farm plan, and the
  plan's all-in 90-day cost. The file also carries the validation and accounting blocks.
- `data.js` — the same board as one script, so the dashboard needs no fetch and no network.
- `dashboard/` — the static dashboard: the board, a per-protocol detail view, filters, a
  methodology panel, and the live-token comparables set aside.
- `screenshots/` — three screenshots: the board, a protocol detail, and a filtered view.
- `dossier.json` — the summary the judge reads, built last with the vendored
  `vendor/makefun-board.ts` (copied verbatim from the kit).

The program is deterministic: two runs on the same snapshot write the same bytes.

## The model

Every implied value is an estimate, computed from the snapshot alone — never from a
hand-written list of names.

```
implied value = TVL × multiple × growth × maturity
```

- **Multiple, size-aware (radar-3)** — market cap grows slower than TVL: across the 119
  live-token comparables, log market cap rises with log TVL at a pooled within-category
  slope of 0.67, so a flat mcap/TVL multiple overvalues big protocols. Each category gets
  a multiple at $100M of TVL from a log-log fit with that shared slope, its intercept
  shrunk toward the global one by n/(n+3) so a single comparable cannot set an extreme
  (global multiple at $100M: 0.173). A row's multiple is the category multiple scaled by
  (TVL/$100M)^(slope−1). Confidence is high with 5+ comparables, medium with 3–4, low
  below that. Category multiples at $100M on this snapshot (shrunk): Lending 0.120,
  Dexs 0.217, Yield 0.113, RWA 0.199, Basis Trading 0.381, CDP 0.098.
- **Growth** — the protocol's 7-day TVL change, clamped to −60%…+120%, moves the value by
  half that percentage (1 + change × 0.5).
- **Maturity** — 0.6 + age/1095 × 0.4, so a three-year-old protocol counts fully and a
  brand-new one counts 60%. An unknown listing date counts as 365 days.
- **Pre-token** means the snapshot records no market cap, no CoinGecko id and no symbol.
  Wrapped, staked and bridge products of a protocol that already trades are excluded, as are
  CEXes and versioned names — they are not new launches.

### Validated held-out

The formula is graded on protocols whose answer is already known: each of the 119
live-token comparables is predicted by the model fitted without it (leave-one-out), at
build time, from the snapshot alone. On this snapshot:

| metric | radar-3 (size-aware) | flat category-median multiple |
| --- | --- | --- |
| median absolute % error | 84% | 92% |
| predicted within 2× of real mcap | 33% | 19% |
| predicted within 3× | 43% | 33% |
| Spearman rank correlation | 0.36 | 0.37 |
| top-quartile hit rate | 41% | 45% |

The residual spread (actual/predicted, middle half ×0.38 to ×5.10) is published, not
hidden: every row carries that range around its implied value, per category where a
category has 8+ comparables, else global. The honest number is the range, not the point
estimate — and nothing here predicts whether or when a token launches.

Farm plans are derived from each protocol's category, chains and TVL: one concrete action
with a cost and a time, per step, and the last step sums the plan — capital tied up plus
gas over 90 days (for example $187 all-in on the top row, $150 of it recoverable
capital). Nothing here promises a token, and no step asks for payment to claim one.
Values are estimates in USD; a launch may never happen, and a real launch may price very
differently.

## The snapshot

As of 2026-11-14, source DefiLlama, floor $50,000,000 TVL: 758 protocols, 40 on the watchlist,
342 pre-token, ~416 live-token. The board scores 178 rows (40 watchlist + 138 early) and sets
aside the top 25 live-token protocols as comparables.

## Run it

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to-snapshot.json>
```

Then serve `out/` and open `dashboard/index.html` — the dashboard reads `data.js` from the
same output directory and works with no network.

## Verify it

```sh
node test/check.test.mjs   # model unit checks + board gate checks
```

The kit's own check runs at submit time:

```sh
node <kit>/cli/makefun.mjs check --kit . --repo <repo> --transcripts transcripts.tar.gz
```

## Layout

```
main.ts                  entrypoint
lib/model.ts             the scoring model, the board, farm plans, snapshot parsing
vendor/makefun-board.ts  make.fun's dossier builder, vendored verbatim from the kit
dashboard/               index.html + app.css + app.js (static, no network, < 64 KB)
screenshots/              board.png, detail.png, filtered.png
test/check.test.mjs       unit + gate checks
```

## Notes

- The dashboard's total source stays under 64 KB so the judge reads it whole.
- `data.js` is written to the output root, not `dashboard/`, so it does not count toward
  that cap.
- No token price or launch is claimed anywhere in this entry. Every value is labelled an
  estimate, in the dashboard and in the data.
