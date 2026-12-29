import { addCreation, lengthOf, sourceIds, type Edit } from '@openhiggsfield/studio-core';
import { ratioOf } from '../local.ts';
import { fileName, save } from '../media.ts';
import { drawFrame, mixSound, Pictures } from './film.ts';

interface Playback {
  edit: Edit;
  canvas: HTMLCanvasElement;
  pictures: Pictures;
  from: number;
  original?: boolean;
  tick: (t: number) => void;
  end: (error?: string) => void;
}

/** Sound-linked edits use one decoded mix and its hardware clock. Seeking starts a fresh source at the playhead. */
export function playTimeline({ edit, canvas, pictures, from, original, tick, end }: Playback) {
  const total = lengthOf(edit);
  const offset = from >= total - 0.001 ? 0 : from;
  const linked = edit.sounds.some(c => c.follow && c.volume > 0 && c.length > 0);
  let alive = true;
  let frame = 0;
  let context: AudioContext | undefined;
  let sound: AudioBufferSourceNode | undefined;

  async function start() {
    let clock = () => performance.now() / 1000;
    if (linked) {
      context = new AudioContext();
      await context.resume();
      if (!alive) return;
      const [buffer] = await Promise.all([
        mixSound({ ...edit, clips: [] }, total),
        ...edit.clips.filter(c => c.kind === 'image').map(c => pictures.image(c))
      ]);
      if (!alive) return;
      if (!buffer) throw new Error('The linked sounds could not be mixed.');
      sound = context.createBufferSource();
      sound.buffer = buffer;
      sound.connect(context.destination);
      clock = () => context!.currentTime;
    }
    const began = clock();
    sound?.start(began, offset);
    const loop = () => {
      if (!alive) return;
      const at = offset + (clock() - began);
      if (at >= total) { tick(0); end(); return; }
      tick(at);
      pictures.play(edit, at, linked);
      void drawFrame(canvas, edit, at, pictures, false, original);
      frame = requestAnimationFrame(loop);
    };
    loop();
  }
  void start().catch(e => { if (alive) end((e as Error).message); });
  return () => {
    alive = false;
    cancelAnimationFrame(frame);
    sound?.stop();
    sound?.disconnect();
    if (context && context.state !== 'closed') void context.close();
    void pictures.pauseAll();
  };
}

export async function exportTimeline(edit: Edit, signal: AbortSignal, progress: (fraction: number) => void, retain?: (draft: Edit) => Promise<Edit>) {
  const total = lengthOf(edit);
  const ratio = ratioOf(edit.aspect);
  const canvas = document.createElement('canvas');
  canvas.width = ratio >= 1 ? 1920 : Math.round(1920 * ratio / 2) * 2;
  canvas.height = Math.round(canvas.width / ratio / 2) * 2;
  const own = new Pictures();
  own.exporting = true;
  try {
    const { writeMovie } = await import('@openhiggsfield/on-device');
    const sound = await mixSound(edit, total);
    if (signal.aborted) return;
    const blob = await writeMovie({ canvas, seconds: total,
      draw: (_, s) => drawFrame(canvas, edit, Math.min(s, total - 0.001), own, true),
      // Opus carries its encoder delay in the MP4. Browsers without support
      // still use the existing AAC or real-time recording fallback.
      sound, preferOpus: true, onProgress: progress, signal });
    if (signal.aborted) return;
    const timeline = retain ? await retain(edit) : edit;
    if (signal.aborted) return;
    await addCreation(blob, {
      kind: 'video', prompt: edit.name, from: 'editor', modelName: 'Editing Room', editId: timeline.id,
      aspect: edit.aspect, duration: String(Math.round(total * 1000) / 1000),
      sourceIds: sourceIds(...[...timeline.clips, ...timeline.sounds].map(clip => clip.assetId)),
    });
    save(blob, fileName(edit.name, blob.type));
  } finally { own.dispose(); }
}
