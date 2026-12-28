import { randomBytes, randomUUID } from 'node:crypto';
import type { ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import { object, OFFLINE, type Answer, type Call } from './mcp.ts';

const secret = () => randomBytes(32).toString('hex');
const error = (text: string): Answer => ({ text, isError: true });

/** Each call goes to exactly one tab. Never reassign a lost call, even if a new page connects. */
export function bridge(timeout = 90000) {
  const token = secret(); const ticket = secret();
  const setup = { token, ticket, command: process.execPath, script: fileURLToPath(new URL('./stdio.ts', import.meta.url)) };
  const pages = new Set<ServerResponse>();
  const waiting = new Map<string, { page: ServerResponse; finish: (value: Answer) => void }>();
  function connect(page: ServerResponse) {
    page.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    pages.add(page); page.write(': ready\n\n');
    const timer = setInterval(() => page.write(': alive\n\n'), 15000);
    page.once('close', () => {
      clearInterval(timer); pages.delete(page);
      for (const task of waiting.values()) if (task.page === page) task.finish(error('The page closed. Check the library before trying again.'));
    });
  }
  const call: Call = async (name, args, signal) => {
    const page = [...pages].at(-1); if (!page) return error(OFFLINE);
    if (waiting.size >= 16 || page.writableNeedDrain) return error('The page is busy. Wait for the other calls.');
    if (signal.aborted) return error('Stopped.');
    const id = randomUUID();
    return new Promise<Answer>((resolve) => {
      const finish = (value: Answer) => { waiting.delete(id); clearTimeout(timer); signal.removeEventListener('abort', cancel); resolve(value); };
      const cancel = () => { page.write(`data: ${JSON.stringify({ cancel: id })}\n\n`); finish(error('No reply. Check the library before trying again.')); };
      const timer = setTimeout(cancel, timeout); signal.addEventListener('abort', cancel, { once: true });
      waiting.set(id, { page, finish }); page.write(`data: ${JSON.stringify({ id, name, args, expires: Date.now() + timeout })}\n\n`);
    });
  };
  function reply(value: unknown) {
    if (!object(value) || typeof value.id !== 'string' || typeof value.text !== 'string' || typeof value.isError !== 'boolean') return false;
    const task = waiting.get(value.id); if (!task) return false;
    task.finish({ text: value.text, isError: value.isError }); return true;
  }
  return { setup, connect, call, reply };
}
