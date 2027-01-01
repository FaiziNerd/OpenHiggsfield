import { expect, test } from "vitest";
import { newShot } from "./model.ts";
import { canMerge, canSplit, hasSoloDetails, mergeShots, splitShot } from "./shots.ts";

test("split keeps the original work on the first side and gives the second a fresh shot", () => {
  const shot = newShot({
    id: "shot_a",
    title: "Wide",
    durationSec: 5,
    framing: "wide",
    move: "tracking",
    speed: 0.5,
    action: "She walks in. She stops.",
    characterIds: ["c1"],
    imageId: "still",
    videoId: "clip",
    extras: { takes: ["one"] },
  });
  const [first, second] = splitShot(shot, 2);
  expect(first).toEqual({ ...shot, durationSec: 2 });
  expect(second).toMatchObject({
    title: "Wide 2",
    durationSec: 3,
    framing: "wide",
    move: "tracking",
    speed: 0.5,
    action: "",
    characterIds: ["c1"],
    extras: {},
  });
  expect(second.id).not.toBe(shot.id);
  expect(second.imageId).toBeUndefined();
  expect(second.videoId).toBeUndefined();
});

test("split and merge reject ranges the model cannot hold", () => {
  const short = newShot({ durationSec: 1 });
  expect(canSplit(short)).toBe(false);
  expect(() => splitShot(short, 1)).toThrow(/at least 2 seconds/);
  expect(() => splitShot(newShot({ durationSec: 4 }), 0.5)).toThrow(/at least 1 second/);
  expect(() => splitShot(newShot({ durationSec: 4 }), 3.5)).toThrow(/at least 1 second/);
  expect(canMerge(newShot({ durationSec: 40 }), newShot({ durationSec: 21 }))).toBe(false);
  expect(() => mergeShots(newShot({ durationSec: 40 }), newShot({ durationSec: 21 }))).toThrow(/60 seconds/);
});

test("merge keeps both actions in order and joins cast without duplicates", () => {
  const first = newShot({ id: "one", title: "First", durationSec: 2, action: "She enters.", characterIds: ["a", "b"], imageId: "still", extras: { note: 1 } });
  const second = newShot({ id: "two", title: "Second", durationSec: 3, action: "She sits.", characterIds: ["b", "c"] });
  expect(hasSoloDetails(second)).toBe(false);
  expect(hasSoloDetails({ ...second, imageId: "x" })).toBe(true);
  expect(mergeShots(first, second)).toEqual({
    ...first,
    durationSec: 5,
    action: "She enters. She sits.",
    characterIds: ["a", "b", "c"],
  });
});
