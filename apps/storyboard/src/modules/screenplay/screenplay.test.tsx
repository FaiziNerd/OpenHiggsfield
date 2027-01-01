// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { normalizeProject, sampleProject } from "../../core/model.ts";
import { getState, resetStore } from "../../core/store.ts";
import { readFountain } from "./fountain.ts";
import module from "./index.tsx";
import { decode, openScript, readScript } from "./open.ts";
import { place, readable, speakerOf } from "./script.ts";
import { addScenes, letter, newCast, sceneShots, splitSpeech } from "./shots.ts";

const SCRIPT = `Title:
    _**Glass Bay**_
Author: Somebody

# Act one

= Mira finds the light.

EXT. OLD HARBOUR - DUSK #7#

A small ferry is leaving.
It rolls in the *grey* swell. [[Check the tide.]]

MIRA (V.O.) (CONT'D)
(whispering)
The light is back.
(beat)
I knew it.

CUT TO:

INT./EXT. MIRA'S CAR – NIGHT

/* Not in this version.

INT. SHED - DAY
*/

SOL ^
Then we still have time.

> THE END <

> FADE OUT.`;

const paragraph = (type: string, text: string, more = "") => `<Paragraph Type="${type}"${more}><Text>${text}</Text></Paragraph>`;
const FDX = `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>
<FinalDraft DocumentType="Script" Template="No" Version="5"><Content>
${paragraph("Scene Heading", "EXT. OLD HARBOUR - DUSK", ' Number="7"')}
<Paragraph Type="Action"><ScriptNote><Paragraph Type="Action"><Text>Check the tide.</Text></Paragraph></ScriptNote><Text>A small ferry is leaving. </Text><Text Style="Italic">It rolls in the grey swell.</Text></Paragraph>
${paragraph("Character", "MIRA (V.O.)")}${paragraph("Parenthetical", "(whispering)")}${paragraph("Dialogue", "The light is back.")}${paragraph("Parenthetical", "(beat)")}${paragraph("Dialogue", "I knew it.")}
${paragraph("Transition", "CUT TO:")}
${paragraph("Scene Heading", "INT./EXT. MIRA'S CAR – NIGHT")}
<Paragraph><DualDialogue>${paragraph("Character", "SOL")}${paragraph("Dialogue", "Then we still have time.")}${paragraph("Character", "MIRA")}${paragraph("Dialogue", "R&amp;D will wait.")}</DualDialogue></Paragraph>
</Content><TitlePage><Content>${paragraph("", "")}${paragraph("", "Glass Bay")}</Content></TitlePage></FinalDraft>`;

const file = (content: BlobPart, name = "script.fountain") => new File([content], name);

beforeEach(() => { localStorage.clear(); resetStore(); vi.stubGlobal("confirm", () => true); });
afterEach(() => {
  const again = screen.queryByText("Open another script");
  if (again) fireEvent.click(again);
  cleanup();
  vi.unstubAllGlobals();
});

test("reads a Fountain script", () => {
  const script = readFountain(SCRIPT);
  expect(script.title).toBe("Glass Bay");
  expect(script.scenes.map((s) => [s.number, s.heading])).toEqual([["7", "EXT. OLD HARBOUR - DUSK"], ["1", "INT./EXT. MIRA'S CAR – NIGHT"]]);
  expect(script.scenes[0]!.blocks).toEqual([
    { kind: "action", text: "A small ferry is leaving. It rolls in the grey swell." },
    { kind: "speech", text: "The light is back. I knew it.", speaker: "Mira", manner: "whispering", unseen: true },
  ]);
  expect(script.scenes[1]!.blocks).toEqual([{ kind: "speech", text: "Then we still have time.", speaker: "Sol" }, { kind: "action", text: "THE END" }]);
});

test("reads the same scenes from a Final Draft file", () => {
  const script = readScript(FDX);
  const fountain = readFountain(SCRIPT);
  expect(script.title).toBe("Glass Bay");
  expect(script.scenes[0]).toEqual(fountain.scenes[0]);
  expect(script.scenes[1]!.blocks.map((b) => [b.speaker, b.text])).toEqual([["Sol", "Then we still have time."], ["Mira", "R&D will wait."]]);
});

test("knows names, shouting and forced lines apart", () => {
  const blocks = (text: string) => readFountain(text).scenes.flatMap((s) => s.blocks.map((b) => [b.speaker ?? b.kind, b.text]));
  expect(blocks("BOOM!\nThe door flies open.")).toEqual([["action", "BOOM! The door flies open."]]);
  expect(blocks("DR. LEE\nHello.")).toEqual([["Dr. Lee", "Hello."]]);
  expect(blocks("@McCLANE\nHello.")).toEqual([["McCLANE", "Hello."]]);
  expect(blocks("!MIRA\nis a boat.")).toEqual([["action", "MIRA is a boat."]]);
  expect(blocks("A SIGN SAYS\n\nCLOSED")).toEqual([["action", "A SIGN SAYS"], ["action", "CLOSED"]]);
  expect(blocks("MIRA\nOne.\n  \nTwo.\n\nShe goes.")).toEqual([["Mira", "One. Two."], ["action", "She goes."]]);
  expect(blocks("МИРА\nСвет вернулся.")).toEqual([["Мира", "Свет вернулся."]]);
  expect(blocks("船が港を出る。\n朝の光。")).toEqual([["action", "船が港を出る。 朝の光。"]]);
  expect(blocks("2 * 3 * 4 and snake_case_name and \\*stars\\*")).toEqual([["action", "2 * 3 * 4 and snake_case_name and *stars*"]]);
  expect(readFountain(".FLASHBACK\n\nRain.\n\n...and more rain.").scenes).toMatchObject([{ heading: "FLASHBACK", blocks: [{ text: "Rain." }, { text: "...and more rain." }] }]);
});

test("numbers scenes without repeating a printed number", () => {
  const numbers = readFountain("INT. A\n\nx\n\nINT. B #1#\n\nx\n\nINT. C\n\nx").scenes.map((s) => s.number);
  expect(numbers).toEqual(["2", "1", "3"]);
  expect([0, 25, 26, 701, 702].map(letter)).toEqual(["A", "Z", "AA", "ZZ", "AAA"]);
});

test("writes headings and names for people to read", () => {
  expect(place("EXT. OLD HARBOUR - DUSK")).toBe("Outside Old Harbour, dusk.");
  expect(place("INT./EXT. MIRA'S CAR – NIGHT")).toBe("Inside and outside Mira's Car, night.");
  expect(place("I/E. BOAT")).toBe("Inside and outside Boat.");
  expect(place("INT. Hotel Paris - Room 4 - DAY - MOMENTS LATER")).toBe("Inside Hotel Paris, Room 4, day.");
  expect(place("INTERNATIONAL AIRPORT")).toBe("International Airport.");
  expect(place("INT.")).toBe("");
  expect(readable("O'BRIEN AND THE DOG'S BOWL")).toBe("O'Brien And The Dog's Bowl");
  expect(speakerOf("MIRA (O.S.)")).toEqual({ name: "Mira", unseen: true });
  expect(speakerOf("MIRA (CONT'D)")).toEqual({ name: "Mira", unseen: false });
});

test("makes shots with a place, a cast and time to speak", () => {
  const { scenes } = readFountain("EXT. HARBOUR - DUSK\n\nMira walks along the pier. She stops.\n\nMIRA\n(quietly)\nThe light is back.\n\nRADIO (V.O.)\nTurn back.");
  const cast = newCast(scenes, []);
  expect(cast.map((c) => c.name)).toEqual(["Mira"]);
  const shots = sceneShots(scenes[0]!, cast);
  expect(shots.map((s) => s.title)).toEqual(["1A wide", "1B medium", "1C close-up", "1D medium"]);
  expect(shots.map((s) => s.action)).toEqual([
    "Outside Harbour, dusk. Mira walks along the pier.",
    "Outside Harbour, dusk. She stops.",
    "Outside Harbour, dusk. Mira says (quietly), “The light is back.”",
    "Outside Harbour, dusk. Radio, off screen, says, “Turn back.”",
  ]);
  expect(shots.map((s) => s.characterIds.length)).toEqual([1, 0, 1, 0]);
  expect(sceneShots(scenes[0]!, cast, false)[1]!.action).toBe("She stops.");
});

test("cuts a long speech between sentences without losing a word", () => {
  const speech = Array.from({ length: 12 }, (_, i) => `This is sentence number ${i} of a long speech.`).join(" ");
  const pieces = splitSpeech(speech);
  expect(pieces.length).toBeGreaterThan(3);
  expect(pieces.join(" ")).toBe(speech);
  const shots = sceneShots({ number: "1", heading: "", blocks: [{ kind: "speech", speaker: "Mira", text: speech }] }, []);
  expect(Math.max(...shots.map((s) => s.durationSec))).toBeLessThanOrEqual(8);
  expect(shots.every((s, i) => s.framing !== shots[i - 1]?.framing)).toBe(true);
});

test("adds scenes, keeps the known cast and survives saving", () => {
  const script = readFountain(SCRIPT);
  const before = { ...sampleProject(), characters: [{ id: "c1", name: "sol", description: "A captain", wardrobe: "Blue coat" }] };
  const added = addScenes(before, script, script.scenes, { replace: false, withPlace: true });
  expect(added.title).toBe("The Signal");
  expect(added.shots.slice(0, 3)).toEqual(before.shots);
  expect(added.characters).toHaveLength(1);
  expect(added.shots.find((s) => s.action.includes("still have time"))!.characterIds).toEqual(["c1"]);
  expect(normalizeProject(JSON.parse(JSON.stringify(added)))).toEqual(added);
  const replaced = addScenes(before, script, script.scenes.slice(1), { replace: true, withPlace: true });
  expect(replaced.title).toBe("Glass Bay");
  expect(replaced.shots).toHaveLength(2);
});

test("reads older encodings and explains files it cannot read", async () => {
  const wide = new Uint8Array([0xff, 0xfe, ...Array.from("INT. CAFÉ\n\nRain.", (c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8]).flat()]);
  expect((await openScript(file(wide))).scenes[0]!.heading).toBe("INT. CAFÉ");
  expect(decode(new Uint8Array([0x43, 0x41, 0x46, 0xc9]))).toBe("CAFÉ");
  await expect(openScript(file("%PDF-1.7"))).rejects.toThrow("A PDF has no scenes");
  await expect(openScript(file("PK\u0003\u0004"))).rejects.toThrow("not a text file");
  await expect(openScript(file("<?xml version='1.0'?><FinalDraft><Content>"))).rejects.toThrow("damaged");
  await expect(openScript(file("Title: Empty\n\nINT. NOWHERE"))).rejects.toThrow("no scene");
});

test("opens a file, chooses a scene and adds it to the board", async () => {
  render(<module.Component />);
  fireEvent.change(screen.getByLabelText("Open a script"), { target: { files: [file(SCRIPT)] } });
  await waitFor(() => screen.getByText("Glass Bay"));
  expect(screen.getByText(/2 of 2 scenes, 5 shots/).textContent).toContain("New in the cast: Sol");
  fireEvent.click(screen.getByLabelText("Use scene 7, EXT. OLD HARBOUR - DUSK"));
  fireEvent.click(screen.getByText("Add to storyboard"));
  const { project, selectedId } = getState();
  expect(project.shots.slice(3).map((s) => s.title)).toEqual(["1A close-up", "1B medium"]);
  expect(selectedId).toBe(project.shots[3]!.id);
  expect(project.characters.map((c) => c.name)).toEqual(["The engineer", "Sol"]);
  expect(screen.getAllByText("On the board")).toHaveLength(1);
});

test("starts a long script with one scene, and keeps it open in another tab", async () => {
  const long = Array.from({ length: 80 }, (_, i) => `INT. ROOM ${i}\n\nA door opens.`).join("\n\n");
  const first = render(<module.Component />);
  fireEvent.change(screen.getByLabelText("Or paste it"), { target: { value: long } });
  fireEvent.click(screen.getByText("Read script"));
  await waitFor(() => screen.getByText(/1 of 80 scenes, 1 shot,/));
  first.unmount();
  render(<module.Component />);
  fireEvent.click(screen.getByText("Choose all"));
  screen.getByText(/80 of 80 scenes, 80 shots/);
});
