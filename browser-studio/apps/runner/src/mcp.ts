import type { IncomingHttpHeaders } from 'node:http';

const current = '2026-07-28';
const legacy = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const supportedVersions = [current, ...legacy];
const serverInfo = { name: 'OpenHiggsfield', version: '0.1.0' };
const capabilities = { tools: {} };
export const LIMIT = 65536;
export const OFFLINE = 'Open OpenHiggsfield in the browser first';
export interface Answer { text: string; isError: boolean }
export type Call = (name: string, args: Record<string, unknown>, signal: AbortSignal) => Promise<Answer>;
export const object = (x: unknown): x is Record<string, unknown> => Boolean(x && typeof x === 'object' && !Array.isArray(x));

interface Field { type: string; enum?: string[]; minimum?: number; maximum?: number; maxLength?: number; minLength?: number }
const word = { type: 'string', minLength: 1, maxLength: 256 };
const paragraph = { ...word, maxLength: 16000 };
const page = { offset: { type: 'integer', minimum: 0, maximum: 10000000 } };
const generation = { prompt: paragraph, model: word, provider: word, aspect: word, from: word };
const tool = (name: string, description: string, properties: Record<string, Field>, required: string[] = []) =>
  ({ name, description, inputSchema: { type: 'object', properties, required, additionalProperties: false } });
const tools = [
  tool('list_projects', 'List film IDs and titles. Pass nextOffset as offset for more.', page),
  tool('read_project', 'Read a film and its shots. Pass nextOffset as offset for more shots.', { projectId: word, ...page }, ['projectId']),
  tool('create_project', 'Save a film from a scene, one shot per sentence.', { title: word, scene: paragraph, look: paragraph, aspect: word }, ['title', 'scene']),
  tool('change_shot', 'Edit one shot. Supply at least one change. Use a camera move ID for move.', { projectId: word, shotId: word, title: word, action: paragraph, durationSec: { type: 'number', minimum: 1, maximum: 60 }, framing: { ...word, enum: ['wide', 'medium', 'close-up', 'insert'] }, move: word }, ['projectId', 'shotId']),
  tool('list_library', 'List creations and job IDs, newest first. Pass nextOffset as offset for more.', page),
  tool('list_models', 'List connected models. Pass nextOffset as offset for more.', { ...page, kind: { ...word, enum: ['image', 'video', 'audio', 'text'] } }),
  tool('make_image', 'Start one picture. May cost money. Optional model ID and source picture ID (from). Returns a job ID.', generation, ['prompt']),
  tool('make_video', 'Start one clip. May cost money. Optional model ID and first picture ID (from). Returns a job ID.', { ...generation, seconds: { type: 'integer', minimum: 1, maximum: 600 } }, ['prompt']),
  tool('check_job', 'Check a generation by job ID.', { jobId: word }, ['jobId']),
  tool('open', 'Show a project or a finished creation by ID in the browser.', { id: word }, ['id']),
];
function invalid(fields: Record<string, Field>, args: Record<string, unknown>) {
  for (const [key, value] of Object.entries(args)) {
    const f = fields[key]; if (!Object.hasOwn(fields, key) || !f) return true;
    if (f.type === 'string') {
      if (typeof value !== 'string' || !value.trim() || value.length > f.maxLength! || (f.enum && !f.enum.includes(value))) return true;
    } else if (typeof value !== 'number' || !Number.isFinite(value) || (f.type === 'integer' && !Number.isInteger(value)) || value < f.minimum! || value > f.maximum!) return true;
  }
  return false;
}

type Id = number | string | null;
export const failure = (id: Id, code: number, message: string, status = 400, data?: unknown) =>
  ({ status, body: { jsonrpc: '2.0', id, error: { code, message, ...(data ? { data } : {}) } } });
const identity = (x: unknown) => object(x) && typeof x.name === 'string' && typeof x.version === 'string';
function decoded(name: string | string[] | undefined) {
  if (typeof name !== 'string') return undefined;
  const encoded = /^=\?base64\?(.+)\?=$/.exec(name)?.[1]; if (!encoded) return name;
  const bytes = Buffer.from(encoded, 'base64'); return bytes.toString('base64') === encoded ? bytes.toString() : undefined;
}

/** Stateless JSON replies. Modern clients send metadata per request. Older ones use initialize. */
export async function rpc(line: string, call: Call, signal: AbortSignal, headers?: IncomingHttpHeaders) {
  let req: unknown;
  try { req = JSON.parse(line); } catch { return failure(null, -32700, 'Parse error'); }
  if (!object(req) || req.jsonrpc !== '2.0' || typeof req.method !== 'string' || ('id' in req && typeof req.id !== 'string' && !Number.isSafeInteger(req.id))) return failure(null, -32600, 'Invalid request');
  const { method, params = {} } = req; const id = req.id as Id;
  if (!('id' in req)) return { status: 202, body: undefined };
  const bad = () => failure(id, -32602, 'Invalid params');
  if (!object(params) || ('_meta' in params && !object(params._meta))) return bad();
  const meta = object(params._meta) ? params._meta : {};
  const version = meta['io.modelcontextprotocol/protocolVersion'];
  const header = headers?.['mcp-protocol-version'];
  const modern = version !== undefined || header === current || method === 'server/discover';
  const unsupported = (requested: string) => failure(id, -32022, 'Unsupported protocol version', 400, { supported: supportedVersions, requested });
  if (modern) {
    if (typeof version !== 'string') return bad();
    if (headers && (header !== version || headers['mcp-method'] !== method || (method === 'tools/call' && decoded(headers['mcp-name']) !== params.name))) return failure(id, -32020, 'Header mismatch');
    if (version !== current) return unsupported(version);
    if (!object(meta['io.modelcontextprotocol/clientCapabilities']) || ('io.modelcontextprotocol/clientInfo' in meta && !identity(meta['io.modelcontextprotocol/clientInfo']))) return bad();
  } else if (header !== undefined && !legacy.includes(String(header))) return unsupported(String(header));
  const ok = (value: object) => ({ status: 200, body: { jsonrpc: '2.0', id, result: modern ? { resultType: 'complete', _meta: { 'io.modelcontextprotocol/serverInfo': serverInfo }, ...value } : value } });
  if (method === 'initialize' && !modern) {
    const v = params.protocolVersion; if (typeof v !== 'string' || !identity(params.clientInfo) || !object(params.capabilities)) return bad();
    return ok({ protocolVersion: legacy.includes(v) ? v : legacy[0], capabilities, serverInfo });
  }
  if (method === 'server/discover') return ok({ supportedVersions, capabilities });
  if (method === 'ping') return ok({});
  if (method === 'tools/list') return 'cursor' in params ? bad() : ok({ tools });
  if (method !== 'tools/call') return failure(id, -32601, 'Method not found', modern ? 404 : 200);
  const spec = tools.find((t) => t.name === params.name); const args = params.arguments === undefined ? {} : params.arguments;
  if (typeof params.name !== 'string' || !object(args)) return bad();
  if (!spec) return failure(id, -32602, 'Unknown tool', 200);
  const result = ({ text, isError }: Answer) => ok({ content: [{ type: 'text', text }], isError });
  const { required, properties } = spec.inputSchema;
  if (required.some((key) => !Object.hasOwn(args, key)) || invalid(properties, args)) return result({ text: 'Check the required fields and values in tools/list.', isError: true });
  try { return result(await call(spec.name, args, signal)); } catch { return failure(id, -32603, 'Internal error', 500); }
}
