// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { sampleProject } from "../../core/model.ts";
import { getState, resetStore } from "../../core/store.ts";
import { prepareAudio, tracks } from "./audio.ts";
import { putAsset } from "../../core/assets.ts";
import { afterEach, expect, test, vi } from "vitest";
import module from "./index.tsx";
import { positionAt, recordingType } from "./timeline.ts";

afterEach(() => {
  cleanup();
  localStorage.clear();
  resetStore();
  vi.unstubAllGlobals();
});

test("recalculates shot audio after a duration edit and leaves the middle shot silent", () => {
  const project = sampleProject();
  project.extras.animaticAudio = "bed";
  project.shots[0]!.extras.animaticAudio = "first";
  project.shots[2]!.extras.animaticAudio = "last";
  expect(tracks(project)).toEqual([
    { id: "first", start: 0, duration: 4 },
    { id: "last", start: 7, duration: 3 },
    { id: "bed", start: 0, duration: 10 },
  ]);
  project.shots[1]!.durationSec = 1;
  expect(tracks(project)[1]?.start).toBe(5);
  expect(tracks(project)[2]?.duration).toBe(8);
});

test("saves a soundtrack across reload and removes it independently", async () => {
  render(<module.Component />);
  fireEvent.change(screen.getByLabelText("Soundtrack"), { target: { files: [new File(["audio"], "bed.wav")] } });
  await waitFor(() => screen.getByText("Remove Soundtrack"));
  const saved = getState().project.extras.animaticAudio;
  resetStore();
  expect(getState().project.extras.animaticAudio).toBe(saved);
  fireEvent.click(screen.getByText("Remove Soundtrack"));
  expect(tracks(getState().project)).toEqual([]);
});

test("requests an audio codec when recording a mix", () => {
  expect(recordingType(() => true, true)?.type).toContain("opus");
});

test("schedules the same shot boundaries for playback and recording", async () => {
  const project = sampleProject();
  const id = await putAsset(new Blob(["sound"]));
  project.shots[1]!.extras.animaticAudio = id;
  const start = vi.fn();
  const connect = vi.fn();
  const close = vi.fn();
  const destination = { stream: { getTracks: () => [] } };
  vi.stubGlobal("AudioContext", class {
    currentTime = 12;
    destination = {};
    close = close;
    resume = async () => {};
    decodeAudioData = async () => ({});
    createBufferSource = () => ({ start, connect });
    createGain = () => ({ gain: {}, connect });
    createMediaStreamDestination = () => destination;
  });
  for (const record of [false, true]) {
    const controller = new AbortController();
    const audio = await prepareAudio(project, record, controller.signal);
    expect(audio?.start()()).toBe(0);
    expect(start).toHaveBeenLastCalledWith(16, 0, 3);
    expect(audio?.stream).toBe(record ? destination.stream : undefined);
    controller.abort();
    audio?.close();
  }
  expect(close).toHaveBeenCalledTimes(2);
});

test("maps time to a shot", () => {
  expect(positionAt([4, 3], 0)).toEqual({ index: 0, progress: 0, local: 0 });
  expect(positionAt([4, 3], 5.5)).toEqual({ index: 1, progress: 0.5, local: 1.5 });
  expect(positionAt([4, 3], 7)).toBeNull();
});

test("picks a format the browser can record", () => {
  expect(recordingType((t) => t === "video/mp4")).toEqual({ type: "video/mp4", extension: "mp4" });
  expect(recordingType(() => false)).toBeNull();
});

test("shows the length and disables export without a recorder", () => {
  render(<module.Component />);
  expect(screen.getByText("Play 10 s")).toBeTruthy();
  expect((screen.getByText("Export video") as HTMLButtonElement).disabled).toBe(true);
});
