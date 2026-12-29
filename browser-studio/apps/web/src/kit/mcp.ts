import { live, studioTool, type ToolArgs } from '@openhiggsfield/studio-core';
import { connectedModels, makeMedia } from './assistant.ts';
import { go } from './router.ts';
import { launcher } from './launcher.ts';

interface Settings { token: string; command: string; script: string; port: string }
export const connection = live<Settings | undefined>(undefined);
export const opened = live<string | undefined>(undefined);
const port = import.meta.env.DEV ? (import.meta.env.VITE_HELPER_PORT ?? '4747') : location.port || '80';
const base = import.meta.env.DEV ? `http://127.0.0.1:${port}` : location.origin;
const post = (path: string, ticket = '', body = '{}') => fetch(base + '/api/mcp/' + path, {
  method: 'POST', redirect: 'error', cache: 'no-store', referrerPolicy: 'strict-origin', body,
  headers: { 'content-type': 'application/json', ...(ticket ? { authorization: 'Bearer ' + ticket } : {}) },
});
async function execute(name: string, args: ToolArgs, signal: AbortSignal, expires: number) {
  return studioTool(name, args, {
    models: connectedModels,
    open(kind, id) { opened.set(kind === 'creation' ? id : undefined); go(kind === 'project' ? 'cinema/' + encodeURIComponent(id) : 'library'); },
    async make(kind, a) {
      try { const { jobId } = await makeMedia('MCP', kind, a, signal, expires); return { jobId }; }
      catch (e) {
        const reason = (e as Error).message;
        const known = ['That picture is missing.', 'No connected model can do that. Check Sources.', 'Declined. No generation started.', 'Choose a source that can use its key in the browser.'];
        return { error: known.includes(reason) ? reason : 'Could not start. Check the model and its inputs.' };
      }
    },
  });
}

/** Fetch a private SSE stream so the bridge ticket stays out of URLs and logs. */
export async function connectPage() {
  // The packaged launcher serves the model runner only. The MCP bridge lives on the source helper.
  if (launcher) return;
  if (!['localhost', '127.0.0.1'].includes(location.hostname) || location.protocol !== 'http:') return;
  // The local helper serves the app from the root. A static project subpath has no MCP endpoint.
  if (!import.meta.env.DEV && !['/', '/index.html'].includes(location.pathname)) return;
  const active = new Map<string, AbortController>();
  try {
    const setup = await post('setup'); if (!setup.ok) return;
    const { ticket, token, command, script } = await setup.json();
    const events = await post('events', ticket); if (!events.ok || !events.body || !events.headers.get('content-type')?.startsWith('text/event-stream')) return;
    connection.set({ token, command, script, port });
    const reader = events.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      const lines = (rest + value).split('\n'); rest = lines.pop()!;
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const { id, name, args, cancel, expires } = JSON.parse(line.slice(6));
        if (cancel) { active.get(cancel)?.abort(); continue; }
        // A sleeping tab can receive a backlog after the helper has already timed out.
        if (Date.now() >= expires) continue;
        const control = new AbortController(); active.set(id, control);
        void execute(name, args, control.signal, expires).then(async (answer) => {
          if (control.signal.aborted) return;
          let body = JSON.stringify({ id, ...answer });
          if (new Blob([body]).size > 512000) body = JSON.stringify({ id, isError: true, text: 'Too much text. Read it on the page.' });
          await post('reply', ticket, body);
        }).catch(() => { /* The helper times out an unanswered call. */ }).finally(() => active.delete(id));
      }
    }
  } catch { /* The helper may have stopped. */ }
  finally {
    connection.set(undefined); for (const control of active.values()) control.abort();
    window.setTimeout(connectPage, 5000);
  }
}
