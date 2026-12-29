import { createFile, MP4BoxBuffer } from 'mp4box';
import { movement } from './interpolate.ts';
import { writeMovie } from './movie.ts';
import { mixAudio, type MixSettings } from './sound-mix.ts';

export type Mode = '30' | '48' | '60' | 'hdr' | 'dub';

export function mediaEvent(video: HTMLVideoElement, name: 'loadeddata' | 'seeked', signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      video.removeEventListener(name, ready);
      video.removeEventListener('error', bad);
      signal.removeEventListener('abort', cancel);
    };
    const ready = () => { cleanup(); resolve(); };
    const bad = () => { cleanup(); reject(Error('Choose a short clip that plays in this browser.')); };
    const cancel = () => { cleanup(); reject(signal.reason); };
    const timer = setTimeout(bad, 30000);
    video.addEventListener(name, ready);
    video.addEventListener('error', bad);
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) cancel();
  });
}

export function readCadence(data: ArrayBuffer) {
  if (data.byteLength < 12 || new DataView(data).getUint32(4) !== 0x66747970) return;
  const file = createFile(false);
  try {
    file.appendBuffer(MP4BoxBuffer.fromArrayBuffer(data, 0), true);
    file.flush();
    const info = file.getInfo();
    const track = info.videoTracks[0];
    if (!track) return;
    const samples = file.getTrackSamplesInfo(track.id);
    if (!samples.length || !track.timescale) return;
    const times = samples.map(s => s.cts / track.timescale).sort((a,b) => a - b);
    const first = times[0]!;
    const duration = samples.reduce((end,s) => Math.max(end, (s.cts + s.duration) / track.timescale), first) - first;
    return { times: times.map(t => t - first), duration, audio: info.audioTracks.length > 0 };
  } catch { return; }
}

async function soundtrack(data: ArrayBuffer, required: boolean) {
  const audio = new OfflineAudioContext(2, 1, 48000);
  try { return await audio.decodeAudioData(data); }
  catch {
    if (required) throw Error('The audio track could not be decoded. Try another clip or recording.');
    return null;
  }
}

export async function convert(clip: Blob, mode: Mode, signal: AbortSignal, status: (s: string) => void, voice?: Blob, mix?: MixSettings) {
  signal.throwIfAborted();
  if (mode === 'dub' && !voice) throw Error('Choose a replacement recording.');
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const url = URL.createObjectURL(clip);
  try {
    status('Reading your video');
    const ready = mediaEvent(video, 'loadeddata', signal);
    video.src = url;
    await ready;
    if (!Number.isFinite(video.duration) || video.duration <= 0) throw Error('Choose a video with a known duration.');
    const bytes = await clip.arrayBuffer();
    const source = readCadence(bytes);
    // Encoders pad the last audio packet. Do not let that padding change the
    // video cadence or accumulate a delay on every subsequent export.
    const seconds = source?.duration && Math.abs(source.duration-video.duration)<.1 ? source.duration : video.duration;
    const original = async () => source?.audio === false ? null : soundtrack(bytes, source?.audio === true);
    let sound: AudioBuffer | null;
    if (mode === 'dub') {
      sound = await soundtrack(await voice!.arrayBuffer(), true);
      if (mix && sound) {
        status('Mixing both tracks');
        sound = await mixAudio(mix.original ? await original() : null, sound, seconds, mix);
      }
    } else sound = await original();
    signal.throwIfAborted();
    const width = video.videoWidth & ~1;
    const height = video.videoHeight & ~1;
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const ctx = canvas.getContext('2d', { willReadFrequently:true });
    if (!ctx || !width || !height) throw Error('This browser could not read the video dimensions.');
    const smooth = mode !== 'hdr' && mode !== 'dub';
    const sourceFps = source ? Math.max(1, source.times.length / seconds) : 30;
    const fps = smooth ? Number(mode) : sourceFps;
    const times = source?.times ?? Array.from({ length: Math.ceil(seconds * sourceFps) }, (_, i) => i / sourceFps);
    const frame = async (index: number) => {
      const time = times[index]!;
      const next = times[index + 1] ?? seconds;
      const center = Math.min((time + next) / 2, seconds - .00001);
      if (Math.abs(center - video.currentTime) > .00001) {
        const seek = mediaEvent(video, 'seeked', signal);
        video.currentTime = center;
        await seek;
      }
      signal.throwIfAborted();
      ctx.drawImage(video, 0, 0, width, height);
      return ctx.getImageData(0, 0, width, height);
    };
    let index = -1;
    let previous: ImageData, next: ImageData | undefined;
    let tween: ReturnType<typeof movement> | undefined;
    const output = ctx.createImageData(width, height);
    async function draw(_part: number, time: number) {
      let at = Math.max(index, 0);
      while (at + 1 < times.length && times[at + 1]! <= time + 1e-6) ++at;
      if (at !== index) {
        previous = at === index + 1 && next ? next : await frame(at);
        next = undefined;
        tween = undefined;
        index = at;
      }
      const begin = times[at]!, end = times[at + 1];
      if (smooth && end !== undefined && time > begin + 1e-6) {
        next ??= await frame(at + 1);
        tween ??= movement(previous.data, next.data, width, height);
        output.data.set(tween((time - begin) / (end - begin)));
        ctx!.putImageData(output, 0, 0);
      } else ctx!.putImageData(previous, 0, 0);
    }
    return await writeMovie({ canvas, seconds, fps, draw, sound, pq: mode === 'hdr', preferOpus:true, signal,
      onProgress: progress => status('Encoding · ' + Math.round(progress * 100) + '%') });
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
