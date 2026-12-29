// Source pixels come from the browser's sRGB canvas. Output is limited-range
// BT.2020 non-constant luminance with ST 2084 transfer and 203-nit white.
export const hdrColor = { primaries: 'bt2020', transfer: 'pq', matrix: 'bt2020-ncl', fullRange: false } as const;
const linear = Float32Array.from({ length: 256 }, (_, index) => {
  const x = index / 255;
  return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
});
const pq = Float32Array.from({ length: 65536 }, (_, index) => {
  const y = (203 * index / 65535 / 10000) ** (2610 / 16384);
  return ((3424 / 4096 + y * 2413 / 128) / (1 + y * 2392 / 128)) ** (2523 / 32);
});
const encode = (light: number) => pq[Math.min(65535, Math.round(light * 65535))]!;

export function toPQ(data: Uint8ClampedArray, width: number, height: number) {
  if (width % 2 || height % 2 || width * height * 4 !== data.length) throw Error('Choose a picture with even sides.');
  const count = width * height;
  const pixels = new Uint16Array(count * 3 / 2);
  for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) {
    let cb = 0, cr = 0;
    for (let p = 0; p < 4; ++p) {
      const at = (y + (p >> 1)) * width + x + (p & 1);
      const r = linear[data[4 * at]!]!, g = linear[data[4 * at + 1]!]!, b = linear[data[4 * at + 2]!]!;
      const red = encode(.627404 * r + .329283 * g + .043313 * b);
      const green = encode(.069097 * r + .919540 * g + .011363 * b);
      const blue = encode(.016391 * r + .088013 * g + .895596 * b);
      const luma = .2627 * red + .678 * green + .0593 * blue;
      pixels[at] = Math.round(64 + 876 * luma);
      cb += (blue - luma) / 1.8814;
      cr += (red - luma) / 1.4746;
    }
    const at = count + (y / 2) * (width / 2) + x / 2;
    pixels[at] = Math.round(512 + 224 * cb);
    pixels[at + count / 4] = Math.round(512 + 224 * cr);
  }
  return pixels;
}

// mp4-muxer 5.2.2 leaves extended color values unspecified. Fill only the two
// configuration boxes in the freshly muxed VP9 sample description, never mdat.
export function labelPQ(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let config = false, color = false;
  function boxes(start: number, end: number) {
    for (let at = start; at + 8 <= end;) {
      const size = view.getUint32(at);
      if (size < 8 || size > end - at) throw Error('Invalid MP4 metadata.');
      const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
      if (['moov','trak','mdia','minf','stbl'].includes(type)) boxes(at + 8, at + size);
      else if (type === 'stsd') boxes(at + 16, at + size);
      else if (type === 'vp09') boxes(at + 86, at + size);
      else if (type === 'vpcC' && size >= 20 && bytes[at + 12] === 2 && bytes[at + 14]! >> 4 === 10) {
        bytes.set([0xa2, 9, 16, 9], at + 14);
        config = true;
      } else if (type === 'colr' && size >= 19 && view.getUint32(at + 8) === 0x6e636c78) {
        bytes.set([0,9,0,16,0,9,0], at + 12);
        color = true;
      }
      at += size;
    }
  }
  boxes(0, bytes.length);
  if (!config || !color) throw Error('This browser could not write 10-bit PQ metadata.');
}
