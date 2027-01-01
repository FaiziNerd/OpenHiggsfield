// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { normalizeProject, sampleProject } from "../../core/model.ts";
import { getState, resetStore } from "../../core/store.ts";
import { buildPrompt } from "../prompts/prompts.ts";
import { lampColour, renderHead } from "./head.ts";
import light from "./index.tsx";
import { cutNotes, describe, inFrame, lineState, measure, patchShot, readRig, readView, rigAt, saveRig, side, turn, writeLines, type Rig } from "./rig.ts";

const one = (bearing: number, height = 0, ambient = -8): Rig => ({ ambient, lights: [{ name: "Key", bearing, height, stops: 0, kelvin: 5000 }] });
const bright = (pixels: Uint8ClampedArray, width: number, from: number, to: number) => {
  let sum = 0;
  for (let i = 0; i < pixels.length; i += 4) if ((i / 4) % width >= from && (i / 4) % width < to) sum += pixels[i]!;
  return sum;
};

beforeEach(() => {
  localStorage.clear();
  resetStore();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("a ball lit from the front matches the exact average, and from behind only ambient is left", () => {
  // Lambert shading averaged over the visible disc is 2/3.
  expect(measure(one(0), 0).level).toBeCloseTo(Math.log2(2 / 3 + 2 ** -8), 1);
  expect(measure(one(180), 0).level).toBeCloseTo(-8, 5);
  expect(measure({ ambient: -3, lights: [] }, 40)).toEqual({ level: expect.closeTo(-3, 5), left: expect.closeTo(0, 5) });
});

test("turning the camera and the lights together changes nothing", () => {
  const a = measure(one(-60, 20), 0);
  const b = measure(one(turn(-60 + 137), 20), 137);
  expect(b.level).toBeCloseTo(a.level, 6);
  expect(b.left).toBeCloseTo(a.left, 6);
});

test("words, readings and the drawn head agree about frame left and right", () => {
  for (const [camera, bearing, hand] of [[0, -90, "left"], [0, 90, "right"], [180, -90, "right"], [90, 0, "left"], [-170, 100, "left"]] as const) {
    expect(side(bearing, camera)).toBe(`from frame ${hand}`);
    expect(measure(one(bearing), camera).left > 0).toBe(hand === "left");
    const pixels = renderHead(one(bearing), { camera, facing: 30 }, 40, 32);
    expect(bright(pixels, 40, 0, 20) > bright(pixels, 40, 20, 40)).toBe(hand === "left");
  }
});

test("the nose shadow falls away from the light", () => {
  const pixels = renderHead(one(-50, 30), { camera: 0, facing: 0 }, 120, 100);
  // Beside the nose, just under eye height.
  const row = Math.floor((1.25 + 0.2) / 3.1 * 100);
  const at = (x: number) => pixels[(row * 120 + Math.round(60 + (x / 3.1) * 100)) * 4]!;
  expect(at(-0.22)).toBeGreaterThan(at(0.22) * 1.5);
});

test("lamps go from warm to cool around a neutral 5000 K", () => {
  expect(lampColour(5000).every((n) => Math.abs(n - 1) < 1e-9)).toBe(true);
  expect(lampColour(2700)[0]).toBeGreaterThan(lampColour(2700)[2]);
  expect(lampColour(8000)[2]).toBeGreaterThan(lampColour(8000)[0]);
  expect(lampColour(1800).every((n) => Number.isFinite(n) && n >= 0)).toBe(true);
});

test("a setup lasts until a later shot starts another", () => {
  let p = sampleProject();
  p = patchShot(p, p.shots[1]!.id, { rig: one(10) });
  expect(rigAt(p, 0).owner).toBeUndefined();
  expect(rigAt(p, 2).owner).toBe(p.shots[1]!.id);
  const edited = saveRig(p, 2, one(20));
  expect(rigAt(edited, 1).rig.lights[0]!.bearing).toBe(20);
  expect(rigAt(edited, 0)).toEqual(rigAt(p, 0));
  expect(rigAt(saveRig(p, 0, one(30)), 0).rig.lights[0]!.bearing).toBe(30);
  expect(cutNotes(p, 1).map((n) => n.text)).toContain("A new light setup starts here.");
});

test("reports a dark reverse angle and a light in the picture", () => {
  let p = saveRig(sampleProject(), 0, one(-20, 5, -4));
  expect(cutNotes(p, 1)).toEqual([]);
  p = patchShot(p, p.shots[1]!.id, { camera: 165 });
  const notes = cutNotes(p, 1).map((n) => n.text).join(" ");
  expect(notes).toMatch(/darker than in shot 1/);
  expect(notes).toMatch(/Key is in the picture/);
  expect(inFrame(one(-20, 60), { camera: 165, facing: 0 }, "wide")).toEqual([]);
});

test("starts from a saved Coverage angle and survives damaged data", () => {
  const p = sampleProject();
  p.shots[0]!.extras.coverage = { title: "A reaction", angle: 53, target: -1 };
  expect(readView(p.shots[0]!)).toEqual({ camera: 53, facing: 90 });
  p.shots[0]!.extras.light = { camera: "x", facing: Infinity, rig: { lights: "no" } };
  expect(readView(p.shots[0]!)).toEqual({ camera: 53, facing: 90 });
  expect(rigAt(p, 0).rig.lights).toHaveLength(3);
  const rig = readRig({ ambient: 99, lights: [null, { bearing: 9999, kelvin: -1, stops: NaN }, ...Array(20).fill({})] })!;
  expect(rig.lights).toHaveLength(6);
  expect(rig.lights[1]).toMatchObject({ bearing: 180, kelvin: 1800, stops: 0 });
});

test("rewrites only its own line and the prompt carries it", () => {
  let p = sampleProject();
  const { id, action } = p.shots[0]!;
  const second = p.shots[1];
  p = writeLines(p, [id]);
  expect(p.shots[0]!.action.startsWith(`${action}\nLight: `)).toBe(true);
  expect(p.shots[1]).toBe(second);
  expect(lineState(p, 0)).toBe("current");
  expect(writeLines(p, [id])).toEqual(p);
  p = patchShot(p, id, { camera: 120 });
  expect(lineState(p, 0)).toBe("old");
  p = writeLines(p, [id]);
  expect(p.shots[0]!.action.match(/Light: /g)).toHaveLength(1);
  expect(buildPrompt(p, p.shots[0]!)).toContain(describe(rigAt(p, 0).rig, { camera: 120, facing: 0 }));
  // Duplicating a shot in the board copies its action and clears its extras.
  p.shots[0]!.extras = {};
  p = writeLines(p, [id]);
  expect(p.shots[0]!.action.match(/Light: /g)).toHaveLength(1);
});

test("the tab edits the shared setup and it survives a reload", () => {
  render(<light.Component />);
  fireEvent.change(screen.getByLabelText("Camera bearing"), { target: { value: "120" } });
  fireEvent.change(screen.getByLabelText("Bearing"), { target: { value: "-90" } });
  fireEvent.click(screen.getByText("Add to all 3 actions"));
  expect(screen.getByRole("status").textContent).toContain("3 shots");
  resetStore();
  const p = normalizeProject(JSON.parse(JSON.stringify(getState().project)));
  expect(readView(p.shots[0]!).camera).toBe(120);
  expect(readView(p.shots[1]!).camera).toBe(0);
  expect(rigAt(p, 2).rig.lights[0]!.bearing).toBe(-90);
  expect(p.shots.every((_, i) => lineState(p, i) === "current")).toBe(true);
});

test("a new setup leaves earlier shots alone, and every light can be removed", () => {
  render(<light.Component />);
  fireEvent.click(screen.getByRole("button", { name: /Close-up/ }));
  fireEvent.click(screen.getByText("Start a new setup at this shot"));
  for (let i = 0; i < 3; i++) fireEvent.click(screen.getByText("Remove light"));
  expect(screen.queryByText("Remove light")).toBeNull();
  const { project } = getState();
  expect(rigAt(project, 0).rig.lights).toHaveLength(3);
  expect(rigAt(project, 1).rig.lights).toHaveLength(0);
  fireEvent.click(screen.getByText("Use the earlier setup"));
  expect(rigAt(getState().project, 1).rig.lights).toHaveLength(3);
});
