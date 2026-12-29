import type * as Y from 'yjs';

export function editText(text: Y.Text, next: string) {
  const before = text.toString();
  let start = 0, tail = 0;
  while (start < before.length && next[start] === before[start]) start++;
  while (tail < Math.min(before.length, next.length) - start && before.at(-1-tail) === next.at(-1-tail)) tail++;
  text.doc!.transact(() => {
    if (before.length > start + tail) text.delete(start, before.length - start - tail);
    text.insert(start, next.slice(start, next.length - tail));
  });
}
