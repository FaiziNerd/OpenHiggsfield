import { newShot, type Shot } from "./model.ts";

export const MAX_SHOT_SECONDS = 60;

export function canSplit(shot: Shot | undefined): boolean {
  return Boolean(shot && shot.durationSec >= 2);
}

export function canMerge(shot: Shot | undefined, next: Shot | undefined): boolean {
  return Boolean(shot && next && shot.durationSec + next.durationSec <= MAX_SHOT_SECONDS);
}

export function hasSoloDetails(shot: Shot): boolean {
  return Boolean(shot.imageId || shot.videoId || Object.keys(shot.extras ?? {}).length);
}

export function splitShot(shot: Shot, after: number): [Shot, Shot] {
  if (!Number.isFinite(after) || after < 1 || shot.durationSec - after < 1)
    throw new Error("Choose a split at least 1 second from both ends of a shot that is at least 2 seconds long.");
  return [
    { ...shot, durationSec: after },
    newShot({
      title: shot.title + " 2",
      durationSec: shot.durationSec - after,
      framing: shot.framing,
      move: shot.move,
      speed: shot.speed,
      characterIds: [...shot.characterIds],
    }),
  ];
}

export function mergeShots(shot: Shot, next: Shot): Shot {
  const durationSec = shot.durationSec + next.durationSec;
  if (!Number.isFinite(durationSec) || durationSec > MAX_SHOT_SECONDS)
    throw new Error("A merged shot must be 60 seconds or less.");
  return {
    ...shot,
    durationSec,
    action: [shot.action.trim(), next.action.trim()].filter(Boolean).join(" "),
    characterIds: [...new Set([...shot.characterIds, ...next.characterIds])],
  };
}
