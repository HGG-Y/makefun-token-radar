# Build log — token-radar-01 entry (radar-2)

Date: 2026-11-27 (AEDT). Kit: /tmp/token-radar-kit/token-radar-01-kit/
Snapshot: 2026-11-14, 758 protocols, 40 watchlist, floor $50,000,000.

## Changes vs starter (radar-1)
- Model radar-2: growth weight 0.5 -> 0.9, clamp -60..120 -> -80..200,
  maturity 0.6+0.4 over 1095d -> 0.5+0.5 over 1460d, unknown growth x0.95,
  new breadth multiplier 1 + min(chains-1,4) x 0.05 (max 1.20).
- Board: watchlist + top-160 early rows -> ALL rankable pre-token protocols:
  198 rows. Rankable now excludes Bridge / Canonical Bridge / Liquid Staking /
  Liquid Restaking / Restaked BTC / CEX, versioned names, wrapped/staked/staking
  names and exchange-prefixed names (watchlist rule, snapshot fields only).
- Farm plans: 6 -> 7 steps; added category-specific weekly action and a risk step
  sized from the protocol's own 7-day TVL change.
- Dashboard: chain filter, growing-only toggle, Top-3 strip, model sandbox sliders
  (base multiple, growth weight) that re-rank live, breadth shown in detail view.
  Source total 35,893 bytes (cap 65,536).

## Local runs
```
MAKEFUN_OUTPUT_DIR=/tmp/out1 node main.ts --input <kit>/input/snapshot.json
# token radar: 758 protocols, 40 on the watchlist, 198 rows scored (158 early, 24 live set aside)
# wrote /tmp/out1/board.json, data.js, dashboard (3 files), screenshots (3 images), dossier.json
MAKEFUN_OUTPUT_DIR=/tmp/out2 node main.ts --input <kit>/input/snapshot.json
diff -r /tmp/out1 /tmp/out2   # no differences — deterministic
```
Top 5: 1 steakhouse-financial $555,547,231; 2 sentora-curator $517,706,586;
3 gauntlet $341,162,986; 4 veda $310,956,857; 5 usdd $200,724,150.
Bottom: rank 198 monarq $559,116.

## Gate checks (local, python validator)
- rows 198 (100–4000) OK; watchlist coverage 40/40 OK; ranks 1..198 OK;
  implied non-increasing OK; first != last implied OK;
  farm steps 3–12, 20–600 chars each OK; all slugs in snapshot, unique OK.
- Screenshots: 1-board.png 148,257 B, 2-detail.png 219,469 B,
  3-filtered.png 137,873 B — all 1440x900, <=512 KiB.
- Dashboard: index.html 448 B, app.js 26,726 B, app.css 8,719 B; no http/https.
- Dossier: 695 KiB, images 3, text 36,157 bytes.

## Screenshots — regenerated against the new dashboard
The bundled Hatch Chromium (/opt/meta-chromium/chrome) refuses to start outside
its harness ("Hatch WebGL domain policy is required for browser startup"), so
screenshots were rendered with a stock Chromium (Playwright chromium-headless-shell
159.0.8154.6, downloaded to ~/.cache/ms-playwright) at 1440x900 from /tmp/out1:
- 1-board.png (147,029 B): board, Top-3 strip, filters, 198 rows shown.
- 2-detail.png (198,911 B): detail dialog for rank 1 Steakhouse Financial,
  model inputs recompute to $555.5M, farm plan visible.
- 3-filtered.png (140,510 B): category=Dexs filter, 21 rows shown.
All verified visually; main.ts was re-run after replacing them and outputs
are still byte-identical across two runs.

## Not done
- No GitHub repo created yet (no GitHub connector available to this subagent;
  files are in ~/workspace/makefun-token-radar/).
- No make.fun submission, no entry fee paid (none due), no Solana key created,
  user's Phantom wallet not used.
- Kit CLI `check` was attempted (see below); transcript bundle is still needed.

## Kit CLI check (2026-11-27, --worktree, no transcripts)
`node <kit>/cli/makefun.mjs check --kit <kit> --repo ~/workspace/makefun-token-radar --worktree`
- PASS: competition_open, snapshot (12 files, 577,539 B), license_osi (MIT), entrypoint (main.ts, node22)
- FAIL: transcripts_present — no transcripts uploaded (expected; bundle must be run
  by the top-level agent after subagents finish)
- SKIP: prerequisites (Node 24.22.1 on PATH, newer major than 22.18, counts; Chromium
  installed via Playwright), strategy_note, committed_secret, all transcript-gate
  checks (no session to read), thinking_committed (entry not signed yet)
- AT SUBMISSION (site-checked): repo_public, repo_owner, repo_created_after_open,
  commit_in_repo, duplicate_snapshot — all need the public GitHub repo under HGG-Y.
Result: "4 passed, 1 failed, 15 skipped, 5 checked at submission — not ready:
fix transcripts_present, then check again". No local grade exists for this
competition; the server grades every entry after submission.
