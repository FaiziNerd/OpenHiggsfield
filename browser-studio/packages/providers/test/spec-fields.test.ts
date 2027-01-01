import { describe, expect, it } from 'vitest';
import { specFrom } from '../src/index.ts';

describe('model settings', () => {
  const base = { id: 'speech', provider: 'fal', name: 'Speech', maker: 'X', output: 'audio' as const, about: '' };
  const words = { name: 'text', kind: 'text' as const, required: true };
  const style = { name: 'prompt', kind: 'text' as const, maxLength: 100 };
  it.each([[[style, words]], [[words, style]]])('writes the prompt into the required text field', (fields) => {
    const spec = specFrom(base, fields);
    expect(spec).toMatchObject({ promptKey: 'text', promptRequired: true });
    expect(spec.promptMax).toBeUndefined();
  });
});
