// Turns the scenes of a script into shots, with plain rules and no model.
import { newId, newShot, type Character, type Project, type Shot } from "../../core/model.ts";
import { breakdown, splitSentences } from "../breakdown/breakdown.ts";
import { NOBODY, place, type Scene, type Script } from "./script.ts";

/** Video models make clips of a few seconds, so a longer speech is cut between sentences. */
const LONGEST = 8;
const WORDS_PER_SECOND = 2.5;

function countWords(text: string): number {
  let words = 0;
  for (const part of new Intl.Segmenter(undefined, { granularity: "word" }).segment(text)) if (part.isWordLike) words++;
  return words;
}
const spokenSeconds = (text: string) => countWords(text) / WORDS_PER_SECOND + 0.5;

/** Whole sentences that can be said within one shot. One very long sentence stays whole. */
export function splitSpeech(text: string): string[] {
  const pieces: string[] = [];
  for (const sentence of splitSentences(text)) {
    const longer = pieces.length ? `${pieces.at(-1)} ${sentence}` : sentence;
    if (pieces.length && spokenSeconds(longer) <= LONGEST) pieces[pieces.length - 1] = longer;
    else pieces.push(sentence);
  }
  return pieces;
}

const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/** Everybody who is seen speaking, in order, who is not in the cast yet. */
export function newCast(scenes: Scene[], cast: Character[]): Character[] {
  const found: Character[] = [];
  for (const { speaker, unseen } of scenes.flatMap((s) => s.blocks)) {
    if (!speaker || unseen) continue;
    if (![...cast, ...found].some((c) => sameName(c.name, speaker))) found.push({ id: newId("char"), name: speaker, description: "", wardrobe: "" });
  }
  return found;
}

/** A, B ... Z, AA, AB: how a film crew names the shots of a scene. */
export function letter(index: number): string {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

export function sceneShots(scene: Scene, cast: Character[], withPlace = true): Shot[] {
  const shots: Shot[] = [];
  for (const block of scene.blocks) {
    if (block.kind === "action") {
      shots.push(...breakdown(block.text, cast));
      continue;
    }
    const who = block.speaker ?? NOBODY;
    const person = cast.find((c) => sameName(c.name, who));
    splitSpeech(block.text).forEach((words, i) => {
      const before = shots.at(-1);
      // Two shots of the same size in a row look like a jump.
      const framing = before?.framing === "close-up" ? "medium" : "close-up";
      const manner = i === 0 && block.manner ? ` (${block.manner})` : "";
      shots.push(newShot({
        framing,
        durationSec: Math.min(60, Math.max(2, Math.ceil(spokenSeconds(words)))),
        action: `${who}${block.unseen && block.speaker !== NOBODY ? ", off screen," : ""} says${manner}, \u201c${words}\u201d`,
        characterIds: person && !block.unseen ? [person.id] : [],
      }));
    });
  }
  const where = withPlace ? place(scene.heading) : "";
  return shots.map((shot, i) => ({
    ...shot,
    title: `${scene.number}${letter(i)} ${shot.framing}`,
    action: where ? `${where} ${shot.action}` : shot.action,
    extras: { ...shot.extras, screenplay: { scene: scene.number, heading: scene.heading } },
  }));
}

/** True when shots of this scene are on the board already. */
export function onBoard(scene: Scene, shots: Shot[]): boolean {
  return shots.some((shot) => {
    const from = shot.extras.screenplay as { scene?: unknown; heading?: unknown } | undefined;
    return from?.scene === scene.number && from.heading === scene.heading;
  });
}

export function addScenes(project: Project, script: Script, scenes: Scene[], options: { replace: boolean; withPlace: boolean }): Project {
  const characters = [...project.characters, ...newCast(scenes, project.characters)];
  const shots = scenes.flatMap((s) => sceneShots(s, characters, options.withPlace));
  return {
    ...project,
    title: options.replace && script.title ? script.title : project.title,
    characters,
    shots: options.replace ? shots : [...project.shots, ...shots],
  };
}
