/** One command: installs what is missing, builds when needed, starts the local helper and opens the page. */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url)); const dev = process.argv.includes('--dev'); const quiet = process.argv.includes('--no-open') || process.env.CI; const port = process.env.PORT ?? '4747';
const [major, minor] = process.versions.node.split('.').map(Number); if (major < 22 || (major === 22 && minor < 18)) { console.error(`OpenHiggsfield needs Node.js 22.18 or newer. This is ${process.versions.node}. Get it from https://nodejs.org`); process.exit(1); }
const npm = (args) => { const r = spawnSync('npm', args, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' }); if (r.status) process.exit(r.status); };
if (!existsSync(join(root, 'node_modules', 'vite'))) { console.log('Installing the building tools (once)…'); npm(['ci', '--ignore-scripts', '--no-audit', '--no-fund']); }
const newest = (path) => { const s = statSync(path); if (!s.isDirectory()) return s.mtimeMs; let t = 0; for (const n of readdirSync(path)) if (n !== 'dist' && n !== 'node_modules' && n !== 'test') t = Math.max(t, newest(join(path, n))); return t; };
if (!dev) { const built = join(root, 'apps/web/dist/index.html'); if (!existsSync(built) || Math.max(newest(join(root, 'apps/web')), newest(join(root, 'packages')), ...['Studio-Colab.ipynb', 'LICENSE-colab.txt', 'NOTICE-colab.txt'].map((name) => newest(join(root, '../runtime', name))), newest(join(root, '../licenses/Fuobe-MIT.txt')), statSync(join(root, 'package-lock.json')).mtimeMs) > statSync(built).mtimeMs) { console.log('Building the page…'); npm(['run', 'build', '--silent']); } }
const helper = spawn(process.execPath, ['apps/runner/src/main.ts', ...(dev ? ['--dev'] : [])], { cwd: root, stdio: ['inherit', 'inherit', 'inherit', 'ipc'] }); const children = [helper];
const show = (url) => { if (quiet) return; const [cmd, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]]; spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); };
helper.on('message', () => { if (!dev) show(`http://localhost:${port}`); });
if (dev) children.push(spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'apps/web', '--port', '5187', '--strictPort', ...(quiet ? [] : ['--open'])], { cwd: root, stdio: 'inherit' }));
let over = false; const end = (code = 0) => { if (over) return; over = true; for (const c of children) c.kill(); process.exitCode = code; }; for (const c of children) c.on('exit', (code) => end(code ?? 0)); process.on('SIGINT', () => end()); process.on('SIGTERM', () => end());
