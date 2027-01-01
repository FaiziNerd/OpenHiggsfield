// From OpenHeyGen, ImagineArt and contributors, Apache-2.0. See licenses/openheygen.txt.
export function turns(text: string) {
  const out: { speaker: 0 | 1; text: string }[] = [];
  let speaker: 0 | 1 = 0;
  for (const line of text.split(/\r?\n/)) {
    const label = /^\s*(?:\*\*)?(host|guest)(?:\*\*)?\s*:(?:\*\*)?\s*/i.exec(line);
    if (label) speaker = label[1]!.toLowerCase() === 'guest' ? 1 : 0;
    const value = line.slice(label?.[0].length ?? 0).trim();
    if (!value) continue;
    const previous = out.at(-1);
    if (previous && previous.speaker === speaker && !label) previous.text += ' ' + value;
    else out.push({ speaker, text: value });
  }
  if (!out.length) throw Error('Write dialogue after the speaker names.');
  if (out.length > 200) throw Error('Use up to 200 speaker turns per episode.');
  return out;
}

type Turn = ReturnType<typeof turns>[number];
/** Keeps each pause with its line when lines are added, removed or reworded. */
export function movePauses(before: Turn[], after: Turn[], pauses: number[]) {
  const same = (a?: Turn, b?: Turn) => !!a && !!b && a.speaker === b.speaker && a.text === b.text;
  const most = Math.min(before.length, after.length);
  let head = 0, tail = 0;
  while (head < most && same(before[head], after[head])) head++;
  while (tail < most - head && same(before.at(-1 - tail), after.at(-1 - tail))) tail++;
  const added = after.length - before.length;
  return after.map((_, i) => {
    const old = i >= after.length - tail ? i - added : i < head || added === 0 ? i : -1;
    return pauses[old] ?? 300;
  });
}
