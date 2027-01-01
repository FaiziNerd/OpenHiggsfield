import { useEffect, useRef, useState } from "react";
import { download, fileName, putAsset } from "../../core/assets.ts";
import { getState, updateProject, updateShot, useProject } from "../../core/store.ts";
import { audioId, prepareAudio, tracks } from "./audio.ts";
import type { UiModule } from "../../modules.ts";
import { play } from "./player.ts";
import { recordingType } from "./timeline.ts";

function Animatic() {
  const project = useProject();
  const canvas = useRef<HTMLCanvasElement>(null);
  const running = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<"idle" | "playing" | "recording">("idle");
  const [captions, setCaptions] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const format = typeof MediaRecorder === "undefined" ? null : recordingType((t) => MediaRecorder.isTypeSupported(t), tracks(project).length > 0);
  const total = project.shots.reduce((sum, s) => sum + s.durationSec, 0);

  useEffect(() => () => running.current?.abort(), []);

  const setAudio = async (shotId?: string, file?: File) => {
    setSaving(true);
    setError("");
    try {
      const animaticAudio = file ? await putAsset(file) : undefined;
      const current = getState().project;
      if (shotId) {
        const shot = current.shots.find((s) => s.id === shotId);
        if (shot) updateShot(shotId, { extras: { ...shot.extras, animaticAudio } });
      } else updateProject((p) => ({ ...p, extras: { ...p.extras, animaticAudio } }));
    } catch {
      setError("Could not save the audio file.");
    } finally {
      setSaving(false);
    }
  };

  const picker = (label: string, extras: typeof project.extras, shotId?: string) => (
    <div className="row">
      <label>{label}<input type="file" accept="audio/*" onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) void setAudio(shotId, file);
      }} /></label>
      {audioId(extras) && <button onClick={() => void setAudio(shotId)}>Remove {label}</button>}
    </div>
  );

  const start = async (record: boolean) => {
    const context = canvas.current?.getContext("2d");
    if (!context || !project.shots.length) return;
    const controller = new AbortController();
    running.current = controller;
    setError("");
    setStatus(record ? "recording" : "playing");
    let recorder: MediaRecorder | undefined;
    let stream: MediaStream | undefined;
    let audio: Awaited<ReturnType<typeof prepareAudio>>;
    const chunks: Blob[] = [];
    try {
      audio = await prepareAudio(project, record, controller.signal);
      await play(context, project.shots, captions, controller.signal, () => {
        if (!record || !format) return audio?.start();
        stream = canvas.current!.captureStream(30);
        for (const track of audio?.stream?.getAudioTracks() ?? []) stream.addTrack(track);
        recorder = new MediaRecorder(stream, { mimeType: format.type, videoBitsPerSecond: 6_000_000 });
        recorder.ondataavailable = (e) => chunks.push(e.data);
        recorder.start(500);
        return audio?.start();
      });
      if (recorder) {
        const stopped = new Promise((resolve) => (recorder!.onstop = resolve));
        recorder.stop();
        await stopped;
        if (!controller.signal.aborted) {
          const video = new Blob(chunks, { type: format!.type });
          const url = URL.createObjectURL(video);
          try {
            const check = document.createElement("video");
            await new Promise<void>((resolve, reject) => {
              check.onloadedmetadata = () => resolve();
              check.onerror = () => reject(new Error("The recording could not be read. Try exporting again."));
              check.src = url;
            });
          } finally {
            URL.revokeObjectURL(url);
          }
          if (!controller.signal.aborted) download(video, fileName(project.title, format!.extension));
        }
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(`Could not play or record: ${cause instanceof Error ? cause.message : cause}`);
    } finally {
      if (recorder && recorder.state !== "inactive") recorder.stop();
      stream?.getTracks().forEach((track) => track.stop());
      audio?.close();
      running.current = null;
      setStatus("idle");
    }
  };

  return (
    <>
      <h2>Animatic</h2>
      <p className="muted">The soundtrack starts at the beginning. Shot audio starts at each cut and stops at the next one. Video clips stay muted.</p>
      <details>
        <summary>Audio</summary>
        <fieldset disabled={saving || status !== "idle"}>
          {picker("Soundtrack", project.extras)}
          {project.shots.map((shot, i) => <div key={shot.id}>{picker(`Shot ${i + 1}: ${shot.title}`, shot.extras, shot.id)}</div>)}
        </fieldset>
      </details>
      <canvas ref={canvas} width={1280} height={720} aria-label="Animatic player" />
      <div className="row">
        <button disabled={saving || status !== "idle" || !total} onClick={() => void start(false)}>Play {total} s</button>
        <button disabled={saving || status !== "idle" || !total || !format} onClick={() => void start(true)}>Export {format?.extension ?? "video"}</button>
        <button disabled={status === "idle"} onClick={() => running.current?.abort()}>Stop</button>
        <label><span><input type="checkbox" checked={captions} disabled={status !== "idle"} onChange={(e) => setCaptions(e.target.checked)} /> Captions</span></label>
      </div>
      {status === "recording" && <p role="status">Recording in real time, about {total} s. Keep this tab visible.</p>}
      {!format && <p className="muted">This browser cannot record video, so export is off.</p>}
      {error && <p role="alert">{error}</p>}
    </>
  );
}

export default { id: "animatic", title: "Animatic", order: 30, Component: Animatic } satisfies UiModule;
