export const WORK_MAX: number;
export function fitWithin(w: number, h: number, max: number): { w: number; h: number; scaled: boolean };
export function upscaleCheck(w: number, h: number, factor: number): { ok: boolean; message?: string };
export function modnetSize(w: number, h: number): { w: number; h: number };
export function resizeChannel(src: ArrayLike<number>, sw: number, sh: number, dw: number, dh: number): Uint8Array;
export function planTiles(w: number, h: number, core: number, pad: number): { x: number; y: number; w: number; h: number; sx: number; sy: number; sw: number; sh: number }[];
