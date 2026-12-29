/** Work that this browser does by itself. Loaded only when a page needs it. */
import type { Finish } from './finish.ts';
export type Tell = (fraction: number, words: string) => void;
export interface ClipOptions { move: string; seconds: number; strength?: number; aspect?: string; finish?: string; long?: number; quickDepth?: boolean }
export const ratioOf = (aspect: string, fallback = 16 / 9) => { const [w, h] = aspect.split(':').map(Number); return w && h ? w / h : fallback; };
/** Turns a photo into a video with a moving camera. Nothing is uploaded. */
export async function cameraClip(photo: Blob, { move, seconds, strength = 1, aspect, finish = 'clean', long = 1280, quickDepth = false }: ClipOptions, tell?: Tell, signal?: AbortSignal): Promise<Blob> {
  const { PhotoStage, guessDepth, measureDepth, FINISHES, writeMovie, movieSize } = await import('@openhiggsfield/on-device'); const image = await createImageBitmap(photo); const canvas = document.createElement('canvas'); const size = movieSize(aspect ? ratioOf(aspect) : image.width / image.height, long); canvas.width = size.width; canvas.height = size.height;
  const stage = new PhotoStage(canvas); try { tell?.(0.02, 'Reading the picture'); let depth = guessDepth(image); if (!quickDepth) try { depth = await measureDepth(image, (f, w) => tell?.(f * 0.4, w)); } catch { /* The quick guess still works without the small model. */ } stage.load(image, depth); stage.resize(size.width, size.height); const fx: Finish | undefined = FINISHES.find((f) => f.id === finish)?.fx; return await writeMovie({ canvas, seconds, draw: (t) => stage.drawMove(move, t, { strength, ...(fx ? { finish: fx } : {}), time: t * seconds }), onProgress: (f) => tell?.(0.4 + f * 0.6, 'Writing the video'), ...(signal ? { signal } : {}) }); } finally { stage.dispose(); image.close(); }
}
