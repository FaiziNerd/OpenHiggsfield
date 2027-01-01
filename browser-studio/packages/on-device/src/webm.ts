import { EncodedAudioPacketSource, EncodedPacket, EncodedVideoPacketSource, Output, StreamTarget, WebMOutputFormat, type StreamTargetChunk } from 'mediabunny';
import { MovieParts } from './movie-parts.ts';

/** The same calls as mp4-muxer, writing VP9 and Opus into a WebM file. Chunks
 * are added in order, and the first failure stops the movie. */
export async function webmMuxer({ fps, sound }: { fps?: number; sound: boolean }) {
  const parts = new MovieParts('video/webm');
  const output = new Output({ format: new WebMOutputFormat(), target: new StreamTarget(new WritableStream<StreamTargetChunk>({
    write: ({ data, position }) => parts.write(data, position),
  }), { chunked: true, chunkSize: 2 * 1024 * 1024 }) });
  const picture = new EncodedVideoPacketSource('vp9'), voice = sound ? new EncodedAudioPacketSource('opus') : undefined;
  output.addVideoTrack(picture, fps ? { frameRate: fps } : {});
  if (voice) output.addAudioTrack(voice);
  await output.start();
  let work = Promise.resolve(), failed: unknown;
  const next = (job: () => Promise<void>) => {
    if (failed) throw failed;
    work = work.then(job).catch(error => { failed ??= error; });
  };
  return {
    addVideoChunk(chunk: EncodedVideoChunk, meta?: EncodedVideoChunkMetadata) { const packet = EncodedPacket.fromEncodedChunk(chunk); next(() => picture.add(packet, meta)); },
    addAudioChunk(chunk: EncodedAudioChunk, meta?: EncodedAudioChunkMetadata) { const packet = EncodedPacket.fromEncodedChunk(chunk); next(() => voice!.add(packet, meta)); },
    async finish() {
      await work;
      if (failed) throw failed;
      await output.finalize();
      return parts.finish();
    },
  };
}
