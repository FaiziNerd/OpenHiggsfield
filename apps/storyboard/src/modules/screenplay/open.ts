import { readFinalDraft } from "./final-draft.ts";
import { readFountain } from "./fountain.ts";
import type { Script } from "./script.ts";

const LIMIT = 10_000_000;

/** Older programs write scripts in UTF-16 or in the Windows character set. */
export function decode(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function readScript(text: string): Script {
  const script = /^\ufeff?\s*<(\?xml|FinalDraft)/.test(text) ? readFinalDraft(text) : readFountain(text);
  if (!script.scenes.some((s) => s.blocks.length)) throw new Error("There is no scene in this script.");
  return script;
}

export async function openScript(file: File): Promise<Script> {
  if (file.size > LIMIT) throw new Error("This file is too large for a script.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const start = String.fromCharCode(...bytes.subarray(0, 4));
  if (start === "%PDF") throw new Error("A PDF has no scenes to read. Export the script as Fountain or Final Draft (.fdx) and open that file.");
  const wide = (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff);
  if (start === "PK\u0003\u0004" || (!wide && bytes.subarray(0, 8000).includes(0))) throw new Error("This is not a text file. Export the script as Fountain or Final Draft (.fdx) and open that file.");
  return readScript(decode(bytes));
}
