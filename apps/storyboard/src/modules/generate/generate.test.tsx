// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getState, resetStore, updateShot } from "../../core/store.ts";
import { takesOf } from "../takes/takes.ts";
import module from "./index.tsx";

beforeEach(() => { localStorage.clear(); resetStore(); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const type = () => fireEvent.change(screen.getByLabelText("ImagineArt API key"), { target: { value: "test-key-123" } });

test("spends nothing until the person confirms, then saves the video on the shot", async () => {
  const fetch = vi.fn(async (url: string) =>
    url.endsWith("start") ? new Response('{"id":"job1"}') : url.includes("status") ? new Response('{"status":"completed"}') : new Response("video"),
  );
  vi.stubGlobal("fetch", fetch);
  const confirm = vi.fn(() => false);
  vi.stubGlobal("confirm", confirm);
  render(<module.Component />);
  type();
  fireEvent.click(screen.getByText("Generate video (uses credits)"));
  expect(fetch).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);
  fireEvent.click(screen.getByText("Generate video (uses credits)"));
  await waitFor(() => expect(getState().project.shots[0]!.videoId).toMatch(/^asset_/));
  expect(Object.values(localStorage)).not.toContain("test-key-123");
  expect(JSON.stringify(getState().project)).not.toContain("test-key-123");
});

const server = () => {
  const fetch = vi.fn(async (url: string, _init?: RequestInit) =>
    url.endsWith("start") ? new Response('{"id":"job1"}') : url.includes("status") ? new Response('{"status":"completed"}') : new Response("video"),
  );
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("confirm", () => true);
  return fetch;
};

test("keeps the clip a shot already has as a take when a new one arrives", async () => {
  server();
  const { id } = getState().project.shots[0]!;
  updateShot(id, { videoId: "asset_first" });
  render(<module.Component />);
  type();
  fireEvent.click(screen.getByText("Generate video (uses credits)"));
  await waitFor(() => expect(getState().project.shots[0]!.videoId).not.toBe("asset_first"));
  expect(takesOf(getState().project.shots[0]!).map((take) => take.videoId)).toEqual(["asset_first"]);
});

test("follows edits to the shot until the prompt is changed by hand", async () => {
  const fetch = server();
  const { id } = getState().project.shots[0]!;
  render(<module.Component />);
  type();
  act(() => updateShot(id, { action: "A lighthouse goes dark." }));
  fireEvent.click(screen.getByText("Generate video (uses credits)"));
  await waitFor(() => expect(fetch.mock.calls.some(([url]) => url.endsWith("start"))).toBe(true));
  const start = fetch.mock.calls.find(([url]) => url.endsWith("start"))!;
  expect(JSON.parse(String(start[1]!.body)).prompt).toContain("A lighthouse goes dark");
  fireEvent.change(screen.getByLabelText("Prompt"), { target: { value: "My own words" } });
  act(() => updateShot(id, { action: "Something else." }));
  expect((screen.getByLabelText("Prompt") as HTMLTextAreaElement).value).toBe("My own words");
});

const button = (name: string) => screen.getByText(name) as HTMLButtonElement;

test("stays blocked after a reload when the answer to a start is lost", async () => {
  const fetch = vi.fn(async () => {
    throw new TypeError("Failed to fetch");
  });
  vi.stubGlobal("fetch", fetch);
  const confirm = vi.fn(() => true);
  vi.stubGlobal("confirm", confirm);
  render(<module.Component />);
  type();
  fireEvent.click(button("Generate video (uses credits)"));
  await waitFor(() => expect(button("Allow another try").disabled).toBe(false));
  cleanup();
  resetStore();
  render(<module.Component />);
  type();
  expect(button("Generate video (uses credits)").disabled).toBe(true);
  confirm.mockReturnValue(false);
  fireEvent.click(button("Allow another try"));
  expect(button("Generate video (uses credits)").disabled).toBe(true);
  confirm.mockReturnValue(true);
  fireEvent.click(button("Allow another try"));
  expect(button("Generate video (uses credits)").disabled).toBe(false);
  expect(fetch).toHaveBeenCalledTimes(1);
});

test.each([
  [402, false],
  [502, true],
])("after a start answered with HTTP %i, blocked is %s", async (status, blocked) => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response('{"error":"ImagineArt: no"}', { status })));
  vi.stubGlobal("confirm", () => true);
  render(<module.Component />);
  type();
  fireEvent.click(button("Generate video (uses credits)"));
  await screen.findByText("ImagineArt: no");
  await waitFor(() => expect(button("Generate video (uses credits)").disabled).toBe(blocked));
  expect(!!screen.queryByText("Allow another try")).toBe(blocked);
});
