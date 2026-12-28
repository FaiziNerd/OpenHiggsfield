import { arrow, bounds, pixelsAt, type Mark } from '@openhiggsfield/studio-core';
import { LIMIT, picture } from './media.ts';

export function surface(width: number, height: number) {
  const c = document.createElement('canvas'); c.width = width; c.height = height;
  const g = c.getContext('2d'); if (!g) throw new Error('This browser could not draw the picture.');
  return g;
}
export const png = (c: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) => c.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not save this picture. Try a smaller one.')), 'image/png'));

/** Render onto a transparent surface. Erasing can only affect earlier marks. */
export function paint(g: CanvasRenderingContext2D, marks: Mark[], mask = false) {
  const { width: w, height: h } = g.canvas;
  g.save(); g.lineCap = g.lineJoin = 'round';
  for (const m of marks) {
    const a = pixelsAt(m.points[0]!, w, h); const b = pixelsAt(m.points.at(-1)!, w, h);
    const size = m.size * Math.min(w, h) / 1000;
    g.globalCompositeOperation = m.tool === 'eraser' ? 'destination-out' : 'source-over';
    g.strokeStyle = g.fillStyle = m.colour; g.lineWidth = size; g.beginPath();
    if (m.tool === 'brush' || m.tool === 'eraser') {
      g.moveTo(a.x, a.y);
      if (m.points.length === 1) { g.arc(a.x, a.y, size / 2, 0, 2 * Math.PI); g.fill(); continue; }
      for (const p of m.points) g.lineTo(p.x * w, p.y * h);
    } else if (m.tool === 'arrow' || m.tool === 'curve') {
      const { control, left, right } = arrow(a, b, size, m.tool === 'curve' ? m.bend ?? -0.5 : 0);
      g.moveTo(a.x, a.y); g.quadraticCurveTo(control.x, control.y, b.x, b.y);
      g.moveTo(left.x, left.y); g.lineTo(b.x, b.y); g.lineTo(right.x, right.y);
    } else if (m.tool === 'text') {
      g.font = `bold ${size * 5}px sans-serif`; g.textBaseline = 'top';
      g.fillText(m.text ?? '', a.x, a.y); continue;
    } else {
      const { x, y, width, height } = bounds(a, b);
      if (mask) { g.fillRect(x, y, width, height); continue; }
      if (m.tool === 'box') g.rect(x, y, width, height);
      else g.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
    }
    g.stroke();
  }
  g.restore();
}

export async function flatten(original: Blob, marks: Mark[]) {
  const image = await picture(original);
  try {
    const g = surface(image.width, image.height); paint(g, marks);
    g.globalCompositeOperation = 'destination-over'; g.drawImage(image, 0, 0);
    const blob = await png(g.canvas);
    if (blob.size > LIMIT) throw new Error('The marked picture is over 100 MB. Try a smaller one.');
    return blob;
  } finally { image.close(); }
}
