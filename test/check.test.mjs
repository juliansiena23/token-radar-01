// Token Radar checks: the model, the board gate, the dashboard files and the dossier.
// Node 24, no dependencies. Run from the repo root:  node test/check.test.mjs [out-dir]
// The out-dir defaults to ./out (MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot>).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  boardIssue,
  buildBoard,
  buildRadar,
  farmSteps,
  isPreToken,
  parseSnapshot,
  round4,
} from '../lib/model.ts';
import { buildDossier } from '../vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, '..');
const out = process.argv[2] ?? join(root, 'out');
const snapPath = process.argv[3] ?? join(root, '..', 'token-radar-01-kit', 'token-radar-01-kit', 'input', 'snapshot.json');

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed++;
    process.stdout.write(`  ok ${name}\n`);
  } else {
    failed++;
    process.stdout.write(`  FAIL ${name}${detail ? ` — ${detail}` : ''}\n`);
  }
}
function eq(a, b) {
  return a === b;
}

process.stdout.write('model\n');
const snapshot = parseSnapshot(readFileSync(snapPath, 'utf8'));
check('snapshot parses: 758 protocols, 40 watchlist', snapshot.protocols.length === 758 && snapshot.watchlist.length === 40, `${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} watchlist`);
check('snapshot as_of is 2026-11-14', snapshot.as_of === '2026-11-14', snapshot.as_of);
check('snapshot source is DefiLlama', snapshot.source.startsWith('DefiLlama') && snapshot.source.includes('api.llama.fi/protocols'), snapshot.source);

const { board, radar } = buildRadar(snapshot);
check('board has 178 rows', board.length === 178, String(board.length));
check('board covers the whole watchlist', snapshot.watchlist.every((s) => board.some((r) => r.slug === s)));
check('board has 40 watchlist rows', board.filter((r) => r.tier === 'watchlist').length === 40);
check('board has 138 early rows', board.filter((r) => r.tier === 'early').length === 138);
check('board gate: no issue', boardIssue(board, snapshot) === null, boardIssue(board, snapshot) ?? '');
check('ranks are exactly 1..N', board.every((r, i) => r.rank === i + 1));
check('implied values do not rise with rank', board.every((r, i) => i === 0 || r.implied_value_usd <= board[i - 1].implied_value_usd));
check('implied values are not all equal', board[0].implied_value_usd !== board[board.length - 1].implied_value_usd);
check('every row has 7 farm steps', board.every((r) => r.farm_steps.length === 7));
check('every farm step is 20..600 chars', board.every((r) => r.farm_steps.every((s) => s.length >= 20 && s.length <= 600)));
check('every row has a positive whole implied value', board.every((r) => Number.isSafeInteger(r.implied_value_usd) && r.implied_value_usd > 0));

// The model's arithmetic, recomputed independently for the top row and a random middle row.
for (const idx of [0, 50, 120, board.length - 1]) {
  const r = board[idx];
  const recomputed = Math.max(1, Math.round(r.tvl_usd * r.model.multiple * r.model.growth_multiplier * r.model.maturity_multiplier));
  check(`row ${idx + 1} (${r.slug}) implied = TVL x multiple x growth x maturity`, eq(recomputed, r.implied_value_usd), `recomputed ${recomputed}, stored ${r.implied_value_usd}`);
}
const top = board[0];
check('top row is Steakhouse Financial', top.slug === 'steakhouse-financial', top.slug);
check('top implied value is $218M-scale (size-aware multiple)', top.implied_value_usd > 100_000_000 && top.implied_value_usd < 1_000_000_000, String(top.implied_value_usd));
check('global multiple at $100M is 0.173', round4(radar.global_multiple) === 0.1729, String(radar.global_multiple));
check('pooled slope is about 0.67', Math.abs(radar.slope - 0.6739) < 0.001, String(radar.slope));
check('model version is radar-3', radar.model_version === 'radar-3', radar.model_version);

// Held-out validation and accounting: the numbers the dashboard publishes.
const V = radar.validation;
check('validation is leave-one-out on 119 comparables', V.n === 119, String(V.n));
check('validation median APE about 84%', Math.abs(V.median_ape - 0.8383) < 0.01, String(V.median_ape));
check('validation within-2x about 33%', Math.abs(V.within_2x - 0.3277) < 0.01, String(V.within_2x));
check('validation spearman about 0.36', Math.abs(V.spearman - 0.3644) < 0.01, String(V.spearman));
check('residual spread brackets 1', V.residual_p25 < 1 && V.residual_p75 > 1, `${V.residual_p25}..${V.residual_p75}`);
const A = radar.accounting;
check('accounting: 758 = 342 pre-token + 416 live', A.total === 758 && A.pre_token === 342 && A.live_token === 416, JSON.stringify(A));
check('accounting: board 178 = 40 watchlist + 138 early', A.board_rows === 178 && A.watchlist === 40 && A.early_rows === 138);
check('every row interval brackets its implied value', board.every((r) => r.implied_low_usd <= r.implied_value_usd && r.implied_high_usd >= r.implied_value_usd));
check('every row prices its 90-day farm', board.every((r) => r.farm_cost_90d_usd > r.farm_capital_usd && r.farm_capital_usd >= 50));
check('farm plan last step sums the 90-day cost', board.every((r) => r.farm_steps[6].includes(`$${r.farm_cost_90d_usd} all-in`)));
check('live set aside: 25 rows', radar.live.length === 25);
check('live rows are all tokenised', radar.live.every((p) => p.mcap_usd !== null && p.mcap_usd > 0));

// Farm steps derive from the protocol, not a name list: two protocols in one category share the shape, not the text.
const lending = board.filter((r) => r.category === 'Lending').slice(0, 2);
check('farm plans differ per protocol', lending.length === 2 && lending[0].farm_steps[1] !== lending[1].farm_steps[1]);
check('farm steps never promise a token', board.every((r) => r.farm_steps.every((s) => !/guaranteed|will launch|airdrop is live/i.test(s))));
check('farm steps never ask for payment to claim', board.every((r) => r.farm_steps.every((s) => !/(?<!never )pay to claim/i.test(s) && !/send .* to claim/i.test(s))));

// A wrapped/staked product of a live-token protocol must not be on the board.
const excluded = ['biquid', 'catfee-staking-vault', 'circle-bitcoin', 'definitive-staked-sol', 'hylo-lsts'];
check('wrapped/staked products are excluded', excluded.every((s) => !board.some((r) => r.slug === s)), excluded.filter((s) => board.some((r) => r.slug === s)).join(', '));

process.stdout.write('dashboard\n');
const dashFiles = readdirSync(join(root, 'dashboard')).filter((f) => !f.startsWith('.'));
check('dashboard has index.html + app.css + app.js', ['index.html', 'app.css', 'app.js'].every((f) => dashFiles.includes(f)), dashFiles.join(', '));
let dashBytes = 0;
let dashText = '';
for (const f of dashFiles) {
  const buf = readFileSync(join(root, 'dashboard', f));
  dashBytes += buf.length;
  dashText += buf.toString('utf8');
}
check('dashboard source is under the 64 KiB dossier text cap', dashBytes < 65_536, `${dashBytes} bytes`);
check('no http:// or https:// in dashboard files', !/https?:\/\//.test(dashText));
check('dashboard loads data.js from the output root', dashText.includes('../data.js'));
check('dashboard has a detail view', dashText.includes('detail'));
check('dashboard has filters', dashText.includes('category') && dashText.includes('tier'));

process.stdout.write('output\n');
if (!existsSync(join(out, 'board.json'))) {
  process.stdout.write('  (no output yet — run main.ts first; output checks skipped)\n');
} else {
  const written = JSON.parse(readFileSync(join(out, 'board.json'), 'utf8'));
  check('board.json on disk matches the model board', JSON.stringify(written.rows) === JSON.stringify(board));
  check('data.js exists', existsSync(join(out, 'data.js')));
  const dataJs = readFileSync(join(out, 'data.js'), 'utf8');
  check('data.js parses as window.RADAR', dataJs.startsWith('window.RADAR=') && JSON.parse(dataJs.slice('window.RADAR='.length).replace(/;\s*$/, '')).board_size === 178);
  const shots = readdirSync(join(out, 'screenshots')).filter((f) => /\.(png|jpe?g)$/i.test(f));
  check('3 screenshots in output', shots.length === 3, shots.join(', '));
  for (const s of shots) {
    const size = statSync(join(out, 'screenshots', s)).size;
    check(`screenshot ${s} is under the 512 KiB cap`, size <= 524_288, `${size} bytes`);
  }
  const dossierOnDisk = readFileSync(join(out, 'dossier.json'), 'utf8');
  // buildDossier returns bytes (Uint8Array); compare as UTF-8 text, not as a
  // string against a Uint8Array (which is never equal) and not by string length
  // (the dashboard source holds non-ASCII characters: — · × ↓ ◉).
  const rebuilt = Buffer.from(buildDossier(out, { text_max_bytes: 65_536, screenshots: { max: 4, max_bytes: 524_288 }, dashboard: { max_files: 400, max_bytes: 4_194_304 } })).toString('utf8');
  check('dossier.json matches a rebuild byte-for-byte', dossierOnDisk === rebuilt, `${Buffer.byteLength(dossierOnDisk, 'utf8')} vs ${Buffer.byteLength(rebuilt, 'utf8')} bytes`);
  check('dossier.json is under the 1.5 MiB cap', Buffer.byteLength(dossierOnDisk, 'utf8') <= 1_572_864, `${Buffer.byteLength(dossierOnDisk, 'utf8')} bytes`);
}

process.stdout.write(`${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
