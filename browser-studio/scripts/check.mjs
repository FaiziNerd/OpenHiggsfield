/** Runs every check at once and shows the output of those that fail. */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)); const jobs = { types: ['run', 'typecheck'], tests: ['test'], 'helper tests': ['run', 'test:runner'], boundaries: ['run', 'check:boundaries'], 'to-do list': ['run', 'stubs', '--', '--check'], notices: ['run', 'notices', '--', '--check'], build: ['run', 'build'] };
const results = await Promise.all(Object.entries(jobs).map(([name, args]) => new Promise((resolve) => { const start = Date.now(); const p = spawn('npm', args, { cwd: root, shell: process.platform === 'win32' }); let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => { console.log(`${code ? 'FAILED' : 'ok    '}  ${name}  (${((Date.now() - start) / 1000).toFixed(1)} s)`); resolve({ name, code, out }); }); })));
const bad = results.filter((r) => r.code); for (const r of bad) console.log(`\n--- ${r.name} ---\n${r.out}`); process.exit(bad.length ? 1 : 0);
