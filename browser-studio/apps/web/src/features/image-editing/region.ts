import type { Mark } from '@openhiggsfield/studio-core';
import { picture } from '../../kit/media.ts';
import { paint, png, surface } from '../../kit/paint.ts';
import { previewImageEdit } from '../../kit/studio.ts';

export type Mode = 'adjust' | 'erase' | 'prompt';
export interface Changes { brightness: number; contrast: number; saturation: number }
export const initial: Changes = { brightness: 100, contrast: 100, saturation: 100 };

/** Work in source pixels. The alpha mask also clips model outputs and local texture fills. */
export function adjust(pixels: Uint8ClampedArray, values: Changes) {
  const sat = values.saturation / 100;
  for (let i = 0; i < pixels.length; i += 4) {
    const gray = pixels[i]! * .2126 + pixels[i + 1]! * .7152 + pixels[i + 2]! * .0722;
    for (let channel = i; channel < i + 3; channel++) {
      const tone = gray + sat * (pixels[channel]! - gray);
      pixels[channel] = (tone * values.brightness / 100 - 128) * values.contrast / 100 + 128;
    }
  }
}
export function validateArea(alpha: Uint8ClampedArray, erase: boolean) {
  let selected = 0;
  for (let i = 3; i < alpha.length; i += 4) if (alpha[i]! > 20) selected++;
  if (!selected) throw new Error('Select an area with the brush or box.');
  if (erase && selected === alpha.length / 4) throw new Error('Leave some surrounding texture to fill the selection.');
}

export async function revision(source: ImageBitmap, marks: Mark[], mode: Mode, changes: Changes, prompt: string,
  signal: AbortSignal, status: (s: string) => void) {
  const { width, height } = source;
  const mask = surface(width, height);
  paint(mask, marks, true);
  validateArea(mask.getImageData(0, 0, width, height).data, mode === 'erase');
  const original = surface(width, height);
  original.drawImage(source, 0, 0);
  const patch = surface(width, height);
  if (mode === 'adjust') {
    const frame = original.getImageData(0, 0, width, height);
    adjust(frame.data, changes);
    patch.putImageData(frame, 0, 0);
  } else {
    const input = await png(original.canvas);
    let result: Blob;
    if (mode === 'erase') {
      const { eraseArea } = await import('@openhiggsfield/on-device');
      result = await eraseArea(input, mask.canvas, (_, label) => status(label), 'texture');
    } else {
      const guide = surface(width, height);
      guide.fillStyle = '#000';
      guide.fillRect(0, 0, width, height);
      guide.drawImage(mask.canvas, 0, 0);
      result = await previewImageEdit(input, await png(guide.canvas), prompt, signal, status);
    }
    signal.throwIfAborted();
    const photo = await picture(result);
    try { patch.drawImage(photo, 0, 0, width, height); } finally { photo.close(); }
  }
  patch.globalCompositeOperation = 'destination-in';
  patch.drawImage(mask.canvas, 0, 0);
  original.drawImage(patch.canvas, 0, 0);
  return png(original.canvas);
}
