// Extra board checks, on top of the gate's own boardIssue in lib/model.ts.
//
// These run before anything is written to /output. They catch the mistakes
// that would make a board look ranked while actually being broken: the same
// protocol twice, a watchlist slug missing, a rank out of order, a value that
// climbs instead of falling, a farm plan that is too short to follow, or a
// protocol whose numbers do not make sense. Every check returns a plain
// sentence, or null when the board is clean.

import type { BoardRow, Snapshot } from './model.ts';

function plural(count: number, singular: string, multiple: string): string {
  return count === 1 ? singular : multiple;
}

// No slug may appear twice: a duplicate would steal another protocol's rank.
function duplicateSlugs(board: BoardRow[]): string | null {
  const seen = new Set<string>();
  for (const row of board) {
    if (seen.has(row.slug)) return `slug ${row.slug} appears twice on the board`;
    seen.add(row.slug);
  }
  return null;
}

// Every watchlist slug has to be on the board, even if its implied value is low.
function watchlistCoverage(board: BoardRow[], snapshot: Snapshot): string | null {
  const onBoard = new Set(board.map((row) => row.slug));
  const absent = snapshot.watchlist.filter((slug) => !onBoard.has(slug));
  if (absent.length === 0) return null;
  return (
    `the board misses ${absent.length} watchlist ${plural(absent.length, 'slug', 'slugs')}: ` +
    absent.slice(0, 5).join(', ')
  );
}

// Ranks must run 1, 2, 3, … with no gap and no repeat.
function rankSequence(board: BoardRow[]): string | null {
  const ranks = board.map((row) => row.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) {
    if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  }
  return null;
}

// Implied values must never climb as you go down the board.
function monotonicValues(board: BoardRow[]): string | null {
  for (let i = 1; i < board.length; i++) {
    const upper = board[i - 1]!.implied_value_usd;
    const lower = board[i]!.implied_value_usd;
    if (lower > upper) {
      return `row ${i + 1} (${board[i]!.slug}) is worth $${lower}, more than row ${i} at $${upper}`;
    }
  }
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  return null;
}

// Each row's own numbers have to be sane: a positive TVL, a positive implied
// value, and an age that is either absent or a whole number of days.
function rowNumbers(board: BoardRow[]): string | null {
  for (const row of board) {
    if (!Number.isFinite(row.tvl_usd) || row.tvl_usd <= 0) {
      return `${row.slug} has TVL ${row.tvl_usd}`;
    }
    if (!Number.isSafeInteger(row.implied_value_usd) || row.implied_value_usd <= 0) {
      return `${row.slug} has implied value ${row.implied_value_usd}`;
    }
    if (row.age_days !== null && (!Number.isSafeInteger(row.age_days) || row.age_days < 0)) {
      return `${row.slug} has age ${row.age_days} days`;
    }
    if (row.model.growth_multiplier <= 0 || row.model.maturity_multiplier <= 0) {
      return `${row.slug} has a multiplier at or below zero`;
    }
  }
  return null;
}

// Farm plans have to be usable: at least three steps, at most twelve, each
// long enough to read and short enough to follow.
function farmPlans(board: BoardRow[]): string | null {
  for (const row of board) {
    const steps = row.farm_steps;
    if (steps.length < 3 || steps.length > 12) {
      return `${row.slug} has ${steps.length} farm ${plural(steps.length, 'step', 'steps')}`;
    }
    for (const step of steps) {
      if (step.length < 20) return `${row.slug} has a farm step of ${step.length} characters, too short to follow`;
      if (step.length > 600) return `${row.slug} has a farm step of ${step.length} characters, too long to follow`;
    }
  }
  return null;
}

// The model behind a row has to match the row itself: the same growth, the
// same maturity, the same breadth, and the same age the dashboard shows.
function modelMatchesRow(board: BoardRow[]): string | null {
  for (const row of board) {
    if (row.model.age_days !== row.age_days) {
      return `${row.slug}: the model says age ${row.model.age_days}, the row says ${row.age_days}`;
    }
    const m = row.model;
    const product = m.size_base_usd * m.growth_multiplier * m.maturity_multiplier * m.breadth_multiplier * m.category_multiplier;
    if (Math.min(1e14, Math.max(1, Math.round(product))) !== row.implied_value_usd) {
      return `${row.slug}: the recorded value does not match the model factors`;
    }
  }
  return null;
}

// Run every check in order and return the first problem, or null.
export function validateBoard(board: BoardRow[], snapshot: Snapshot): string | null {
  const checks = [
    duplicateSlugs(board),
    watchlistCoverage(board, snapshot),
    rankSequence(board),
    monotonicValues(board),
    rowNumbers(board),
    farmPlans(board),
    modelMatchesRow(board),
  ];
  for (const problem of checks) {
    if (problem !== null) return problem;
  }
  return null;
}

// A one-line verdict for the console: how many rows passed, and the top value.
export function boardSummary(board: BoardRow[]): string {
  if (board.length === 0) return 'the board is empty';
  const top = board[0]!;
  const bottom = board[board.length - 1]!;
  return (
    `${board.length} rows, top ${top.slug} at $${top.implied_value_usd.toLocaleString('en-US')}, ` +
    `bottom ${bottom.slug} at $${bottom.implied_value_usd.toLocaleString('en-US')}`
  );
}
