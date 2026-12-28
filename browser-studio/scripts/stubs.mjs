/** Writes docs/todo.md from the list of unfinished parts, and checks that each one is marked on screen. Use --check to only compare. */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STUBS } from '../apps/web/src/kit/stubs.ts';
const root = fileURLToPath(new URL('..', import.meta.url)); const src = join(root, 'apps/web/src'); const read = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? read(p) : /\.tsx$/.test(n) ? [readFileSync(p, 'utf8')] : []; }); const code = read(src).join('\n'); const wrong = [];
for (const [id, s] of Object.entries(STUBS)) { if (!code.includes(`<Stub id="${id}"`) && !code.includes(`todo?id=${id}`)) wrong.push(`${id} is on the list but not marked anywhere in the app.`); if (!existsSync(join(root, s.where))) wrong.push(`${id} points to ${s.where}, which does not exist.`); }
const sizes = { small: 'Small', medium: 'Medium', large: 'Large' }; const cell = (t) => t.replace(/\|/g, '\\|');
const text = !Object.keys(STUBS).length ? `# Studio tools

All registered placeholders have been replaced. See [setup, dependencies and limitations](studio-tools.md) for the supported workflows.
` : `# To do\n\n<!-- Written by "npm run stubs". Change apps/web/src/kit/stubs.ts instead. -->\n\nThese ${Object.keys(STUBS).length} parts are on screen but do nothing yet. The app marks each one with "To do" where it belongs.\nTo build one, delete its entry in \`apps/web/src/kit/stubs.ts\` together with its \`<Stub>\`, then run \`npm run stubs\`.\n\n| Part | What it should do | How to start | Where | Size |\n| --- | --- | --- | --- | --- |\n${Object.values(STUBS).map((s) => `| ${cell(s.title)} | ${cell(s.what)} | ${cell(s.how)} | \`${s.where}\` | ${sizes[s.size]} |`).join('\n')}\n`;
const file = join(root, 'docs/todo.md'); if (process.argv.includes('--check')) { if (!existsSync(file) || readFileSync(file, 'utf8') !== text) wrong.push('docs/todo.md is out of date. Run "npm run stubs".'); } else writeFileSync(file, text);
if (wrong.length) { console.error(wrong.join('\n')); process.exit(1); } console.log(`${Object.keys(STUBS).length} unfinished parts, all marked on screen.`);
