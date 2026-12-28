import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { readOne } from '../src/database.ts';
import type { Project } from '@openhiggsfield/contracts';
import { asset, cameraCone, editShot, exportBundle, footprint, importBundle, keep, moveOnFloor, newBlocking, newProject, newShot, normalizeProject, planHit, projects, stageCamera, stageItem, stagePlan, stagePreset, stageView, STAGE_MOVES } from '../src/index.ts';

it('projects a 36 mm gate and rotates an orthonormal camera frame', () => {
  const cam = { ...newBlocking().start, pitch: 0, lens: 36 };
  const wide = stageView(cam, 2); expect(wide.halfWidth).toBe(0.5); expect(wide.halfHeight).toBe(0.25);
  const portrait = stageView(cam, 0.5); expect(portrait.halfWidth).toBe(0.25); expect(portrait.halfHeight).toBe(0.5);
  expect(cameraCone(cam, 2, 4)).toEqual(expect.arrayContaining([{ x: -2, z: 1 }, { x: 2, z: 1 }]));
  const rolled = stageView({ ...cam, roll: 90, yaw: 90 }, 2);
  expect(rolled.right[1]).toBeCloseTo(1); expect(rolled.forward[0]).toBeCloseTo(1); expect(rolled.up[2]).toBeCloseTo(-1);
  const angled = stageView({ ...cam, yaw: -45, pitch: 59, roll: 132 }, 1);
  for (const a of [angled.right, angled.up, angled.forward]) expect(Math.hypot(...a)).toBeCloseTo(1);
  expect(angled.right.reduce((s, x, i) => s + x * angled.forward[i]!, 0)).toBeCloseTo(0);
});

it('interpolates manual endpoints by the short arc and keeps the catalogue path between edits', () => {
  const scene = newBlocking(); const start = { ...scene.start, yaw: 175 }; const end = { ...scene.end, yaw: -175, x: 2, height: 3, lens: 85 };
  const b = { ...scene, start, end };
  expect(stageCamera(b, -1)).toEqual(start); expect(stageCamera(b, 2)).toEqual(end);
  expect(stageCamera(b, 0.5)).toMatchObject({ yaw: 180, x: 1, height: 2.25, lens: 60 });
  const circle = newBlocking('360-orbit'); expect(circle.end.z).toBeCloseTo(circle.start.z);
  expect(stageCamera(circle, 0.5).z).toBeLessThan(-4);
  const edited = { ...circle, end: { ...circle.end, height: circle.end.height + 2 } };
  expect(stageCamera(edited, 0.5).height).toBeCloseTo(circle.start.height + 1);
  expect(stageCamera(edited, 0.5).z).toBeLessThan(-4);
  expect(stagePreset(circle, 'dolly-in', 1).end.z).toBeLessThan(4);
  expect(newBlocking('zoom-in').end.lens).toBeGreaterThan(35);
  for (const { id } of STAGE_MOVES) {
    const path = stagePlan(newBlocking(id, 2)).path;
    expect(path.every((c) => c.lens > 0 && c.height > 0 && Object.values(c).every(Number.isFinite))).toBe(true);
  }
});

it('picks a rotated wall and keeps moved objects on the floor plan', () => {
  const wall = { ...stageItem('wall'), turn: 90, scale: 2 };
  expect(planHit([footprint(wall)], 0.1, 2, 0.25)).toBe(0);
  expect(planHit([footprint(wall)], 1, -2, 0.25)).toBe(-1);
  const moved = moveOnFloor(wall, 3.017, 100);
  expect(moved).toMatchObject({ x: 3, z: 30, turn: 90, scale: 2 }); expect(wall.z).toBe(-2);
  expect(stagePlan({ ...newBlocking(), items: [moved] }).radius).toBeGreaterThan(30);
});

it('keeps old shots unchanged and sanitizes imported blocking', () => {
  const old = newProject({ shots: [newShot()] }); expect(normalizeProject(old)).toStrictEqual(old);
  const raw = { ...old, shots: [{ blocking: { items: [null, { kind: 'unknown' }, { kind: 'person', scale: -1, pose: 'run' }], start: { lens: 0 }, end: { height: Infinity }, preset: { move: 'bad' } } }] };
  const b = normalizeProject(raw).shots[0]!.blocking!;
  expect(b.items).toEqual([{ ...stageItem('person'), scale: 0.1 }]); expect(b.start.lens).toBe(8);
  expect(b.end.height).toBe(1.5); expect(b.preset).toBeUndefined();
});

it('round-trips blocking and an independent guide through IndexedDB and a project file', async () => {
  const picture = await keep(new Blob(['real'], { type: 'image/jpeg' })); const guideId = await keep(new Blob(['guide'], { type: 'image/png' }));
  const shot = newShot({ imageId: picture }); const second = newShot(); const blocking = newBlocking('arc-left');
  blocking.items.push({ ...stageItem('person', 1), pose: 'point' }, stageItem('car', 2));
  const p = editShot(newProject({ shots: [shot, second] }), shot.id, { blocking, guideId });
  expect(p.shots[0]!.imageId).toBe(picture); expect(p.shots[1]).toEqual(second);
  await projects.save(p); const stored = await readOne<Project>('projects', p.id); expect(stored).toEqual(p);
  const { file, missing } = await exportBundle(stored!); expect(missing).toBe(0);
  const imported = (await importBundle(await file.text())).shots[0]!;
  expect(imported.blocking).toEqual(blocking); expect(imported.guideId).not.toBe(guideId);
  expect(await (await asset(imported.guideId))!.text()).toBe('guide'); expect(await (await asset(imported.imageId))!.text()).toBe('real');
});
