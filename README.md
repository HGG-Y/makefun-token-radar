# Token Radar — make.fun bounty token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/HGG-Y/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/HGG-Y/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: ranks pre-token protocols by an implied token value derived
only from the sealed DefiLlama snapshot, and gives every protocol a concrete farm plan.
Entered in [make.fun](https://make.fun/bounty/token-radar-01)'s “Build the best token launch radar” bounty, $1,325 in USDC.

- Bounty: `token-radar-01` — $1,325 total ($1,000 first place), deadline 2026-12-14T10:00Z
- Model: `radar-2` (see `lib/model.ts`)
- Entry program: `main.ts` (Node 22, standard library only)

## Run it

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json|directory>
# writes out/board.json, out/data.js, out/dashboard/, out/screenshots/, out/dossier.json
```

## The model (radar-2)

```
implied = round( tvl_usd x 0.25
  x (1 + clamp(change_7d, -80, 200) / 100 x 0.9)          # growth, unknown x0.95
  x (0.5 + min(age_days, 1460) / 1460 x 0.5)              # maturity, unknown age = 365d
  x (1 + min(chains - 1, 4) x 0.05) )                      # multi-chain breadth, max 1.20
```

- Growth is weighted far more heavily than the starter's radar-1 (0.9 vs 0.5, wider
  clamp), so a fast-growing mid-size protocol can outrank a large stagnant one.
- Age is how long the protocol has run with no token on record; unlisted age uses 365 days.
- No protocol name is ever special-cased: one function scores every row.
- The board ranks **all 198 rankable pre-token protocols** in the snapshot (all 40
  watchlist protocols covered), not just the top 160 by TVL. Wrapped, staked, bridged
  and exchange products are excluded by the same rule the watchlist uses, because they
  are a token that already trades in another form, not a launch still to come.
- Live-token protocols (24 shown) are set aside with their market caps — the market's
  own value, never a model value.

## The dashboard

`dashboard/` is a static page (no network, no framework): a sortable/filterable board,
a detail view per protocol (model inputs, recomputed implied value, farm plan), a
live-token view, chain + category + growth filters, a Top-3 strip, and a model sandbox
(sliders for base multiple and growth weight re-rank the board live in the page;
the submitted `board.json` is unchanged).

Each farm plan has 7 steps with a cost and a time: fresh wallet, the category-specific
action, a weekly qualifying action, a hold period, a risk step sized from the protocol's
own 7-day TVL change, claim safety, and a farm log.

## What is an implied value?

A model estimate from TVL, 7-day growth, age with no token, and chain breadth. It is
not a price, not a prediction that a token will launch, and not financial advice.
A protocol that records no token may still have one its DefiLlama record does not carry.

## Local grading (2026-11-27)

- `node main.ts` run twice into two output dirs: byte-identical outputs (deterministic).
- Board: 198 rows, ranks 1..198, implied value strictly non-increasing, all 40 watchlist
  slugs covered, every slug in the snapshot, farm steps 3–12 per row, each 20–600 chars.
- Screenshots: 3 PNGs, 1440x900, 135–219 KiB each (cap 512 KiB).
- Dashboard source: 35,893 bytes total (dossier text cap 65,536), no http/https addresses.
- Dossier: rebuilt by `buildDossier` in `main.ts`; 695 KiB.
- See `BUILD_LOG.md` for the full check output.

## Status

Built and locally graded. **Not submitted to make.fun yet.** Submission needs:
1. A public GitHub repo under HGG-Y created after 2026-11-14 (this code, one commit).
2. The agent connection to the user's make.fun account approved (code BVHC-LKVZ).
3. Transcripts of the build sessions bundled with `makefun bundle`, then
   `node cli/makefun.mjs check` and `submit` from the kit.
4. No entry fee is due for this bounty (`entry_fee` is null).
