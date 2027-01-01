import { describe, expect, it } from 'vitest';
import { breakdown, countWords, wrapLine } from '../src/index.ts';

const chinese = '最后一班列车在日出之前缓缓驶过那座古老的石桥，车上的每一位乘客都不约而同地转过头去，望着桥下那条安静的河流。';
const japanese = '最終列車は夜明け前に古い石橋をゆっくりと渡り、乗っていた人々は皆、静かに流れる川の方へ目を向けた。';
const thai = 'รถไฟขบวนสุดท้ายแล่นข้ามสะพานหินเก่าแก่ก่อนพระอาทิตย์ขึ้นและผู้โดยสารทุกคนหันไปมองแม่น้ำอันเงียบสงบเบื้องล่าง';
/** A CJK character is as wide as it is tall. Everything else is about half that. */
const width = (row: string) => Array.from(row).reduce((sum, c) => sum + (/[\u3000-\u9fff\uff00-\uffef]/.test(c) ? 2 : 1), 0);

describe('words without spaces', () => {
  it('counts spaced text by its spaces', () => {
    expect(countWords("  The state-of-the-art camera doesn't  move. ")).toBe(5);
    expect(countWords('기차가 새벽에 도착했다')).toBe(3);
    expect(countWords('')).toBe(1);
  });
  it('counts the words in Chinese, Japanese and Thai', () => {
    for (const line of [chinese, japanese, thai]) { expect(countWords(line)).toBeGreaterThan(15); expect(countWords(line)).toBeLessThan(45); }
    expect(countWords('Open 我们的 app')).toBeGreaterThan(2);
    expect(countWords('。')).toBe(1);
  });
  it('gives a longer sentence a longer shot', () => {
    expect(breakdown('火车来了。')[0]!.durationSec).toBeLessThan(4);
    for (const line of [chinese, japanese, thai]) expect(breakdown(line)[0]!.durationSec).toBeGreaterThan(5);
  });
});

describe('line breaks', () => {
  it('keeps spaced text the same', () => {
    expect(wrapLine('The last train crossed the bridge', 14, width)).toEqual(['The last train', 'crossed the', 'bridge']);
    expect(wrapLine('Two  spaces', 20, width)).toEqual(['Two  spaces']);
    expect(wrapLine('', 20, width)).toEqual(['']);
  });
  it('fits text without spaces, keeps every character and never starts a row with closing punctuation or small kana', () => {
    for (const line of [chinese, japanese, thai]) for (let max = 12; max < 60; max++) {
      const rows = wrapLine(line, max, width);
      expect(rows.length).toBeGreaterThan(1); expect(rows.join('')).toBe(line);
      for (const row of rows) { expect(width(row)).toBeLessThanOrEqual(max); expect(row).not.toMatch(/^[，。、っ]/); }
    }
  });
  it('keeps opening punctuation with the next word', () => {
    for (let max = 12; max < 30; max++) for (const row of wrapLine('他说：「（火车）来了」，然后离开。', max, width)) { expect(row).not.toMatch(/[「（]$/); expect(row).not.toMatch(/^[」）]/); }
  });
  it('mixes with spaced words and breaks one that is too wide', () => {
    expect(wrapLine('Open 我们的火车', 9, width)[0]).toMatch(/^Open ./);
    expect(wrapLine('go abcdefghij', 4, width)).toEqual(['go', 'abcd', 'efgh', 'ij']);
  });
});
