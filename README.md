# Launch Atlas · Token launch radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/HGG-Y/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/HGG-Y/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Launch Atlas ranks protocols with no recorded token by their estimated circulating market cap if a token launched. It reads the sealed DefiLlama snapshot for the make.fun Token Radar bounty and runs offline with Node.js 22.18 or later.

![Launch Atlas protocol explorer](screenshots/1-board.png)

## Run the dashboard

Run from the repository root with the snapshot included in the competition kit.

```sh
node main.ts --input /path/to/kit/input/snapshot.json --output out
```

Open `out/dashboard/index.html` with its sibling assets and `out/data.js` in place. To serve it locally, run `python3 -m http.server --directory out 8000` and open `http://localhost:8000/dashboard/`. The full build writes the board, browser data, static page, three screenshots and canonical dossier. For a new screenshot session, add `--preview` to build just the board, data and page, then use the normal build with the refreshed screenshots in `screenshots/`.

## Explore the snapshot

The November 14 snapshot covers 758 protocols. The board ranks 198 candidates, including all 40 watchlist entries. The recorded-token view contains 416 protocols, of which 128 have positive observed market caps. The product screen excludes the other 144 records.

- Search by name, chain or sector, filter growing protocols, sort, compare two matches and download the filtered rows as CSV.
- The model lab changes the scale and growth sensitivity for scenario analysis. Estimates, ranks, comparisons and exports follow the active scenario.
- A protocol's detail view shows the size estimate and sector, growth, age and chain-reach multipliers. Its farm plan includes a route, an exit condition, a time budget and concrete costs. A pilot is conditional on published participation terms. Watch-only routes require no capital.
- The three dossier images show the full board, a protocol's estimate and farm plan, and a DEX-sector filter.

## Valuation and accuracy

One function in `dashboard/valuation.js` calculates each candidate's value in both Node and the browser. The fitted curve relates TVL to observed market cap on a log scale, with a sector adjustment that shrinks toward the global curve in small samples. Seven-day TVL growth, age since first listing and chain reach supply bounded adjustments. The study uses the largest eligible TVL record for each token identifier, leaving 92 peer tokens.

| Validation on observed circulating caps | Tested tokens | Model median error factor | Flat cap/TVL baseline |
| --- | ---: | ---: | ---: |
| Leave one token out and fit again | 92 | 3.70× | 4.65× |
| Train on older listings and test on newer listings | 18 | 5.25× | 4.90× |

An error factor of 1× is exact. The newer-listing comparison uses 52 older listed peers for training and 18 newer peers for evaluation. Both tests use one market snapshot. They measure how well traded peers' caps can be estimated, while the eventual launch date, price and distribution terms of the candidates remain unknown. The watchlist describes what the source records about tokens at the snapshot date.

## Build verification

The default build validates row coverage, ranks, values and farm steps and uses the competition kit's unmodified `buildDossier` to package the dashboard. All three screenshots are 1440 × 900. On the sealed snapshot, two independent Node 22.18 builds produced byte-identical outputs.
