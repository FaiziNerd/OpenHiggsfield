import type { Framing } from '@openhiggsfield/studio-core';
import { Button, Range, Segments } from '@openhiggsfield/ui';
import { RotateCcw } from 'lucide-react';

export const centered: Framing = { mode: 'fill', x: 50, y: 50, zoom: 100 };
export const shapes = ['16:9', '9:16', '1:1', '4:5', '21:9'];

/** The focal point is a percentage of the excess (cropped or empty) space.
 * Stored values therefore work across different preview and export dimensions. */
export function frameBox(w: number, h: number, W: number, H: number, framing?: Framing) {
  const fit = Math.min(W / w, H / h);
  const fill = Math.max(W / w, H / h);
  // Edits created before manual framing used a small tolerance for matching ratios.
  const scale = framing ? (framing.mode === 'fill' ? fill : fit) * framing.zoom / 100 : fill / fit < 1.08 ? fill : fit;
  const width = w * scale, height = h * scale;
  return { left: (W - width) * (framing?.x ?? 50) / 100, top: (H - height) * (framing?.y ?? 50) / 100, width, height };
}

export function paintFramed(g: CanvasRenderingContext2D, source: CanvasImageSource, w: number, h: number, framing?: Framing) {
  const { width: W, height: H } = g.canvas;
  const box = frameBox(w, h, W, H, framing);
  if (framing?.mode === 'blur' && (box.width < W || box.height < H)) {
    const bg = frameBox(w, h, W, H, { ...centered, zoom: 120 });
    g.save();
    g.globalAlpha = .66;
    if (typeof g.filter === 'string') g.filter = `blur(${Math.max(2, Math.min(W, H) / 36)}px)`;
    g.drawImage(source, bg.left, bg.top, bg.width, bg.height);
    g.restore();
  }
  g.drawImage(source, box.left, box.top, box.width, box.height);
}

export function FramingControls({ value, change, label = 'Reframe' }: { value?: Framing; label?: string; change: (next: Framing | undefined, group?: boolean) => void }) {
  const frame = value ?? centered;
  return <div className="stack framing-controls">
    <div className="row between"><strong>{label}</strong>
      <Button size="small" tone="plain" disabled={!value} onClick={() => change(undefined)}><RotateCcw size={12} />Reset</Button>
    </div>
    <Segments label="Framing" value={value?.mode ?? ''} options={[['fill', 'Fill'], ['fit', 'Fit'], ['blur', 'Blur']]}
      onChange={(mode) => { if (mode) change({ ...frame, mode, zoom: 100 }); }} />
    {value ? <>
      <Range label="Zoom" min={100} max={300} value={frame.zoom} show={frame.zoom + '%'} onChange={(zoom) => change({ ...frame, zoom }, true)} />
      <Range label="Horizontal position" min={0} max={100} value={frame.x} show={frame.x + '%'} onChange={(x) => change({ ...frame, x }, true)} />
      <Range label="Vertical position" min={0} max={100} value={frame.y} show={frame.y + '%'} onChange={(y) => change({ ...frame, y }, true)} />
      <p className="small dim">Position shifts the crop or the borders. Zoom in to adjust both axes.</p>
    </> : <p className="small dim">Automatic fit. Choose Fill to crop, Fit for black borders or Blur to soften the edges.</p>}
  </div>;
}
