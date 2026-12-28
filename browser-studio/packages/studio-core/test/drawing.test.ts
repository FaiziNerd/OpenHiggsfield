import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { arrow, bounds, buildPrompt, exportBundle, guidedPrompt, hasExtent, importBundle, keep, newProject, newShot, normalizeProject, picturePoint, pixelsAt, previewSize, revise, shotDrawing, withDrawing, type Drawing, type DrawingHistory } from '../src/index.ts';

const a = { x: 0, y: 0 }; const b = { x: 1, y: 0.5 };
const drawing: Drawing = { marks: [{ tool: 'curve', points: [a, b], size: 8, colour: '#112233', bend: -0.4 }], note: 'Move along the curve.', send: true };
it('maps scaled client coordinates independently and clips drags to the picture', () => {
  const rect = { left: 20, top: 100, width: 300, height: 200 };
  expect(picturePoint(-20, 10, rect)).toEqual(a);
  expect(pixelsAt(picturePoint(400, 200, rect), 900, 600)).toEqual({ x: 900, y: 300 });
  expect(bounds(b, a)).toEqual({ x: 0, y: 0, width: 1, height: 0.5 });
});
it('keeps dots but rejects empty shapes and preserves portrait proportions', () => {
  expect(hasExtent('brush', [a])).toBe(true); expect(hasExtent('arrow', [a, a])).toBe(false);
  expect(hasExtent('ellipse', [a, { x: 0, y: 1 }])).toBe(false); expect(hasExtent('box', [b, a])).toBe(true);
  expect(previewSize(0.5)).toEqual({ width: 550, height: 1100 });
});
it('turns the arrowhead with the curve and limits short heads', () => {
  const tip = { x: 100, y: 0 };
  const line = arrow(a, tip, 5); const bent = arrow(a, tip, 5, -0.5);
  expect(line.control).toEqual({ x: 50, y: 0 }); expect(line.left.y).toBeCloseTo(-line.right.y);
  expect(bent.control).toEqual({ x: 50, y: -50 }); expect(bent.left.y).toBeLessThan(0); expect(bent.right.y).toBeLessThan(0);
  expect(arrow(a, a, 5).left).toEqual(a); expect(arrow(a, b, 100).left.x).toBeGreaterThan(0);
});
it('undoes clears and drops redo on a new branch without changing saved marks', () => {
  const initial: DrawingHistory = { marks: drawing.marks, past: [], future: [] };
  const clear = revise(initial, []); const restored = revise(clear, 'undo');
  expect(restored.marks).toEqual(drawing.marks); expect(revise(restored, 'redo')).toEqual(clear);
  expect(revise(restored, drawing.marks).future).toEqual([]); expect(revise(initial, 'undo')).toBe(initial);
});
it('only includes active notes once and leaves the original prompt alone', () => {
  expect(guidedPrompt('Run', [drawing, drawing])).toBe('Run\nMove along the curve.');
  expect(guidedPrompt('Run', [undefined, { ...drawing, send: false }, { ...drawing, marks: [] }])).toBe('Run');
});
it('keeps editable marks with their picture through replacement and project file imports', async () => {
  const imageId = await keep(new Blob(['original'], { type: 'image/png' }));
  const shot = withDrawing(newShot({ imageId, extras: { custom: 42 } }), drawing);
  const project = newProject({ shots: [shot] });
  expect(buildPrompt(project, shot, true)).toContain(drawing.note);
  expect(buildPrompt(project, { ...shot, imageId: 'another' })).not.toContain(drawing.note);
  const clean = withDrawing(shot, { ...drawing, send: false });
  expect(shotDrawing(clean)?.marks).toEqual(drawing.marks); expect(buildPrompt(project, clean)).not.toContain(drawing.note);
  const result = await importBundle(await (await exportBundle(project)).file.text()); const back = result.shots[0]!;
  expect(back.imageId).not.toBe(imageId); expect(shotDrawing(back)).toMatchObject(drawing); expect(back.extras.custom).toBe(42);
  expect(shotDrawing(withDrawing(back, { ...drawing, marks: [] }))).toBeUndefined();
  expect(shotDrawing(normalizeProject({ version: 1, shots: [{}] }).shots[0]!)).toBeUndefined();
  expect(shotDrawing({ ...shot, extras: { drawings: [{ imageId, ...drawing, marks: [null] }] } })).toBeUndefined();
});
