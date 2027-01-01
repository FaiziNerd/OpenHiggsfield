// Turns a written scene into a first pass at a shot list, using plain word rules (no model).
import { newShot, type Character, type Framing, type Move, type Shot } from "../../core/model.ts";

const first = <T,>(text: string, rules: [RegExp, T][], fallback: T): T => rules.find(([pattern]) => pattern.test(text))?.[1] ?? fallback;

const FRAMING: [RegExp, Framing][] = [
  [/\b(close on|face|eyes?|lips|tears?|profile|expression|looks up|stares?)\b/i, "close-up"],
  [/\b(dial|radio|phone|screen|letter|key|hands?|fingers?|button|clock|note)\b/i, "insert"],
  [/\b(walks?|runs?|drives?|horizon|beach|city|desert|forest|mountains?|sky|field|valley|street|ocean|sea)\b/i, "wide"],
];
const MOVE: [RegExp, Move][] = [
  [/\b(walks?|runs?|follows?|chases?|drives?|rides?)\b/i, "tracking"],
  [/\b(looks?|stares?|realis?zes?|notices?|hears?|turns?)\b/i, "push-in"],
  [/\b(leaves?|alone|empty|vast|behind)\b/i, "pull-out"],
  [/\b(shakes?|crash(es)?|panics?|flickers?|trembles?)\b/i, "handheld"],
];

// "INT. KITCHEN - NIGHT" says where a scene is. It is not a shot.
const HEADING = /^\s*(?:INT|EXT|I\/E)\b[.\s/]+\S/;
// A title belongs to the name after it, so its full stop does not end a sentence.
const TITLE = /\b(?:Mr|Mrs|Ms|Dr|Prof|Sgt|Lt|Capt|Gen|Col|Rev)\.\s*$/;

export function splitSentences(scene: string): string[] {
  const segmenter = new Intl.Segmenter(undefined, { granularity: "sentence" });
  return scene
    .split(/\n+/)
    .filter((line) => !HEADING.test(line))
    .flatMap((line) => {
      const sentences: string[] = [];
      for (const { segment } of segmenter.segment(line)) {
        if (TITLE.test(sentences.at(-1) ?? "")) sentences.push(sentences.pop() + segment);
        else sentences.push(segment);
      }
      return sentences.map((s) => s.trim());
    })
    .filter((s) => /[\p{L}\p{N}]/u.test(s));
}

// Chinese, Japanese, Thai and similar scripts have no spaces between words, so a whole sentence would count as one.
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

function countWords(sentence: string): number {
  const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });
  return sentence.split(/\s+/).reduce((sum, word) => {
    if (!UNSPACED.test(word)) return sum + 1;
    return sum + Math.max(1, Array.from(segmenter.segment(word)).filter((s) => s.isWordLike).length);
  }, 0);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A character is in a shot when their name, or its last word, appears in the sentence. */
function mentioned(sentence: string, characters: Character[]): string[] {
  return characters
    .filter((c) => {
      const words = [c.name.trim(), c.name.trim().split(/\s+/).pop() ?? ""].filter((w) => w.length > 2);
      return words.some((w) => new RegExp(`(?<!\\p{L})${escape(w)}(?!\\p{L})`, "iu").test(sentence));
    })
    .map((c) => c.id);
}

export function breakdown(scene: string, characters: Character[] = []): Shot[] {
  return splitSentences(scene).map((sentence) => {
    const framing = first(sentence, FRAMING, "medium");
    const words = countWords(sentence);
    return newShot({
      title: framing[0]!.toUpperCase() + framing.slice(1),
      framing,
      move: first(sentence, MOVE, "static"),
      durationSec: Math.min(8, Math.max(2, Math.round(words / 3) + 1)),
      action: sentence,
      characterIds: mentioned(sentence, characters),
    });
  });
}
