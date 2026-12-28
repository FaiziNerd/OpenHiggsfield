import { FFmpeg } from '@ffmpeg/ffmpeg';

const core = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm/ffmpeg-core.';
const digests = {
  js: '67a48f11645f85439f3fde4f2119042c16b374b910206b7a7a24f342e28dcae3',
  wasm: '9f57947a5bd530d8f00c5b3f2cb2a3492faa7e5d823315342d6a8656d0a6b7b7'
};
async function read(extension: keyof typeof digests, signal: AbortSignal) {
  const response = await fetch(core + extension, { signal, credentials: 'omit', redirect: 'error' });
  if (!response.ok) throw Error('The FFmpeg download failed.');
  const data = await response.arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  if (Array.from(hash, n => n.toString(16).padStart(2, '0')).join('') !== digests[extension]) throw Error('FFmpeg verification failed.');
  return new Blob([data], { type: extension === 'js' ? 'text/javascript' : 'application/wasm' });
}
export type Mode = '30' | '48' | '60' | 'hdr' | 'dub';
export function conversion(mode: Mode, seconds: number) {
  const hdr = mode === 'hdr';
  const opts = hdr ? [
    '-vf', 'zscale=pin=bt709:tin=bt709:min=bt709:p=bt2020:t=smpte2084:m=bt2020nc:npl=203,format=yuv420p10le',
    '-color_primaries', 'bt2020', '-color_trc', 'smpte2084', '-colorspace', 'bt2020nc'
  ] : mode === 'dub' ? [] : ['-vf', 'tpad=stop_mode=clone:stop_duration=0.25,minterpolate=fps=' + mode + ':mi_mode=mci:mc_mode=aobmc'];
  return ['-i', 'source', ...(mode === 'dub' ? ['-i', 'voice'] : []), '-map', '0:v:0', '-map', mode === 'dub' ? '1:a:0' : '0:a?',
    ...opts, '-t', String(seconds), '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '18',
    '-pix_fmt', hdr ? 'yuv420p10le' : 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart', 'out.mp4'];
}

export async function convert(clip: Blob, mode: Mode, signal: AbortSignal, status: (s: string) => void, voice?: Blob) {
  const engine = new FFmpeg();
  const stop = () => engine.terminate();
  const urls: string[] = [];
  signal.addEventListener('abort', stop);
  try {
    status('Loading FFmpeg · 32 MB');
    const blobs = await Promise.all([read('js', signal), read('wasm', signal)]);
    signal.throwIfAborted();
    for (const blob of blobs) urls.push(URL.createObjectURL(blob));
    await engine.load({ coreURL: urls[0], wasmURL: urls[1] });
    await engine.writeFile('source', new Uint8Array(await clip.arrayBuffer()));
    if (voice) await engine.writeFile('voice', new Uint8Array(await voice.arrayBuffer()));
    // This core can return -1 after a successful probe. Validate the output itself.
    await engine.ffprobe(['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', '-o', 'duration', 'source']);
    const seconds = Number(await engine.readFile('duration', 'utf8'));
    if (!Number.isFinite(seconds) || seconds <= 0) throw Error('Could not read the duration of this clip.');
    engine.on('progress', ({ progress }) => status('Encoding · ' + Math.max(0, Math.min(99, Math.round(progress * 100))) + '%'));
    status('Encoding');
    if (await engine.exec(conversion(mode, seconds))) throw Error('Encoding failed. Try a shorter clip with even dimensions.');
    const data = await engine.readFile('out.mp4');
    if (typeof data === 'string' || !data.length) throw Error('FFmpeg produced no video.');
    return new Blob([new Uint8Array(data)], { type: 'video/mp4' });
  } finally {
    signal.removeEventListener('abort', stop);
    stop();
    urls.forEach(url => URL.revokeObjectURL(url));
  }
}
