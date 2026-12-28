/** Saves the public model lists, so the app can show real models before a source is connected. Needs no key. Run: npm run snapshot */
import { writeFile } from 'node:fs/promises';
import { imagineart } from '../packages/providers/src/adapters/imagineart.ts';
import { openrouter } from '../packages/providers/src/adapters/openrouter.ts';

const all = [];
for (const source of [imagineart, openrouter]) { const models = await source.models({ key: '', url: '' }); console.log(source.name, models.length); all.push(...models); }
await writeFile(new URL('../apps/web/src/data/models.json', import.meta.url), `${JSON.stringify({ taken: new Date().toISOString().slice(0, 10), models: all })}\n`);
