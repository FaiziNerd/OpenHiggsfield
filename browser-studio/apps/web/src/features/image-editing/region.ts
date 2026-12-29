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

// Center both layers in the same square. Unpad the result with this exact
// rectangle so even a very wide input keeps its original selection coordinates.
export function fitSelection(width: number, height: number) {
  const scale = 512 / Math.max(width,height);
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  return { x:Math.floor((512 - w) / 2), y:Math.floor((512 - h) / 2), w, h };
}

export async function revision(source: ImageBitmap, marks: Mark[], mode: Mode, changes: Changes, prompt: string,
  signal: AbortSignal, status: (s: string) => void, strength?: number) {
  const { width, height } = source;
  if (strength !== undefined && width * height > 24_000_000) throw Error('Choose a picture of 24 megapixels or less.');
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
  } else if (mode === 'prompt' && strength !== undefined) {
    const {x,y,w,h} = fitSelection(width,height);
    const pad = (canvas: HTMLCanvasElement) => {
      const result = surface(512,512);
      result.fillStyle = '#000';
      result.fillRect(0,0,512,512);
      result.imageSmoothingQuality = 'high';
      result.drawImage(canvas,x,y,w,h);
      return result;
    };
    const guide = pad(mask.canvas);
    const gray = guide.getImageData(0,0,512,512).data;
    if (!gray.some((value,i)=>i%4===0 && value>20)) throw Error('Draw a larger selection for this model.');
    const [image,selection] = await Promise.all([png(pad(original.canvas).canvas), png(guide.canvas)]);
    const result = await previewImageEdit(image, selection, prompt, signal, status, strength);
    signal.throwIfAborted();
    const photo = await picture(result);
    try {
      if(photo.width !== 512 || photo.height !== 512) throw Error('The edited picture has the wrong size. Check your model and try again.');
      patch.drawImage(photo,x,y,w,h,0,0,width,height);
    } finally { photo.close(); }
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
