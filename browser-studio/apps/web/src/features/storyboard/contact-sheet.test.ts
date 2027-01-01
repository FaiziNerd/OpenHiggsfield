import { describe, expect, it } from 'vitest';
import { contain, lines, sheetLayout } from './contact-sheet.ts';

describe('storyboard contact sheet', () => {
  it('allocates cards in timeline order with bounded dimensions', () => {
    const sheet = sheetLayout(8);
    expect(sheet.cards).toHaveLength(8);
    expect(sheet.cards[1]!.y).toBe(sheet.cards[0]!.y);
    expect(sheet.cards[2]!.y).toBeGreaterThan(sheet.cards[0]!.y);
    expect(sheet.height).toBeLessThan(2400);
    expect(sheetLayout(1).height).toBeLessThan(sheetLayout(3).height);
    expect(() => sheetLayout(0)).toThrow();
    expect(() => sheetLayout(9)).toThrow();
  });
  it('contains portrait and wide images without cropping or distortion', () => {
    expect(contain(100, 200, 300, 200)).toEqual({x: 100, y: 0, width: 100, height: 200});
    expect(contain(600, 200, 300, 200)).toEqual({x: 0, y: 50, width: 300, height: 100});
    expect(() => contain(0, 1, 300, 200)).toThrow();
  });
  it('wraps words and grapheme clusters into bounded lines and indicates truncation', () => {
    const width = (s: string) => Array.from(new Intl.Segmenter(undefined, {granularity: 'grapheme'}).segment(s)).length;
    expect(lines('hello world', width, 6, 3)).toEqual(['hello', 'world']);
    expect(lines('你好世界你好世界', width, 4, 2)).toEqual(['你好世界', '你好世界']);
    expect(lines('abcdefghijkl', width, 4, 2)).toEqual(['abcd', 'efg…']);
    expect(lines('👩‍🚀👩‍🚀👩‍🚀', width, 2, 2)).toEqual(['👩‍🚀👩‍🚀', '👩‍🚀']);
  });
});
