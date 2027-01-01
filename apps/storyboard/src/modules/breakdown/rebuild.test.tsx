// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getState, resetStore, updateProject } from "../../core/store.ts";
import { newShot } from "../../core/model.ts";
import { mergeRebuild } from "./rebuild.ts";
import module from "./index.tsx";

beforeEach(() => { localStorage.clear(); resetStore(); });
afterEach(cleanup);

test("reuses edits for unchanged sentences in occurrence order", () => {
  const old = [newShot({ id: "one", action: "Same." }), newShot({ id: "two", action: "Same." }), newShot({ id: "gone", action: "Old." })];
  const fresh = [newShot({ id: "x", action: "Same." }), newShot({ id: "y", action: "New." }), newShot({ id: "z", action: "Same." })];
  expect(mergeRebuild(old, fresh)).toEqual({
    shots: [old[0], fresh[1], old[1]],
    kept: 2,
    added: 1,
    removed: 1,
  });
});

test("replacing keeps edited shots, reports counts and leaves changed sentences new", () => {
  updateProject((p) => ({
    ...p,
    shots: [{ ...p.shots[0]!, title: "Opening shot", imageId: "still-1", extras: { takes: ["a"] } }, ...p.shots.slice(1)],
  }));
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  render(<module.Component />);
  fireEvent.change(screen.getByLabelText("Scene"), {
    target: { value: "She walks along the black sand toward the dish. She stops and looks up as the static breaks!" },
  });
  expect(screen.getByRole("status").textContent).toContain("keeps 1 edited shot, adds 1 new shot and removes 2 old shots");
  fireEvent.click(screen.getByText("Replace storyboard"));
  expect(confirm.mock.calls[0]![0]).toContain("Keep 1 edited shot, add 1 new shot and remove 2 old shots.");
  const shots = getState().project.shots;
  expect(shots).toHaveLength(2);
  expect(shots[0]).toMatchObject({
    title: "Opening shot",
    imageId: "still-1",
    extras: { takes: ["a"] },
    action: "She walks along the black sand toward the dish.",
  });
  expect(shots[1]!.action).toBe("She stops and looks up as the static breaks!");
  expect(getState().selectedId).toBe(shots[0]!.id);
  confirm.mockRestore();
});

test("cancelling replace leaves the storyboard unchanged", () => {
  const before = getState().project.shots;
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  render(<module.Component />);
  fireEvent.change(screen.getByLabelText("Scene"), { target: { value: "A new ending." } });
  fireEvent.click(screen.getByText("Replace storyboard"));
  expect(getState().project.shots).toBe(before);
  confirm.mockRestore();
});
