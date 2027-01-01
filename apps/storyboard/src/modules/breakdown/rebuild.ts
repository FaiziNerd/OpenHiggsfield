import type { Shot } from "../../core/model.ts";

export interface RebuildResult {
  shots: Shot[];
  kept: number;
  added: number;
  removed: number;
}

/** Reuse edited shots only where the sentence is exactly the same, in occurrence order. */
export function mergeRebuild(existing: Shot[], fresh: Shot[]): RebuildResult {
  const pools = new Map<string, Shot[]>();
  for (const shot of existing) {
    const key = shot.action.trim();
    if (!key) continue;
    const queue = pools.get(key) ?? [];
    queue.push(shot);
    pools.set(key, queue);
  }
  let kept = 0;
  const shots = fresh.map((shot) => {
    const old = pools.get(shot.action.trim())?.shift();
    if (!old) return shot;
    kept++;
    return old;
  });
  return { shots, kept, added: fresh.length - kept, removed: existing.length - kept };
}
