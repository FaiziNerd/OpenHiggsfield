/**
 * The container of a studio backup: an 8 byte mark, the header length, a JSON header, then every file once.
 * Values keep the types IndexedDB can hold. Files stay as slices of the chosen backup until they are saved.
 */
const MAGIC = 'OHFBACK1';
const MAX_HEADER = 64 * 1024 * 1024;
const CHUNK = 8 * 1024 * 1024;
const MAX_DEPTH = 64;

export const damaged = () => new Error('This backup is incomplete or damaged. Choose another copy.');
/** A value that only means something in the browser that made it, such as a folder permission. */
export class Unportable extends Error { constructor() { super('This value cannot leave this browser.'); } }

export interface BlobEntry { size: number; type: string; hash: string | null }

/** SHA-256 of the SHA-256 of each 8 MiB piece, so a long film never has to fit in memory at once. */
export async function fingerprint(blob: Blob): Promise<string | null> {
  // Browsers only offer hashing on HTTPS and local addresses.
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  const digest = async (bytes: BufferSource) => new Uint8Array(await subtle.digest('SHA-256', bytes));
  const pieces: Uint8Array[] = [];
  for (let at = 0; at === 0 || at < blob.size; at += CHUNK)
    pieces.push(await digest(await blob.slice(at, at + CHUNK).arrayBuffer()));
  const joined = new Uint8Array(pieces.length * 32);
  pieces.forEach((piece, i) => joined.set(piece, i * 32));
  return Array.from(await digest(joined), byte => byte.toString(16).padStart(2, '0')).join('');
}

const tag = (value: unknown) => Object.prototype.toString.call(value).slice(8, -1);
const VIEWS = ['Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array',
  'Float32Array', 'Float64Array', 'BigInt64Array', 'BigUint64Array', 'DataView'] as const;

/** Turns stored values into JSON. Binary data is collected in `blobs` and referred to by position. */
export function encoder() {
  const blobs: Blob[] = [];
  const known = new Map<unknown, number>();
  const hold = (key: unknown, blob: () => Blob) => {
    let at = known.get(key);
    if (at === undefined) { at = blobs.push(blob()) - 1; known.set(key, at); }
    return at;
  };
  function encode(value: unknown, depth = 0): unknown {
    if (depth > MAX_DEPTH) throw new Unportable();
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
    if (typeof value === 'number') return Number.isFinite(value) ? value : { $: 'number', v: String(value) };
    if (value === undefined) return { $: 'undefined' };
    if (typeof value === 'bigint') return { $: 'bigint', v: String(value) };
    if (Array.isArray(value)) return value.map(item => encode(item, depth + 1));
    const kind = tag(value);
    if (kind === 'Blob' || kind === 'File') {
      const file = value as File;
      return { $: 'blob', i: hold(file, () => file), ...(kind === 'File' ? { name: file.name, modified: file.lastModified } : {}) };
    }
    if (kind === 'ArrayBuffer') return { $: 'buffer', i: hold(value, () => new Blob([value as ArrayBuffer])) };
    if ((VIEWS as readonly string[]).includes(kind)) {
      const view = value as ArrayBufferView;
      // Copy only the part this view shows.
      const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength).slice();
      return { $: 'view', kind, i: hold(value, () => new Blob([bytes])) };
    }
    if (kind === 'Date') return { $: 'date', v: encode((value as Date).getTime(), depth + 1) };
    if (kind === 'Map') return { $: 'map', v: [...(value as Map<unknown, unknown>)].map(pair => encode(pair, depth + 1)) };
    if (kind === 'Set') return { $: 'set', v: [...(value as Set<unknown>)].map(item => encode(item, depth + 1)) };
    if (kind !== 'Object') throw new Unportable();
    const plain = Object.fromEntries(Object.entries(value as object).map(([key, item]) => [key, encode(item, depth + 1)]));
    // A record with its own `$` field must not be read as one of the marks above.
    return Object.hasOwn(plain, '$') ? { $: 'object', v: Object.entries(plain) } : plain;
  }
  return { blobs, encode: (value: unknown) => encode(value) };
}

/** `blobs` are the files in the backup. Buffers and views have to be read before decoding. */
export function decoder(blobs: Blob[], buffers: Map<number, ArrayBuffer>) {
  const blobAt = (i: unknown) => { const blob = blobs[i as number]; if (!blob) throw damaged(); return blob; };
  function decode(value: unknown, depth = 0): unknown {
    if (depth > MAX_DEPTH + 1) throw damaged();
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(item => decode(item, depth + 1));
    const row = value as Record<string, unknown>;
    const fields = (entries: [string, unknown][]) => Object.fromEntries(entries.map(([key, item]) => [key, decode(item, depth + 1)]));
    if (!Object.hasOwn(row, '$')) return fields(Object.entries(row));
    switch (row.$) {
      case 'undefined': return undefined;
      case 'number': return Number(row.v);
      case 'bigint': return BigInt(row.v as string);
      case 'date': return new Date(decode(row.v, depth + 1) as number);
      case 'map': return new Map(decode(row.v, depth + 1) as [unknown, unknown][]);
      case 'set': return new Set(decode(row.v, depth + 1) as unknown[]);
      case 'object': return fields(row.v as [string, unknown][]);
      case 'blob': {
        const blob = blobAt(row.i);
        return typeof row.name === 'string' ? new File([blob], row.name, { type: blob.type, lastModified: Number(row.modified) || 0 }) : blob;
      }
      case 'buffer': case 'view': {
        const bytes = buffers.get(row.i as number);
        if (!bytes) throw damaged();
        const copy = bytes.slice(0);
        if (row.$ === 'buffer') return copy;
        const kind = VIEWS.find(name => name === row.kind);
        if (!kind) throw damaged();
        return new (globalThis as unknown as Record<string, new (buffer: ArrayBuffer) => unknown>)[kind]!(copy);
      }
      default: throw damaged();
    }
  }
  return (value: unknown) => decode(value);
}

/** Positions of the binary values that must be in memory before `decoder` runs. */
export function bufferRefs(value: unknown, found = new Set<number>()) {
  if (value && typeof value === 'object') {
    const row = value as Record<string, unknown>;
    if ((row.$ === 'buffer' || row.$ === 'view') && typeof row.i === 'number') found.add(row.i);
    else for (const item of Object.values(row)) bufferRefs(item, found);
  }
  return found;
}

export async function pack(body: object, blobs: Blob[], progress?: (done: number, total: number) => void): Promise<Blob> {
  const total = blobs.reduce((sum, blob) => sum + blob.size, 0);
  const entries: BlobEntry[] = [];
  let done = 0;
  for (const blob of blobs) {
    entries.push({ size: blob.size, type: blob.type, hash: await fingerprint(blob) });
    progress?.(done += blob.size, total);
  }
  const header = new TextEncoder().encode(JSON.stringify({ ...body, blobs: entries }));
  if (header.byteLength > MAX_HEADER) throw new Error('There are too many records for one backup. Delete old items from Trash and try again.');
  const length = new DataView(new ArrayBuffer(4));
  length.setUint32(0, header.byteLength);
  // The browser reads the files as the backup is downloaded. Nothing is copied into one large buffer here.
  return new Blob([MAGIC, length, header, ...blobs], { type: 'application/octet-stream' });
}

export async function unpack(file: Blob) {
  if (file.size < 12 || await file.slice(0, 8).text() !== MAGIC) throw new Error('That is not an OpenHiggsfield studio backup.');
  const size = new DataView(await file.slice(8, 12).arrayBuffer()).getUint32(0);
  let at = 12 + size;
  if (size > MAX_HEADER || at > file.size) throw damaged();
  let header: Record<string, unknown>;
  try { header = JSON.parse(await file.slice(12, at).text()); } catch { throw damaged(); }
  if (!header || !Array.isArray(header.blobs)) throw damaged();
  const entries = header.blobs as BlobEntry[];
  const blobs = entries.map(entry => {
    if (!entry || !Number.isSafeInteger(entry.size) || entry.size < 0 || typeof entry.type !== 'string' || at + entry.size > file.size) throw damaged();
    const blob = file.slice(at, at + entry.size, entry.type);
    at += entry.size;
    return blob;
  });
  if (at !== file.size) throw damaged();
  return { header, blobs, entries };
}
