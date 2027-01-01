// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { App } from "./App.tsx";
import { getState, resetStore } from "./core/store.ts";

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
