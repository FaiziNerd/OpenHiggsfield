/**
 * Everything on screen that does not work yet. Each entry is shown in the app where it belongs and is written to docs/todo.md
 * by "npm run stubs". When you build one, delete its entry and its <Stub> together: the check fails if one is left behind.
 */
export interface Stub { title: string; what: string; how: string; where: string; size: 'small' | 'medium' | 'large' }
export const STUBS: Record<string, Stub> = {};
export type StubId = keyof typeof STUBS;
