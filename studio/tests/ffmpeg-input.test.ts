import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { INPUT_FORMATS as WORKER_FORMATS } from "../bin/lib/worker/media.mjs";
import { tempDir } from "./helpers/temp-dir";

const dir = tempDir("fuobe-ffmpeg-input-");
process.env.FUOBE_DATA_DIR = dir;
const { INPUT_FORMATS, ffmpegInput } = await import("@/server/ffmpeg-input");
const { shrinkClip } = await import("@/server/smaller-copy");

const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
const run = (...args: string[]) => spawnSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", ...args]).status;
const hasFfmpeg = run("-version") === 0;
const clip = path.join(dir, "made.mp4");
if (hasFfmpeg) run("-f", "lavfi", "-i", "testsrc=size=320x240:rate=10:duration=1", "-pix_fmt", "yuv420p", clip);

describe("ffmpeg reads a person's file as plain media only", () => {
  it("takes the formats the worker takes, from this disk", () => {
    expect(INPUT_FORMATS).toEqual(WORKER_FORMATS);
    expect(ffmpegInput("/tmp/a")).toEqual(["-protocol_whitelist", "file", "-format_whitelist", INPUT_FORMATS.join(","), "-i", "file:/tmp/a"]);
  });

  it.skipIf(!hasFfmpeg)("makes a smaller copy of a clip, whatever its file is called", async () => {
    const input = path.join(dir, "clip");
    fs.copyFileSync(clip, input);
    await shrinkClip(input, path.join(dir, "small.mp4"));
    expect(fs.statSync(path.join(dir, "small.mp4")).size).toBeGreaterThan(0);
  });

  it.skipIf(!hasFfmpeg)("refuses a list that names another file", async () => {
    fs.copyFileSync(clip, path.join(dir, "other.mp4"));
    const list = path.join(dir, "list");
    fs.writeFileSync(list, "ffconcat version 1.0\nfile other.mp4\n");
    // ffmpeg by itself follows it.
    expect(run("-i", list, "-t", "0.1", path.join(dir, "followed.mp4"))).toBe(0);
    await expect(shrinkClip(list, path.join(dir, "out.mp4"))).rejects.toThrow(/couldn't make a smaller copy/);
  });
});
