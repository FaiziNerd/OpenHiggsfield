import audioBufferToWav from 'audiobuffer-to-wav';
import { newId, newEdit, previewAsset, saveAnimatic, syncAnimatic, type Clip } from '@openhiggsfield/studio-core';
import type { Media } from '../../kit/media.ts';

export interface Part {
  id: string; start: number; end: number; photo?: string; move: string;
  clip?: Media; error?: string;
}
const round = (s: number) => Math.round(1000 * s) / 1000;
export const seconds = (part: Part) => round(part.end - part.start);
export const needsClip = (part: Part) => !!part.photo && part.move !== 'static' && !part.clip;
export const moves = [['static', 'Still'], ['dolly-in', 'Push in'], ['dolly-out', 'Pull back'], ['arc-left', 'Arc left'], ['tracking', 'Track']] as const;

export function layout(cuts: number[], duration: number, photos: Media[]): Part[] {
  return [0, ...cuts].map((start, i) => ({
    id: newId('part'), start, end: cuts[i] ?? duration, photo: photos[i % photos.length]?.url, move: 'static',
  }));
}
export function equalCuts(duration: number, count: number) {
  const n = Math.min(count, Math.floor(duration / .25));
  return Array.from({ length: Math.max(0, n - 1) }, (_, i) => round((i + 1) * duration / n));
}
export function resize(parts: Part[], i: number, end: number) {
  const next = parts[i + 1], current = parts[i];
  if (!current || !next || !Number.isFinite(end) || round(end - current.start) < .25 || round(next.end - end) < .25 || current.end === end) return parts;
  return parts.map((p, j) => j === i ? { ...p, end: round(end), clip: undefined, error: undefined } :
    j === i + 1 ? { ...p, start: round(end), clip: undefined, error: undefined } : p);
}
export function split(parts: Part[], time: number) {
  const at = round(time);
  const i = parts.findIndex(p => round(at - p.start) >= .25 && round(p.end - at) >= .25);
  if (i < 0 || parts.length >= 12) return parts;
  const part = { ...parts[i]!, clip: undefined, error: undefined };
  return parts.toSpliced(i, 1, { ...part, end: at }, { ...part, id: newId('part'), start: at });
}
export function join(parts: Part[], i: number) {
  const next = parts[i+1];
  if (!parts[i] || !next) return parts;
  return parts.toSpliced(i, 2, { ...parts[i]!, end: next.end, clip: undefined, error: undefined });
}

/** Share one source asset between untouched cuts and keep original audio on a separate track. */
export async function assemble(parts: Part[], source: Media, photos: Media[], aspect: string, sound?: AudioBuffer) {
  const map = new Map<Blob, ReturnType<typeof previewAsset>>();
  const retain = (file: Blob) => {
    if (!map.has(file)) map.set(file, previewAsset(file));
    return map.get(file)!.id;
  };
  const full = parts.at(-1)?.end;
  if (!full) throw Error('Choose a reference and find cuts first.');
  try {
    const timeline = { ...newEdit('Match cuts · ' + source.name), aspect };
    timeline.clips = parts.map((p, i): Clip => {
      const media = p.photo ? p.clip ?? photos.find(photo => photo.url === p.photo) : source;
      if (!media || needsClip(p)) throw Error('Prepare segment ' + (i+1) + ' before continuing.');
      const kind = media.kind === 'video' ? 'video' : 'image';
      return { id: newId('clip'), assetId: media.assetId ?? retain(media.blob), kind,
        start: p.start, from: media === source ? p.start : 0, full: media === source ? full : seconds(p),
        name: (i + 1) + ' · ' + media.name, length: seconds(p), volume: 0 };
    });
    if (sound) {
      const wav = new Blob([audioBufferToWav(sound)], { type: 'audio/wav' });
      timeline.sounds.push({ id: newId('clip'), assetId: retain(wav), name: 'Reference sound', kind: 'audio',
        start: 0, from: 0, length: full, full: sound.duration, volume: 1, follow: { delay: 0 } });
    }
    return await saveAnimatic(syncAnimatic(timeline));
  } finally { for (const file of map.values()) file.release(); }
}
