import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHelper } from './server.ts';
import { computerSpeech } from './voices.ts';

const port = Number(process.env.PORT ?? 4747); const folder = fileURLToPath(new URL('../../web/dist', import.meta.url)); const list = (process.env.STUDIO_HELPER_ORIGINS ?? '').split(',').map((x) => x.trim().replace(/\/+$/, '')).filter(Boolean);
const server = createHelper({ dev: process.argv.includes('--dev'), speech: computerSpeech, origins: list, ...(existsSync(folder) ? { folder } : {}), ...(process.env.COMFYUI_URL ? { comfy: process.env.COMFYUI_URL } : {}) });
server.on('error', (e: NodeJS.ErrnoException) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. OpenHiggsfield may be running already: http://localhost:${port}` : e.message); process.exit(1); });
server.listen(port, '127.0.0.1', () => { console.log(`OpenHiggsfield is at http://localhost:${port}  (stop it with Ctrl+C)`); process.send?.('ready'); });
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { server.close(() => process.exit(0)); server.closeAllConnections(); });
