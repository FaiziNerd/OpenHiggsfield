type Source = ImageBitmap | HTMLCanvasElement | HTMLImageElement;
export function toCanvas(source: Source, maxSide: number): HTMLCanvasElement;
export function refine(data: Uint8Array, w: number, h: number): { data: Uint8Array; w: number; h: number };
export function backgroundLayer(source: Source, depth: Uint8Array, w: number, h: number): { bgDepth: Uint8Array; bgColor: ImageData };
export function heuristicDepth(source: Source): { data: Uint8Array; w: number; h: number };
export function depthStats(data: Uint8Array, w: number, h: number): { subject: number; near: number; far: number };
