import type { Caption } from './library.ts';
import { newId } from './store.ts';

const invalid = () => new Error('Check the caption text and times in this file.');
function milliseconds(time: string) {
  const m = /^(?:(\d+):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/.exec(time);
  if (!m) throw invalid();
  const ms = ((Number(m[1] ?? 0) * 60 + Number(m[2])) * 60 + Number(m[3])) * 1000 + Number(m[4]);
  if (!Number.isSafeInteger(ms)) throw invalid();
  return ms;
}
/** Keep visible text, including line breaks. Ignore layout, cue identifiers and cues that show nothing. */
export function parseCaptions(file: string): Caption[] {
  const blocks = file.replace(/\r\n?/g, '\n').trim().split(/\n(?:[ \t]*\n)+/);
  const vtt = /^WEBVTT(?:\s|$)/.test(blocks[0]!);
  if (vtt && !blocks[0]!.includes('-->')) blocks.shift();
  const captions: Caption[] = [];
  for (const block of blocks) {
    if (vtt && /^(NOTE|STYLE|REGION)(?:\s|$)/.test(block)) continue;
    const lines = block.split('\n'); if (!lines[0]!.includes('-->')) lines.shift();
    const times = /^\s*(\S+)\s*-->\s*(\S+)(?:\s+.*)?$/.exec(lines.shift() ?? '');
    if (!times) throw invalid();
    const start = milliseconds(times[1]!); const end = milliseconds(times[2]!);
    const text = lines.join('\n').replace(/<\/?(?:[a-z][^>]*|\d[\d:.]*)>/gi, '')
      // Many SRT files place a line with "{\an8}" and similar codes. Players never show them.
      .replace(/\{\\[^{}\n]*\}/g, '').replaceAll('&nbsp;', ' ').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&').trim();
    if (end <= start) throw invalid();
    if (!text) continue;
    captions.push({ id: newId('caption'), start: start / 1000, length: (end - start) / 1000, text });
  }
  if (!captions.length) throw invalid();
  return captions.sort((a, b) => a.start - b.start);
}
export function writeCaptions(captions: Caption[], format: 'srt' | 'vtt') {
  const vtt = format === 'vtt'; const pad = (v: number, digits = 2) => String(v).padStart(digits, '0');
  const stamp = (s: number) => {
    const ms = Math.round(s * 1000);
    return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}${vtt ? '.' : ','}${pad(ms % 1000, 3)}`;
  };
  return (vtt ? 'WEBVTT\n\n' : '') + captions.toSorted((a, b) => a.start - b.start).map((c, i) => {
    const plain = c.text.trim().replace(/\n(?:[ \t]*\n)+/g, '\n');
    // Players show SRT text exactly as written. Only WebVTT has escapes.
    const text = vtt ? plain.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') : plain;
    if (!text) throw new Error('Fill in or remove empty captions first.');
    return `${vtt ? '' : (i + 1) + '\n'}${stamp(c.start)} --> ${stamp(c.start + c.length)}\n${text}\n`;
  }).join('\n');
}
