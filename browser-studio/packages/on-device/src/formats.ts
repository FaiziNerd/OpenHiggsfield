// Which kinds of movie can this browser write? Ask its encoders rather than
// guess from its name: Linux builds often leave H.264 out, and older computers
// cannot encode AV1.

export type MovieFormat = 'h264' | 'webm' | 'av1';
type Family = 'avc' | 'vp9' | 'av1';
export const MOVIE_FORMATS: Record<MovieFormat, { name: string; about: string; family: Family }> = {
  h264: { name: 'MP4 · H.264', about: 'Opens in almost every player and editor', family: 'avc' },
  webm: { name: 'WebM · VP9', about: 'For web pages and open-source editors', family: 'vp9' },
  av1: { name: 'MP4 · AV1', about: 'Usually the smallest file, for recent players', family: 'av1' },
};
/** `share` of the H.264 bitrate that gives a similar picture. Codecs are listed from the lowest level up. */
const FAMILIES: Record<Family, { share: number; codecs: string[] }> = {
  avc: { share: 1, codecs: ['avc1.640028', 'avc1.4d0028', 'avc1.42002a', 'avc1.42001f', 'avc1.640033', 'avc1.640034'] },
  vp9: { share: .7, codecs: ['vp09.00.40.08', 'vp09.00.41.08', 'vp09.00.51.08'] },
  av1: { share: .5, codecs: ['av01.0.08M.08', 'av01.0.09M.08', 'av01.0.13M.08'] },
};
export interface Picture { width: number; height: number; fps: number; bitrate: number }
export interface VideoChoice { family: Family; config: VideoEncoderConfig }

async function encoderFor(family: Family, { width, height, fps, bitrate }: Picture): Promise<VideoChoice | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  const { share, codecs } = FAMILIES[family];
  for (const codec of codecs) {
    const config: VideoEncoderConfig = { codec, width, height, bitrate: Math.round(bitrate * share), framerate: fps, ...(family === 'avc' && { avc: { format: 'avc' } }) };
    if ((await VideoEncoder.isConfigSupported(config).catch(() => null))?.supported) return { family, config };
  }
  return null;
}
/** With no format chosen, use H.264. Where that is missing, keep the MP4 and
 * write VP9, so every frame is still encoded instead of recorded from playback. */
export async function chooseVideo(picture: Picture, format?: MovieFormat) {
  if (format) return encoderFor(MOVIE_FORMATS[format].family, picture);
  return await encoderFor('avc', picture) ?? encoderFor('vp9', picture);
}

export interface SoundShape { sampleRate: number; numberOfChannels: number }
export async function chooseSound({ sampleRate, numberOfChannels }: SoundShape, { preferOpus, format }: { preferOpus?: boolean; format?: MovieFormat } = {}) {
  if (typeof AudioEncoder === 'undefined') return null;
  const codecs = [['mp4a.40.2', 'aac'], ['opus', 'opus']] as const;
  // Opus carries its encoder delay in dOps. Repeated AAC exports can
  // accumulate priming samples in players that lack MP4 edit lists.
  const opus = preferOpus && document.createElement('audio').canPlayType('audio/mp4; codecs="opus"');
  for (const [codec, name] of format === 'webm' ? [codecs[1]] : opus ? codecs.toReversed() : codecs) {
    const config = { codec, sampleRate, numberOfChannels, bitrate: 160_000 };
    if ((await AudioEncoder.isConfigSupported(config).catch(() => null))?.supported) return { config, name };
  }
  return null;
}

/** What this browser can write at this size. `automatic` names the codec used
 * when nothing is chosen, or is empty when the movie would be recorded live. */
export async function movieFormats(picture: Picture) {
  const sound = { sampleRate: 48000, numberOfChannels: 2 };
  const ids = Object.keys(MOVIE_FORMATS) as MovieFormat[];
  const ready = await Promise.all(ids.map(async format => !!await chooseVideo(picture, format) && !!await chooseSound(sound, { format })));
  const fallback = await chooseSound(sound) && await chooseVideo(picture);
  return { ready: ids.filter((_, i) => ready[i]), automatic: fallback ? ({ avc: 'H.264', vp9: 'VP9', av1: 'AV1' } as const)[fallback.family] : '' };
}
