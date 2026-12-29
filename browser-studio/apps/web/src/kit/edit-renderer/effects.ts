import type { Surface, Texture } from 'glfx';
import { momentAt, type Moment } from '@openhiggsfield/studio-core';

/** One replaceable glfx.js adapter per preview or export. Keep GPU resources off the timeline. */
export class EffectPass {
  private surface?: Surface;
  private texture?: Texture;
  private disposed = false;

  async prepare() {
    if (this.surface || this.disposed) return;
    const { default: fx } = await import('glfx');
    if (!this.disposed) this.surface ??= fx.canvas();
  }

  paint(g: CanvasRenderingContext2D, moments: Moment[], t: number) {
    const fx = this.surface;
    if (!fx || this.disposed) return;
    const { width: w, height: h } = g.canvas;
    if (!this.texture) this.texture = fx.texture(g.canvas);
    else this.texture.loadContentsOf(g.canvas);
    fx.draw(this.texture);
    const corners = [0, 0, w, 0, w, h, 0, h];
    for (const m of moments) {
      const step = momentAt(m, t);
      if (!step?.power) continue;
      const { kind, power: p, x, y } = step;
      if (kind === 'light') fx.brightnessContrast(p * 0.38, Math.abs(p) * 0.08);
      if (kind === 'colour') fx.hueSaturation(0, p > 0 ? p * 0.55 : p).vibrance(Math.max(0, p * 0.4));
      if (kind === 'focus') fx.tiltShift(0, h * y, w, h * y, Math.min(w, h) * p * 0.04, h * 0.36);
      if (kind === 'camera') {
        const zoom = 1 + p * 1.25;
        fx.perspective(corners, corners.map((value, i) => {
          const center = i % 2 ? h * y : w * x;
          return center + (value - center) * zoom;
        }));
      }
      if (kind === 'angle') {
        const left = Math.max(0, p) * h * 0.32;
        const right = Math.max(0, -p) * h * 0.32;
        fx.perspective(corners, [0, -left, w, -right, w, h + right, 0, h + left]);
      }
    }
    fx.update();
    if (fx.getContext('webgl')?.isContextLost()) throw new Error('The graphics device stopped responding.');
    g.drawImage(fx, 0, 0);
  }

  dispose() {
    this.disposed = true;
    this.texture?.destroy();
    this.surface?.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
    this.texture = undefined;
    this.surface = undefined;
  }
}
