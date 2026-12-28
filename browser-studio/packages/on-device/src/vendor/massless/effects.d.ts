import type { Finish, Renderer } from './renderer.js';
export interface EffectInfo { id: string; name: string; hint: string; duration: number; needsMatte?: boolean; looks: { id: string; name: string }[] }
export const EFFECTS: EffectInfo[];
export class EffectEngine {
  constructor(renderer: Renderer);
  prepare(image: unknown, depth: unknown): void;
  draw(id: string, look: string, t: number, ctx: Record<string, number>, fx: Finish, time: number, duration: number): void;
}
