import { fileName } from '../../kit/media.ts';
import { png, surface } from '../../kit/paint.ts';
import { composite, frame, type Layer } from './stack.ts';

const encoder = new TextEncoder();
const table = Uint32Array.from({ length: 256 }, (_, i) => {
  let c = i; for (let bit = 0; bit < 8; bit++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; return c;
});
function crc32(bytes: Uint8Array) {
  let c = 0xffffffff; for (const b of bytes) c = (c >>> 8) ^ table[(c ^ b) & 255]!; return (c ^ 0xffffffff) >>> 0;
}
/** Classic ZIP, stored entries only. PNG data is already compressed. */
export async function archive(files: [string, Blob][], type = 'application/zip') {
  const parts: BlobPart[] = []; const directory: BlobPart[] = []; let offset = 0; let length = 0;
  for (const [path, blob] of files) {
    const name = encoder.encode(path); const crc = crc32(new Uint8Array(await blob.arrayBuffer()));
    const local = new DataView(new ArrayBuffer(30)); const central = new DataView(new ArrayBuffer(46));
    local.setUint32(0, 0x04034b50, true); central.setUint32(0, 0x02014b50, true); central.setUint16(4, 20, true);
    local.setUint16(4, 20, true); local.setUint16(6, 0x800, true); local.setUint16(12, 33, true);
    local.setUint32(14, crc, true); local.setUint32(18, blob.size, true); local.setUint32(22, blob.size, true); local.setUint16(26, name.length, true);
    new Uint8Array(central.buffer, 6, 26).set(new Uint8Array(local.buffer, 4)); central.setUint32(42, offset, true);
    parts.push(local, name, blob); directory.push(central, name);
    offset += 30 + name.length + blob.size; length += 46 + name.length;
    if (offset + length > 0xffffffff || files.length >= 65535) throw new Error('Too many layers for one file.');
  }
  const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, length, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end], { type });
}
const escapeName = (s: string) => s.replace(/[\x00-\x1f]/g, ' ').replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export type Format = 'png' | 'zip' | 'ora';
export async function exportLayers(layers: Layer[], width: number, height: number, format: Format) {
  const scene = surface(width, height); const files: [string, Blob][] = [];
  if (format === 'zip') {
    for (const [i, l] of layers.entries()) {
      scene.clearRect(0, 0, width, height); composite(scene, [{ ...l, visible: true }]);
      files.push([`${i + 1}-${fileName(l.name, 'image/png')}`, await png(scene.canvas)]);
    }
    return archive(files);
  }
  composite(scene, layers); const flat = await png(scene.canvas); if (format === 'png') return flat;
  const mime = 'image/openraster'; files.push(['mimetype', new Blob([mime])], ['mergedimage.png', flat]);
  const factor = Math.min(1, 256 / Math.max(width, height));
  const thumb = surface(Math.max(1, Math.round(width * factor)), Math.max(1, Math.round(height * factor)));
  thumb.drawImage(scene.canvas, 0, 0, thumb.canvas.width, thumb.canvas.height); files.push(['Thumbnails/thumbnail.png', await png(thumb.canvas)]);
  const rows: string[] = [];
  for (const [i, l] of layers.entries()) {
    const f = frame(l); const src = `data/layer${i}.png`; const g = surface(f.width, f.height);
    g.imageSmoothingQuality = 'high'; g.drawImage(l.image, 0, 0, f.width, f.height); files.push([src, await png(g.canvas)]);
    rows.push(`<layer name="${escapeName(l.name)}" src="${src}" x="${f.x}" y="${f.y}" opacity="${l.opacity}" visibility="${l.visible ? 'visible' : 'hidden'}" composite-op="svg:src-over"/>`);
  }
  files.push(['stack.xml', new Blob([`<?xml version="1.0" encoding="UTF-8"?><image version="0.0.3" w="${width}" h="${height}"><stack>${rows.join('')}</stack></image>`])]);
  return archive(files, mime);
}
