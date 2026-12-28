/** One JSON-RPC message per line. Only tool execution needs the running helper. */
import { failure, LIMIT, OFFLINE, rpc, type Call } from './mcp.ts';

const port = Number(process.env.STUDIO_HELPER_PORT ?? 4747);
const token = process.env.STUDIO_HELPER_TOKEN;
const call: Call = async (name, args, signal) => {
  const settings = { text: 'Copy the current settings from the MCP page.', isError: true };
  if (!token) return { text: OFFLINE + '. ' + settings.text, isError: true };
  try {
    const res = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: 'POST', redirect: 'error', signal, headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
    });
    if (res.status === 401) return settings;
    if (res.ok) { const { result } = await res.json(); return { text: result.content[0].text, isError: result.isError }; }
  } catch { /* A closed connection does not mean the job did not start. */ }
  return { text: OFFLINE + '. Check the library before trying again.', isError: true };
};
const send = (message: unknown) => process.stdout.write(JSON.stringify(message) + '\n');
const active = new Map<unknown, AbortController>();
async function handle(line: string) {
  let message;
  try { message = JSON.parse(line); } catch { send(failure(null, -32700, 'Parse error').body); return; }
  if (message?.jsonrpc === '2.0' && message.method === 'notifications/cancelled' && message.id === undefined) { active.get(message.params?.requestId)?.abort(); return; }
  const id = message?.id; const control = new AbortController();
  if (id !== undefined) {
    if (active.has(id) || active.size >= 64) { send(failure(id, -32600, 'Too many requests or duplicate ID').body); return; }
    active.set(id, control);
  }
  try { const { body } = await rpc(line, call, control.signal); if (body && !control.signal.aborted) send(body); }
  finally { active.delete(id); }
}

// Bound incomplete lines too, before a client sends a newline.
let pending = Buffer.alloc(0); let oversized = false;
for await (const chunk of process.stdin) {
  const bytes = chunk as Buffer; let start = 0;
  while (start < bytes.length) {
    const end = bytes.indexOf(10, start); const part = bytes.subarray(start, end < 0 ? bytes.length : end);
    if (pending.length + part.length > LIMIT) oversized = true;
    if (!oversized) pending = Buffer.concat([pending, part]);
    if (end < 0) break;
    if (oversized) send(failure(null, -32600, 'Message too large').body);
    else if (pending.length) void handle(pending.toString('utf8'));
    pending = Buffer.alloc(0); oversized = false; start = end + 1;
  }
}
