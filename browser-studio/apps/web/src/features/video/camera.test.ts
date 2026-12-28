import { expect, it } from 'vitest';
import { cameraFrom, cameraPrompt } from './camera.tsx';

it('orders two unique camera directions from a shareable URL', () => {
  const plan = cameraFrom(new URLSearchParams('move=unknown&move=dolly-in&move=dolly-in&move=pan-left&move=zoom-in&timing=sequence'));
  expect(plan).toEqual({ moves: ['dolly-in', 'pan-left'], timing: 'sequence' });
  expect(cameraPrompt('A pier', plan)).toMatch(/A pier.*First half.*physically moves.*Second half.*pans smoothly/s);
});

it('combines movements or sequences a static shot and leaves the original text alone when empty', () => {
  expect(cameraPrompt('Fog', cameraFrom(new URLSearchParams('move=zoom-out&move=pan-left')))).toContain('Combine both movements');
  expect(cameraFrom(new URLSearchParams('move=static&move=zoom-in')).timing).toBe('sequence');
  expect(cameraPrompt('Fog', cameraFrom(new URLSearchParams()))).toBe('Fog');
});
