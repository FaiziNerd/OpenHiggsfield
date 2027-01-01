// Reads .fdx, the XML files of Final Draft 8 and later.
import { assemble, type Part, type Script } from "./script.ts";

const TYPES: Record<string, Exclude<Part["type"], "break" | "heading">> = { action: "action", general: "action", shot: "action", character: "character", parenthetical: "manner", dialogue: "speech", singing: "speech" };

const children = (node: Element, name: string) => Array.from(node.children).filter((c) => c.tagName === name);
/** Only the paragraph's own text. Notes and changes that hang on it have text of their own. */
const ownText = (paragraph: Element) => children(paragraph, "Text").map((t) => t.textContent ?? "").join("");

export function readFinalDraft(source: string): Script {
  const xml = new DOMParser().parseFromString(source.replace(/^\ufeff/, ""), "application/xml");
  const root = xml.documentElement;
  if (xml.getElementsByTagName("parsererror").length || root?.tagName !== "FinalDraft") throw new Error("This Final Draft file is damaged. Save it again and open the new file.");
  const parts: Part[] = [];
  const read = (paragraph: Element) => {
    const both = children(paragraph, "DualDialogue");
    if (both.length) {
      for (const speech of both.flatMap((d) => children(d, "Paragraph"))) read(speech);
      return;
    }
    const kind = (paragraph.getAttribute("Type") ?? "").toLowerCase();
    const text = ownText(paragraph);
    if (kind === "scene heading") parts.push({ type: "heading", text, number: paragraph.getAttribute("Number") ?? "" });
    else if (Object.hasOwn(TYPES, kind)) parts.push({ type: TYPES[kind]!, text });
    else parts.push({ type: "break" });
  };
  for (const paragraph of children(root, "Content").flatMap((c) => children(c, "Paragraph"))) read(paragraph);
  const cover = children(root, "TitlePage").flatMap((t) => children(t, "Content")).flatMap((c) => children(c, "Paragraph"));
  return assemble(cover.map(ownText).find((t) => t.trim()) ?? "", parts);
}
