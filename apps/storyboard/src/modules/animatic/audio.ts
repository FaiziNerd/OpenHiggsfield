import { getAsset } from "../../core/assets.ts";
import type { Project } from "../../core/model.ts";

export function audioId(extras: Project["extras"]) {
  return typeof extras.animaticAudio === "string" ? extras.animaticAudio : undefined;
}

export function tracks(project: Project) {
  let start = 0;
  const clips = [];
  for (const shot of project.shots) {
    const id = audioId(shot.extras);
    if (id) clips.push({ id, start, duration: shot.durationSec });
    start += shot.durationSec;
  }
  const id = audioId(project.extras);
  if (id) clips.push({ id, start: 0, duration: start });
  return clips;
}

export async function prepareAudio(project: Project, record: boolean, signal: AbortSignal) {
  const clips = tracks(project);
  if (!clips.length) return;
  const context = new AudioContext();
  const output = record ? context.createMediaStreamDestination() : undefined;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    signal.removeEventListener("abort", close);
    output?.stream.getTracks().forEach((track) => track.stop());
    if (context.state !== "closed") void context.close();
  };
  signal.addEventListener("abort", close, { once: true });
  try {
    await context.resume();
    const sources: { source: AudioBufferSourceNode; start: number; duration: number }[] = [];
    for (const clip of clips) {
      if (signal.aborted) return;
      const blob = await getAsset(clip.id);
      if (!blob) throw new Error("An audio file is missing. Choose it again or remove it.");
      const source = context.createBufferSource();
      source.buffer = await context.decodeAudioData(await blob.arrayBuffer());
      const gain = context.createGain();
      gain.gain.value = audioId(project.extras) && clips.length > 1 ? 0.5 : 1;
      source.connect(gain);
      gain.connect(context.destination);
      if (output) gain.connect(output);
      sources.push({ source, ...clip });
    }
    return {
      stream: output?.stream,
      close,
      start() {
        const origin = context.currentTime;
        for (const clip of sources) clip.source.start(origin + clip.start, 0, clip.duration);
        return () => context.currentTime - origin;
      },
    };
  } catch (error) {
    close();
    throw error;
  }
}
