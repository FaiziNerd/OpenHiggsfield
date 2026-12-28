export interface Cam { eye: number[]; target: number[]; fov: number; roll?: number; focus?: number; blur?: number }
export type Finish = Record<string, number>;
export const REST_FOV: number;
export class Renderer {
  constructor(canvas: HTMLCanvasElement);
  canvas: HTMLCanvasElement; gl: WebGL2RenderingContext; aspect: number; readonly restDistance: number;
  setDepthRange(near: number, far: number): void;
  setSize(w: number, h: number): void;
  setImage(source: ImageBitmap | HTMLImageElement | HTMLCanvasElement): void;
  setDepth(data: Uint8Array, w: number, h: number, bg?: Uint8Array | null): void;
  setBackgroundColor(source: ImageData | ImageBitmap | HTMLCanvasElement): void;
  sFor(depth: number): number;
  requiredZoom(cams: Cam[], aspect: number): number;
  render(cam: Cam, fx: Finish, time: number): void;
}
