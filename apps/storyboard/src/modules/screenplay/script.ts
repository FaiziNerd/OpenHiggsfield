// A film script as scenes of action and speech, whichever file it came from.
export interface Block {
  kind: "action" | "speech";
  text: string;
  /** Only for speech. The name as it should read, without (V.O.) and the like. */
  speaker?: string;
  /** How a line is said, from a parenthetical. */
  manner?: string;
  /** The speaker is heard and not seen: a narrator, a phone, somebody behind a door. */
  unseen?: boolean;
}

export interface Scene {
  /** The number printed in the script, or its place in the file. */
  number: string;
  /** Empty for text that comes before the first heading. */
  heading: string;
  blocks: Block[];
}

export interface Script {
  title: string;
  scenes: Scene[];
}

/** For a speech without a name above it. */
export const NOBODY = "A voice";

/** One line or paragraph, with its role already known. */
export type Part =
  | { type: "heading"; text: string; number?: string }
  | { type: "action" | "character" | "manner" | "speech"; text: string }
  | { type: "break" };

const allCaps = (text: string) => /\p{Lu}/u.test(text) && !/\p{Ll}/u.test(text);

/** "MIRA'S HOUSE" reads as "Mira's House". Text with small letters already has the capitals its writer wanted. */
export function readable(text: string): string {
  if (!allCaps(text)) return text;
  return text.toLowerCase().replace(/(^|[^\p{L}\p{M}'\u2019]|(?<=\p{L})['\u2019](?=\p{L}{2}))(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase());
}

/** "MIRA (V.O.) (CONT'D)" is Mira, unseen. */
export function speakerOf(cue: string): { name: string; unseen: boolean } {
  const notes = Array.from(cue.matchAll(/\(([^)]*)\)?/g), (m) => m[1]!.toUpperCase().replace(/[^A-Z]/g, ""));
  return { name: readable(cue.replace(/\([^)]*\)?/g, " ").replace(/\s+/g, " ").trim()), unseen: notes.some((n) => /^(VO|OS|OC|OFF|VOICEOVER|OFFSCREEN|OFFCAMERA)$/.test(n)) };
}

const INSIDE = /^(?:INT|INTERIOR)\b/i;
const OUTSIDE = /^(?:EXT|EST|EXTERIOR)\b/i;
const BOTH = /^(?:INT\.?\s*\/\s*EXT|EXT\.?\s*\/\s*INT|I\s*\/\s*E)\b/i;

/** Only says how a scene follows the one before, which a single shot cannot show. */
const LINK = /^(continuous|same( time)?|(moments |minutes |hours |days )?later)\.?$/i;

/** "EXT. OLD HARBOUR - DUSK" becomes "Outside Old Harbour, dusk." A heading of another kind is kept as it is. */
export function place(heading: string): string {
  const where = BOTH.test(heading) ? "Inside and outside" : INSIDE.test(heading) ? "Inside" : OUTSIDE.test(heading) ? "Outside" : "";
  const rest = heading.replace(BOTH, "").replace(INSIDE, "").replace(OUTSIDE, "").replace(/^[\s./]+/, "").trim();
  if (!rest) return "";
  const [spot, ...times] = (where ? rest : heading).split(/\s+[-\u2013\u2014]+\s+/);
  const when = times.filter((t) => !LINK.test(t.trim())).map((t) => (allCaps(t) ? t.toLowerCase() : t));
  return `${[[where, readable(spot!)].filter(Boolean).join(" "), ...when].join(", ").replace(/[.\s]+$/, "")}.`;
}

/** Puts parts in order into scenes. Text before the first heading becomes a scene of its own. */
export function assemble(title: string, parts: Part[]): Script {
  const scenes: Scene[] = [];
  let speaker: { name: string; unseen: boolean } | undefined;
  let manner = "";
  let speech: Block | undefined;
  const scene = () => {
    if (!scenes.length) scenes.push({ number: "", heading: "", blocks: [] });
    return scenes.at(-1)!;
  };
  for (const part of parts) {
    const text = "text" in part ? part.text.replace(/\s+/g, " ").trim() : "";
    if (part.type === "break" || part.type === "heading" || part.type === "action" || part.type === "character") {
      speaker = speech = undefined;
      manner = "";
    }
    if (!text) continue;
    if (part.type === "heading") scenes.push({ number: part.number?.trim() ?? "", heading: text, blocks: [] });
    else if (part.type === "action") scene().blocks.push({ kind: "action", text });
    else if (part.type === "character") speaker = speakerOf(text);
    else if (part.type === "manner") {
      const how = text.replace(/^\(|\)$/g, "").trim();
      // A pause is not a way to speak.
      if (!/^(a )?(long |short )?(beat|pause)\.?$/i.test(how)) {
        manner = how;
        speech = undefined;
      }
    } else if (part.type === "speech") {
      if (speech) speech.text += ` ${text}`;
      else scene().blocks.push((speech = { kind: "speech", text, speaker: speaker?.name || NOBODY, ...(manner && { manner }), ...((speaker?.unseen || !speaker?.name) && { unseen: true }) }));
      manner = "";
    }
  }
  // Give scenes without a printed number the next free one.
  const taken = new Set(scenes.map((s) => s.number).filter(Boolean));
  let next = 1;
  for (const s of scenes) {
    if (s.number) continue;
    while (taken.has(String(next))) next++;
    s.number = String(next);
    taken.add(s.number);
  }
  return { title: title.replace(/\s+/g, " ").trim(), scenes };
}
