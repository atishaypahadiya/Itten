// Runs every fenced bash block in README.md, in order, as one bash script, in
// a project that stands in for the reader's:
//
//   node scripts/readme-blocks.js [--list]
//
// The stand-in is dist/readme-blocks/project/, made fresh each run: itten/ is
// a copy of this repository's files (tracked, and new ones not ignored), as
// the submodule would be once added, with node_modules/ linked from here as if
// installed; dist/ is a copy of fixtures/, so the test print is the built site
// served at its root. itten/ is a copy, not a link, because scripts/serve.js
// started through a linked folder exits at once (ROADMAP.md, 0.5.x). A block is skipped only when the line before its
// fence is <!-- blocks: network --> (it downloads: adding the submodule,
// npm ci, the browsers) or <!-- blocks: docker -->; any other marker fails.
// The script runs with set -euo pipefail, so the first command that fails
// stops it, and the block and its line in README.md are named. Background jobs
// it starts are stopped when it ends. After it, itten-report/report.json must
// be complete and hold at least one finding, the README's promise.
// The README's server uses port 4173; the test fails at once if the port is
// taken. --list prints the blocks and whether each runs.
// Exit codes: 0, every block ran; 1, one failed; 64, bad usage.

import { readFileSync, rmSync, mkdirSync, symlinkSync, cpSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { readArgs } from '../inspector/usage.js';

const args = readArgs(process.argv.slice(2), { name: 'readme-blocks.js', usage: 'node scripts/readme-blocks.js [--list]', flags: { list: 'flag' } });
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const README = readFileSync(join(ROOT, 'README.md'), 'utf8').split('\n');
const SKIP = new Set(['network', 'docker']);
const PORT = 4173;

const blocks = [];
for (let i = 0; i < README.length; i++) {
  const open = /^```(\S*)\s*$/.exec(README[i]);
  if (!open) continue;
  let j = i + 1;
  while (j < README.length && !/^```\s*$/.test(README[j])) j++;
  if (open[1] === 'bash' || open[1] === 'sh') {
    let k = i - 1;
    while (k >= 0 && README[k].trim() === '') k--;
    const mark = /^<!-- blocks: ([a-z]+) -->$/.exec(README[k]?.trim() ?? '');
    if (mark && !SKIP.has(mark[1])) { console.error(`README.md:${k + 1}: unknown block marker "${mark[1]}"; the markers are ${[...SKIP].join(' and ')}`); process.exit(1); }
    blocks.push({ line: i + 1, lang: open[1], skip: mark?.[1] ?? null, body: README.slice(i + 1, j).join('\n') });
  }
  i = j;
}
if (args.list) { for (const b of blocks) console.log(`README.md:${b.line} ${b.skip ? `skipped (${b.skip})` : 'runs'}\n${b.body.replace(/^/gm, '  ')}`); process.exit(0); }
const runs = blocks.filter((b) => !b.skip);
if (!runs.length) { console.error('README.md has no bash block to run'); process.exit(1); }

const free = await new Promise((ok) => { const s = createServer().once('error', () => ok(false)).once('listening', () => s.close(() => ok(true))).listen(PORT, '127.0.0.1'); });
if (!free) { console.error(`Port ${PORT}, which the README's server uses, is taken; stop what holds it and run again.`); process.exit(1); }

const BASE = join(ROOT, 'dist/readme-blocks');
const PROJECT = join(BASE, 'project');
rmSync(BASE, { recursive: true, force: true });
mkdirSync(PROJECT, { recursive: true });
const files = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).stdout.split('\0').filter(Boolean);
for (const f of files) if (existsSync(join(ROOT, f))) cpSync(join(ROOT, f), join(PROJECT, 'itten', f), { verbatimSymlinks: true });
symlinkSync(join(ROOT, 'node_modules'), join(PROJECT, 'itten/node_modules'), 'dir');
cpSync(join(ROOT, 'fixtures'), join(PROJECT, 'dist'), { recursive: true });

// Each block is announced, and the failing one is named by a trap on ERR.
const script = [
  'set -euo pipefail',
  "trap 'jobs -p | xargs kill 2>/dev/null || true' EXIT",
  'BLOCK=0',
  "trap 'echo \"readme-blocks: the block at README.md:$BLOCK failed (exit $?)\" >&2' ERR",
  ...runs.flatMap((b) => [`BLOCK=${b.line}`, `echo "== README.md:${b.line}"`, b.body]),
  '',
].join('\n');
writeFileSync(join(BASE, 'blocks.sh'), script);
const started = Date.now();
const r = spawnSync('bash', [join(BASE, 'blocks.sh')], { cwd: PROJECT, stdio: 'inherit', timeout: 20 * 60000 });
const secs = Math.round((Date.now() - started) / 1000);
if (r.status !== 0) { console.error(`README blocks: failed after ${secs} s${r.signal ? ` (${r.signal})` : ''}. The script is dist/readme-blocks/blocks.sh, run in dist/readme-blocks/project/.`); process.exit(1); }

const reportPath = join(PROJECT, 'itten-report/report.json');
if (!existsSync(reportPath)) { console.error('README blocks: they ran, but itten-report/report.json was not written'); process.exit(1); }
const report = JSON.parse(readFileSync(reportPath, 'utf8'));
if (report.status !== 'complete' || !report.findings.length) { console.error(`README blocks: the last report is ${report.status} with ${report.findings.length} findings; the README promises a complete run with findings`); process.exit(1); }
console.log(`README blocks: ${runs.length} of ${blocks.length} ran in ${secs} s (${blocks.length - runs.length} skipped: ${blocks.filter((b) => b.skip).map((b) => `README.md:${b.line} ${b.skip}`).join(', ')}); the last report is complete with ${report.findings.length} findings.`);
