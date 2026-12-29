import type { MediaKind } from '@openhiggsfield/contracts';

/** Validate a shared file before the import writes a project or any of its media. */
export async function inspectSharedMedia(file: Blob) {
  if (file.type.startsWith('image/')) {
    try { (await createImageBitmap(file)).close(); }
    catch { throw Error('A picture in this project could not be decoded. Export the project again.'); }
  } else {
    await lengthOfMedia(file, file.type.startsWith('audio/') ? 'audio' : 'video');
  }
}

/** Browser recordings can omit a finite length until the decoder seeks to the end. */
export function lengthOfMedia(blob: Blob, kind: MediaKind): Promise<number> {
  return new Promise((resolve, reject) => {
    const el = document.createElement(kind === 'audio' ? 'audio' : 'video');
    const url = URL.createObjectURL(blob);
    function finish(error?: string) {
      const seconds = el.duration;
      clearTimeout(timer);
      el.onloadedmetadata = el.ondurationchange = el.onerror = null;
      URL.revokeObjectURL(url);
      if (error) reject(new Error(error));
      else resolve(seconds);
    }
    const timer = setTimeout(() => finish('That file did not open in time.'), 15_000);
    const finite = () => Number.isFinite(el.duration) && el.duration > 0;
    el.preload = 'metadata';
    el.onloadedmetadata = () => {
      if (finite()) finish();
      else {
        el.ondurationchange = () => { if (finite()) finish(); };
        el.currentTime = 1e7;
      }
    };
    el.onerror = () => finish('This browser cannot open that file.');
    el.src = url;
  });
}
