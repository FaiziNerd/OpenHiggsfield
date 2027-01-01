// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { getState, resetStore } from "../../core/store.ts";
import { breakdown, splitSentences } from "./breakdown.ts";
import module from "./index.tsx";

beforeEach(() => { localStorage.clear(); resetStore(); });
afterEach(cleanup);

test("splits sentences and guesses the camera", () => {
  const cast = [{ id: "c1", name: "Mara", description: "", wardrobe: "" }];
  const shots = breakdown("Mara walks along the beach. She looks up!\nThe radio dial lights up.", cast);
  expect(shots.map((s) => [s.framing, s.move])).toEqual([["wide", "tracking"], ["close-up", "push-in"], ["insert", "static"]]);
  expect(shots.map((s) => s.characterIds)).toEqual([["c1"], [], []]);
  expect(breakdown("  ...  ")).toEqual([]);
});

test("gives sentences without spaces a length that fits their words", () => {
  const seconds = (scene: string) => breakdown(scene)[0]!.durationSec;
  expect(seconds("The last train crossed the old stone bridge.")).toBe(4);
  expect(seconds("火车来了。")).toBeLessThan(4);
  expect(seconds("最后一班列车在日出之前缓缓驶过那座古老的石桥，车上的每一位乘客都转过头去。")).toBeGreaterThan(5);
  expect(seconds("รถไฟขบวนสุดท้ายแล่นข้ามสะพานหินเก่าแก่ก่อนพระอาทิตย์ขึ้นและผู้โดยสารทุกคนหันไปมอง")).toBeGreaterThan(5);
});

test("appends the shots to the storyboard", () => {
  render(<module.Component />);
  fireEvent.change(screen.getByLabelText("Scene"), { target: { value: "A door opens. Nobody is there." } });
  fireEvent.click(screen.getByText("Add to storyboard"));
  expect(getState().project.shots).toHaveLength(5);
});

test("keeps titles with their name and leaves scene headings out", () => {
  expect(splitSentences("Dr. Reyes opens the door. She looks up.")).toEqual(["Dr. Reyes opens the door.", "She looks up."]);
  expect(splitSentences("Mr. and Mrs. Hall leave. The street is empty.")).toEqual(["Mr. and Mrs. Hall leave.", "The street is empty."]);
  expect(splitSentences("INT. KITCHEN - NIGHT\nMara fills a glass.\nINT./EXT. CAR - DAY\nShe drives.")).toEqual(["Mara fills a glass.", "She drives."]);
  expect(splitSentences("He turns onto Main St. A car passes. Internal lights fade.")).toHaveLength(3);
});
