/** Word counts and line breaks for every script, including those written without spaces between words. */
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
/** Small kana, long marks and repeat marks belong to the character before them. */
const JOINED = /^[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮー々ゝゞヽヾ]/;
const OPENING = /^[\p{Ps}\p{Pi}]/u;
let segmenter: Intl.Segmenter | undefined;
const segments = (text: string) => Array.from((segmenter ??= new Intl.Segmenter(undefined, { granularity: 'word' })).segment(text));

/** Counts the words someone would speak. Text with spaces counts as it always has. */
export const countWords = (text: string) => text.trim().split(/\s+/).reduce((sum, word) =>
  sum + (UNSPACED.test(word) ? Math.max(1, segments(word).filter((s) => s.isWordLike).length) : 1), 0);

/** The places where a run without spaces can break. Closing punctuation and small kana stay with the word before them, opening punctuation with the word after. */
function pieces(run: string): string[] {
  if (!UNSPACED.test(run)) return [run];
  const out: string[] = []; let open = false;
  for (const { segment, isWordLike } of segments(run)) {
    const opens = OPENING.test(segment);
    if (out.length && (open || JOINED.test(segment) || !(isWordLike || opens))) out[out.length - 1] += segment; else out.push(segment);
    open = opens || (open && !isWordLike);
  }
  return out;
}

/** Fits one line of text into rows no wider than `max`. A single word wider than that breaks between characters. */
export function wrapLine(text: string, max: number, width: (row: string) => number): string[] {
  const rows: string[] = []; let row = '';
  for (const word of text.split(' ')) {
    let gap = row ? ' ' : '';
    for (const piece of pieces(word)) {
      const next = row + gap + piece; gap = '';
      if (width(next) <= max) { row = next; continue; }
      if (row) rows.push(row);
      row = '';
      if (width(piece) <= max) { row = piece; continue; }
      for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(piece)) {
        if (row && width(row + segment) > max) { rows.push(row); row = ''; }
        row += segment;
      }
    }
  }
  return [...rows, row];
}
