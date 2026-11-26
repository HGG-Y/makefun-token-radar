// Token launch radar. Node 22.18+, offline, standard library only.

import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { validateBoard } from './lib/validate.ts';
import { buildDossier } from './vendor/makefun-board.ts';

// The grading worker reads these public build artifacts under a separate identity.
process.umask(0o022);
const repoRoot = fileURLToPath(new URL('.', import.meta.url));

// Limits the gate enforces on the dossier text and on the screenshots.
const DOSSIER_TEXT_LIMIT = 65_536;
const SHOT_LIMIT = { max: 4, max_bytes: 524_288 };
const DOSSIER_BYTE_LIMIT = 1_572_864;

// Pick a --flag value out of the command line: `--flag value` or `--flag=value`.
function flagValue(flag: string, fallback: string): string {
  const argv = process.argv;
  const slot = argv.indexOf(`--${flag}`);
  if (slot >= 0 && slot + 1 < argv.length) return argv[slot + 1]!;
  const joined = argv.find((item) => item.startsWith(`--${flag}=`));
  if (joined === undefined) return fallback;
  return joined.slice(flag.length + 3);
}

function fail(message: string, code = 1): never {
  process.stderr.write(`token radar: ${message}\n`);
  process.exit(code);
}

// Where the snapshot lives. A .json path is used as-is, anything else is a
// directory and snapshot.json is looked for inside it.
const inputPath = flagValue('input', '/input');
const snapshotPath = inputPath.endsWith('.json') ? inputPath : join(inputPath, 'snapshot.json');
if (!existsSync(snapshotPath)) {
  fail(
    `no snapshot at ${snapshotPath}: pass --input <snapshot.json|directory> or mount the sealed /input`,
    2,
  );
}

// Where the results go. MAKEFUN_OUTPUT_DIR wins, --output overrides it, /output is last.
const outputDir = flagValue('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshotText = readFileSync(snapshotPath, 'utf8');
const snapshot = parseSnapshot(snapshotText);
const { board, radar } = buildRadar(snapshot);

// Two layers of checking before anything is written: my own validator first,
// then the gate's own boardIssue. Either one failing stops the run.
const validationProblem = validateBoard(board, snapshot);
if (validationProblem !== null) fail(`the board failed validation: ${validationProblem}`);
const gateProblem = boardIssue(board, snapshot);
if (gateProblem !== null) fail(`the model wrote a board the gate refuses: ${gateProblem}`);

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(outputDir, 'data.js'), dataScript(radar));

// Copy every regular file from one directory to another, skipping dotfiles,
// and hand back the names that were copied.
function copyDirectory(source: string, target: string): string[] {
  if (!existsSync(source)) return [];
  mkdirSync(target, { recursive: true });
  chmodSync(target, 0o755);
  const names: string[] = [];
  for (const entry of readdirSync(source)) {
    if (entry.startsWith('.')) continue;
    const from = join(source, entry);
    if (!statSync(from).isFile()) continue;
    const to = join(target, entry);
    copyFileSync(from, to);
    chmodSync(to, 0o644);
    names.push(entry);
  }
  return names;
}

const dashboardFiles = copyDirectory(join(repoRoot, 'dashboard'), join(outputDir, 'dashboard'));
// Generate the page first when capturing the three views from a new snapshot.
if (process.argv.includes('--preview')) {
  process.stdout.write(`Preview: ${join(outputDir, 'dashboard', 'index.html')}\n`);
  process.exit(0);
}

const screenshotFiles = copyDirectory(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));
if (screenshotFiles.length < 3) {
  fail(
    `screenshots/ holds ${screenshotFiles.length} image${screenshotFiles.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view`,
  );
}
const dossier = buildDossier(outputDir, {
  text_max_bytes: DOSSIER_TEXT_LIMIT,
  screenshots: SHOT_LIMIT,
  dashboard: { max_files: 400, max_bytes: 4_194_304 },
});
if (dossier.length > DOSSIER_BYTE_LIMIT) {
  fail(`dossier is ${dossier.length} bytes; compress the screenshots to fit ${DOSSIER_BYTE_LIMIT} bytes`);
}
writeFileSync(join(outputDir, 'dossier.json'), dossier);

const topFive = board
  .slice(0, 5)
  .map((row) => `${row.rank}. ${row.name} $${row.implied_value_usd.toLocaleString('en-US')}`)
  .join(', ');
process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)\n` +
    `token radar: top 5 — ${topFive}\n` +
    `token radar: wrote ${join(outputDir, 'board.json')}, ${join(outputDir, 'data.js')}, ${join(outputDir, 'dashboard')} (${dashboardFiles.length} files), ${join(outputDir, 'screenshots')} (${screenshotFiles.length} images) and ${join(outputDir, 'dossier.json')}\n`,
);
