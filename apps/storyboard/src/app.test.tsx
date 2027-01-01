// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./App.tsx";
import { getState, resetStore, updateProject } from "./core/store.ts";

beforeEach(() => { localStorage.clear(); resetStore(); });
afterEach(cleanup);

test("edits, reorders and saves shots", () => {
  render(<App />);
  fireEvent.change(screen.getByLabelText("Shot title"), { target: { value: "Opening" } });
  fireEvent.click(screen.getByText("Move later"));
  expect(getState().project.shots.map((s) => s.title)).toEqual(["Close-up", "Opening", "Insert"]);
  resetStore();
  expect(getState().project.shots[1]!.title).toBe("Opening");
});

test("adds a shot and totals the duration", () => {
  render(<App />);
  fireEvent.click(screen.getByText("Add shot"));
  expect(screen.getByText("4 shots, 13 s")).toBeTruthy();
});

test("splits a shot at a chosen time and selects the new shot", () => {
  const prompt = vi.spyOn(window, "prompt").mockReturnValue("1.5");
  render(<App />);
  fireEvent.click(screen.getByText("Split"));
  const shots = getState().project.shots;
  expect(shots).toHaveLength(4);
  expect(shots[0]).toMatchObject({ title: "Wide", durationSec: 1.5 });
  expect(shots[1]).toMatchObject({ title: "Wide 2", durationSec: 2.5, action: "", extras: {} });
  expect(getState().selectedId).toBe(shots[1]!.id);
  expect(screen.getByText("4 shots, 10 s")).toBeTruthy();
  resetStore();
  expect(getState().project.shots.map((shot) => shot.durationSec)).toEqual([1.5, 2.5, 3, 3]);
  prompt.mockRestore();
});

test("merges adjacent shots, asks before dropping second-shot details and explains disabled actions", () => {
  updateProject((p) => ({
    ...p,
    shots: [p.shots[0]!, { ...p.shots[1]!, imageId: "still-b", extras: { takes: ["b"] } }, ...p.shots.slice(2)],
  }));
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  render(<App />);
  fireEvent.click(screen.getByText("Merge with next"));
  expect(getState().project.shots).toHaveLength(3);
  expect(confirm.mock.calls[0]![0]).toContain("second shot's reference image");
  confirm.mockReturnValue(true);
  fireEvent.click(screen.getByText("Merge with next"));
  expect(getState().project.shots).toHaveLength(2);
  expect(getState().project.shots[0]).toMatchObject({
    durationSec: 7,
    action: "She walks along the black sand toward the dish. She stops and looks up as the static breaks.",
    extras: {},
  });
  expect(getState().project.shots[0]!.imageId).toBeUndefined();
  expect(screen.getByText("2 shots, 10 s")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /02 Insert/ }));
  expect(screen.getByRole("button", { name: "Merge with next" }).hasAttribute("disabled")).toBe(true);
  expect(screen.getByText("Merge needs a following shot.")).toBeTruthy();
  confirm.mockRestore();
});

test("disables split for a one second shot", () => {
  updateProject((p) => ({ ...p, shots: [{ ...p.shots[0]!, durationSec: 1 }, ...p.shots.slice(1)] }));
  render(<App />);
  expect(screen.getByRole("button", { name: "Split" }).hasAttribute("disabled")).toBe(true);
  expect(screen.getByText("Split needs a shot of at least 2 seconds.")).toBeTruthy();
});

test("keeps a copy of an unreadable save", () => {
  localStorage.setItem("openhiggsfield.project", "{broken");
  render(<App />);
  expect(screen.getByRole("alert").textContent).toContain("could not be read");
  expect(localStorage.getItem("openhiggsfield.project.unreadable")).toBe("{broken");
});

test("the seconds box can be cleared and typed again", () => {
  render(<App />);
  const seconds = screen.getByLabelText("Seconds") as HTMLInputElement;
  const before = getState().project.shots[0]!.durationSec;
  fireEvent.change(seconds, { target: { value: "" } });
  expect(seconds.value).toBe("");
  expect(getState().project.shots[0]!.durationSec).toBe(before);
  fireEvent.change(seconds, { target: { value: "6" } });
  expect(getState().project.shots[0]!.durationSec).toBe(6);
  fireEvent.change(seconds, { target: { value: "" } });
  fireEvent.blur(seconds);
  expect(seconds.value).toBe("6");
});
