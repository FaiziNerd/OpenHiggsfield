// Reframe a picture without a pointer in each interface language, and list any label left in English.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { checkBrowser, root } from './check-browser.mjs';

const words = {
  en: { file: 'Choose image', clip: 'Choose video', example: 'Try an example', shape: 'Shape', extend: 'Extend the edges', generate: 'Generate edges', follow: 'Follow subject', mark: 'Mark subject' },
  es: { file: 'Elegir imagen', clip: 'Elegir vídeo', example: 'Probar un ejemplo', shape: 'Forma', extend: 'Ampliar los bordes', generate: 'Generar bordes', follow: 'Seguir al sujeto', mark: 'Marcar el sujeto' },
  ar: { file: 'اختيار صورة', clip: 'اختيار فيديو', example: 'تجربة مثال', shape: 'الشكل', extend: 'توسيع الحواف', generate: 'توليد الحواف', follow: 'تتبّع العنصر', mark: 'تحديد العنصر' },
};
// File titles and the names of formats, models and services stay as they are.
const names = /\b(ImagineArt|Extended · Petrol station at night|Petrol station at night|after-hours\.\w+|PNG|MP4|MB|px|Z-Image Turbo|Qwen Image Edit( Plus)?|LTX Reframe|Wan VACE|fal|zoom|ComfyUI)\b/gi;
const english = (page, scope) => page.locator(scope).evaluate((element, source) => {
  const found = [];
  const add = text => { const rest = text.replace(new RegExp(source, 'gi'), '').trim(); if (/[A-Za-z]{2}/.test(rest)) found.push(text.trim()); };
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) add(walker.currentNode.data);
  for (const node of element.querySelectorAll('[aria-label],[title],[placeholder],[alt]'))
    for (const name of ['aria-label', 'title', 'placeholder', 'alt']) add(node.getAttribute(name) ?? '');
  return [...new Set(found)];
}, names.source);

await checkBrowser(async ({ page, base, goto, button, capture, width }) => {
  for (const [locale, word] of Object.entries(words)) {
    await goto('#/languages');
    await page.evaluate(value => localStorage.setItem('openhiggsfield.language', value), locale);
    await page.goto(base + '?' + locale + '#/reframe');
    const focus = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent);
    const settle = name => page.waitForFunction(name => (document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent) === name, name);
    // Spanish shares some words with English, so only Arabic can be checked letter by letter.
    const complete = async (scope, step) => { if (locale === 'ar') assert.deepEqual(await english(page, scope), [], step); };
    await button(word.example).waitFor();
    await complete('.reframe-page', 'start');
    await button(word.file).press('Enter');
    await page.getByRole('dialog').waitFor();
    for (const tab of await page.getByRole('dialog').getByRole('tab').all()) { await tab.press('Enter'); await complete('dialog', 'picker'); }
    await page.keyboard.press('Escape');
    await settle(word.file);
    await button(word.example).press('Enter');
    await settle(word.shape + ': 9:16');
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await settle(word.shape + ': 1:1');
    const horizontal = page.locator('.framing-controls input[type=range]').nth(1);
    await horizontal.press('ArrowRight');
    assert.equal(await horizontal.inputValue(), '51', 'Right moves the crop right in every language');
    await button(word.extend).press('Enter');
    await page.waitForFunction(() => document.activeElement?.closest('.reframe-fill [role=tab]'));
    for (const key of ['ArrowRight', 'ArrowLeft', 'End', 'Home']) await page.keyboard.press(key);
    const fills = page.locator('.reframe-fill [role=tab]');
    for (let i = 2; i >= 0; i--) { await fills.nth(i).press('Enter'); await complete('.reframe-page', 'fill ' + i); }
    await capture(locale + '-edges');
    await button(word.generate).press('Enter');
    await page.waitForFunction(() => document.activeElement?.matches('.reframe-stop'));
    await complete('.reframe-page', 'working');
    await page.locator('.reframe-result').waitFor({ timeout: 60000 });
    await page.waitForFunction(() => document.activeElement?.matches('.reframe-main'));
    await complete('.reframe-page', 'result');
    await button(word.clip).click();
    await page.getByRole('dialog').locator('input[type=file]').setInputFiles(join(root, 'apps/web/public/reel/after-hours.mp4'));
    await settle(word.clip);
    await button(word.follow).press('Enter');
    await page.locator('.follow-area:enabled').press('ArrowRight');
    await page.locator('.follow .range').waitFor();
    assert.equal(await focus(), word.mark);
    await complete('dialog', 'tracking');
    await capture(locale + '-tracking');
    await page.keyboard.press('Escape');
    await settle(word.follow);
    await capture(locale + '-video');
  }
  console.log(width, 'Reframe works from the keyboard in', Object.keys(words).join(', '));
});
