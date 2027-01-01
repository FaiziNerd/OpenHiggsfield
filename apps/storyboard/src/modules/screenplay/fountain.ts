// Reads Fountain, the plain text format for screenplays: https://fountain.io/syntax
import { assemble, type Part, type Script } from "./script.ts";

const HEADING = /^(?:INT|EXT|EST|INT\.?\s*\/\s*EXT|EXT\.?\s*\/\s*INT|I\s*\/\s*E)[.\s]/i;
const TITLE_KEY = /^(title|credit|authors?|source|notes|draft date|date|contact|copyright|revision|format|language)\s*:/i;

/** Takes away *emphasis* and [[notes]], and keeps \* as a star. */
function plain(text: string): string {
  return text
    .replace(/\\([*_\\])/g, (_, c: string) => `\u0000${c.charCodeAt(0)}\u0000`)
    .replace(/(\*{1,3})(?=\S)([^*]*[^\s*])\1/g, "$2")
    .replace(/(?<![\p{L}\p{N}])_(?=\S)([^_]*[^\s_])_(?![\p{L}\p{N}])/gu, "$1")
    .replace(/\u0000(\d+)\u0000/g, (_, code: string) => String.fromCharCode(Number(code)));
}

function isCue(line: string): boolean {
  const name = line.replace(/\([^)]*\)/g, "").replace(/\^\s*$/, "").trim();
  return /\p{Lu}/u.test(name) && !/\p{Ll}/u.test(name) && !/[.!?:]$/.test(name.replace(/\b(?:MR|MRS|MS|DR|JR|SR|ST|[A-Z])\.$/, ""));
}

export function readFountain(source: string): Script {
  const text = source
    .replace(/^\ufeff/, "")
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\/\*[\s\S]*?(\*\/|$)/g, "")
    .replace(/\[\[[\s\S]*?\]\]/g, "");
  let lines = text.split("\n");
  while (lines.length && !lines[0]!.trim()) lines.shift();

  let title = "";
  if (TITLE_KEY.test(lines[0] ?? "")) {
    const end = lines.findIndex((l) => !l.trim());
    const page = end < 0 ? lines : lines.slice(0, end);
    lines = end < 0 ? [] : lines.slice(end);
    const at = page.findIndex((l) => /^title\s*:/i.test(l));
    if (at >= 0) {
      const rest = page.slice(at + 1);
      const stop = rest.findIndex((l) => /^\S/.test(l));
      title = plain([page[at]!.replace(/^title\s*:/i, ""), ...(stop < 0 ? rest : rest.slice(0, stop))].map((l) => l.trim()).join(" "));
    }
  }

  const parts: Part[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) parts.push({ type: "action", text: plain(paragraph.join(" ")) });
    paragraph = [];
  };
  let speaking = false;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]!;
    const line = raw.trim();
    if (!line) {
      // Two spaces keep an empty line inside a speech.
      if (speaking && raw.length >= 2) continue;
      flush();
      if (speaking) parts.push({ type: "break" });
      speaking = false;
      continue;
    }
    if (speaking) {
      if (/^\(.*\)$/.test(line)) parts.push({ type: "manner", text: plain(line) });
      else parts.push({ type: "speech", text: plain(line.replace(/^~/, "")) });
      continue;
    }
    const alone = !paragraph.length; // an empty line came before
    const next = lines[i + 1]?.trim() ?? "";
    const forced = /^\.(?!\.)/.test(line);
    if (forced || (alone && HEADING.test(line))) {
      flush();
      const number = /#([^#\n]+)#\s*$/.exec(line);
      parts.push({ type: "heading", text: plain((number ? line.slice(0, number.index) : line).slice(forced ? 1 : 0)), ...(number && { number: number[1]! }) });
    } else if (/^={3,}$/.test(line) || /^=(?!=)/.test(line) || /^#{1,6}/.test(line)) flush(); // page breaks, synopses and sections are not filmed
    else if (/^>/.test(line)) {
      flush();
      if (/<$/.test(line)) parts.push({ type: "action", text: plain(line.slice(1, -1)) });
    } else if (alone && !next && /\bTO:$/.test(line) && line === line.toUpperCase()) flush();
    else if (alone && next && (line.startsWith("@") || (!line.startsWith("!") && isCue(line)))) {
      parts.push({ type: "character", text: plain(line.replace(/^@/, "").replace(/\^\s*$/, "")) });
      speaking = true;
    } else paragraph.push(line.replace(/^[!~]/, ""));
  }
  flush();
  return assemble(title, parts);
}
