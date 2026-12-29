import type { Creation } from '@openhiggsfield/contracts';
import { addClip, asset, changeClip, newEdit, setTransition } from '@openhiggsfield/studio-core';
import { lengthOfMedia } from '../../kit/duration.ts';

export interface Sequence {
  name: string;
  aspect: string;
  seconds: number;
  transition: 'cut' | 'fade' | 'black' | 'push';
}

/** Resolve every source before saving a new edit. Reuse the stored blobs on both tracks. */
export async function assemble(items: Creation[], options: Sequence) {
  if (!items.length) throw new Error('Select one or more files.');
  if (!Number.isFinite(options.seconds) || options.seconds < 0.5 || options.seconds > 20) {
    throw new Error('Set the still duration between 0.5 and 20 seconds.');
  }
  let edit = { ...newEdit(options.name.trim() || 'Untitled edit'), aspect: options.aspect };
  let soundEnd = 0;
  for (const item of items) {
    const { assetId, kind } = item;
    const name = (item.title || item.prompt).slice(0, 60) || item.modelName;
    const blob = await asset(assetId);
    if (!assetId || !blob || item.status !== 'done') throw new Error(`${name} is unavailable. Remove it and try again.`);
    const full = kind === 'image' ? 60 : await lengthOfMedia(blob, kind);
    edit = addClip(edit, { assetId, name, kind, full, length: kind === 'image' ? options.seconds : full });
    if (kind === 'audio') {
      edit = changeClip(edit, edit.sounds.at(-1)!.id, { start: soundEnd });
      soundEnd += full;
    } else if (options.transition !== 'cut' && edit.clips.length > 1) {
      const index = edit.clips.length - 2;
      const overlap = Math.min(.5, edit.clips[index]!.length / 3, edit.clips[index + 1]!.length / 3);
      edit = setTransition(edit, index, options.transition, overlap);
    }
  }
  return edit;
}
