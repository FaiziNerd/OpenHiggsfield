// Arrange Motion Design layers on the preview by pointer and by keyboard, and
// compare each outline with the pixels that disappear when its layer is hidden.
import assert from 'node:assert/strict';
import { checkBrowser } from './check-browser.mjs';

await checkBrowser(async ({ page, goto, button, capture, width }) => {
  const range = name => page.getByRole('slider', { name, exact: true });
  const canvas = page.getByLabel('Motion preview');
  const stage = page.getByRole('group', { name: 'Layers on the preview' });
  const box = name => stage.getByRole('button', { name, exact: true });
  const read = name => range(name).inputValue().then(Number);
  const settle = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const drag = async (target, dx, dy) => {
    const at = await target.boundingBox();
    const x = at.x + at.width / 2, y = at.y + at.height / 2;
    await page.mouse.move(x, y); await page.mouse.down();
    for (let i = 1; i <= 5; i++) await page.mouse.move(x + dx * i / 5, y + dy * i / 5);
    return () => page.mouse.up();
  };
  const outline = async name => {
    await box(name).focus();
    await settle();
    const shown = await box(name).boundingBox(), area = await canvas.boundingBox();
    await settle();
    await canvas.evaluate(el => { window.before = el.getContext('2d').getImageData(0, 0, el.width, el.height); });
    await button('Hide').click();
    await settle();
    const ink = await canvas.evaluate(el => {
      const now = el.getContext('2d').getImageData(0, 0, el.width, el.height).data, old = window.before.data;
      let left = el.width, top = el.height, right = 0, bottom = 0;
      for (let i = 0; i < now.length; i += 4) if (Math.abs(now[i] - old[i]) + Math.abs(now[i + 1] - old[i + 1]) + Math.abs(now[i + 2] - old[i + 2]) > 40) {
        const x = i / 4 % el.width, y = Math.floor(i / 4 / el.width);
        left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
      }
      return { left: left / el.width, right: right / el.width, top: top / el.height, bottom: bottom / el.height };
    });
    await button('Show').click();
    const edges = { left: (shown.x - area.x) / area.width, right: (shown.x + shown.width - area.x) / area.width, top: (shown.y - area.y) / area.height, bottom: (shown.y + shown.height - area.y) / area.height };
    const text = name + ' ' + JSON.stringify({ edges, ink });
    for (const side of ['left', 'top']) assert.ok(edges[side] < ink[side] + .012, text);
    for (const side of ['right', 'bottom']) assert.ok(edges[side] > ink[side] - .012, text);
    assert.ok(ink.left - edges.left < .05 && edges.right - ink.right < .05, text);
    return ink;
  };

  // Match the renderer across both snapshots. Chrome can switch from GPU to
  // software after repeated readbacks, changing antialiasing on untouched layers.
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(kind, options) {
      return context.call(this, kind, kind === '2d' && this.matches('.md-canvas > canvas') ? { ...options, willReadFrequently: true } : options);
    };
  });
  await goto('#/motion-design');
  await stage.waitFor({ timeout: 2000 }).catch(() => button('Pause').click());
  await stage.waitFor();
  const area = await canvas.boundingBox();

  // A click selects and opens the settings. A drag is one undo step.
  const release = await drag(box('Headline'), area.width * .2, area.height * .15);
  await capture('layers-drag');
  await release();
  const moved = [await read('Position X'), await read('Position Y')];
  assert.ok(Math.abs(moved[0] - 20) <= 1 && Math.abs(moved[1] - 15) <= 1, 'Moved to ' + moved);
  await button('Undo').click();
  assert.deepEqual([await read('Position X'), await read('Position Y')], [0, 0]);
  await button('Redo').click();
  assert.equal(await read('Position X'), moved[0]);

  // The same layer without a pointer.
  await box('Headline').focus();
  await page.keyboard.press('0');
  for (const key of ['ArrowRight', 'ArrowRight', 'Shift+ArrowUp', '-', '-', ']']) await page.keyboard.press(key);
  assert.deepEqual([await read('Position X'), await read('Position Y'), await read('Size'), await read('Rotation')], [2, -10, 90, 1]);
  assert.match(await stage.getByRole('status').innerText(), /X 2 · Y -10 · 90% · 1°/);
  await page.keyboard.press('0');

  // Outlines match the drawing, also after moving, turning and resizing.
  await outline('Headline');
  await outline('Eyebrow');
  await button('Add text layer').click();
  await page.getByRole('textbox', { name: 'Layer text' }).fill('SPRING SURVEY');
  await box('Text 1').focus();
  for (const key of ['ArrowDown', '+', '+', 'Shift+{', 'Shift+{', 'Shift+ArrowLeft']) await page.keyboard.press(key);
  await outline('Text 1');
  await box('Text 1').focus();
  const size = await read('Size'), turn = await read('Rotation');
  await (await drag(stage.locator('.md-size'), 14, 8))();
  await (await drag(stage.locator('.md-turn'), 20, 0))();
  assert.notEqual(await read('Size'), size);
  assert.notEqual(await read('Rotation'), turn);
  await capture('layers-turned');

  // Once a layer has keyframes, a drag records one at this frame.
  await button('Add keyframe').click();
  await range('Preview position').fill('20');
  await box('Text 1').waitFor();
  await (await drag(box('Text 1'), -area.width * .15, 0))();
  assert.equal(await page.getByRole('group', { name: 'Layer keyframes' }).getByRole('button').count(), 2);

  // Playing hides the outlines. Charts and logos have their own.
  await button('Play').click();
  await stage.waitFor({ state: 'hidden' });
  await button('Pause').click();
  await page.getByRole('tab', { name: 'Design', exact: true }).click();
  for (const template of ['Data story', 'Identity']) {
    await page.getByRole('combobox', { name: 'Apply template' }).selectOption(template);
    await page.getByRole('slider', { name: 'Preview position' }).press('End');
    await page.getByRole('tab', { name: 'Layers', exact: true }).click();
    for (const name of ['Headline', 'Chart or logo']) await outline(name);
    await page.getByRole('tab', { name: 'Design', exact: true }).click();
  }
  for (const shape of ['9:16', '1:1']) {
    await page.getByRole('tab', { name: shape, exact: true }).click();
    await page.getByRole('tab', { name: 'Layers', exact: true }).click();
    await outline('Headline');
  }
  await capture('layers-square');

  // Work from the keyboard in Arabic. Only the words people typed stay as they were.
  await page.getByText('Draft saved here').waitFor();
  const drawing = () => page.locator('.md-canvas > canvas').evaluate(el => el.toDataURL());
  const drawn = await drawing();
  await page.evaluate(() => localStorage.setItem('openhiggsfield.language', 'ar'));
  await page.reload();
  await stage.or(page.getByRole('group', { name: 'الطبقات على المعاينة' })).waitFor();
  const arabic = page.getByRole('group', { name: 'الطبقات على المعاينة' });
  // The layer controls can mount before the worker returns the saved frame.
  // Require the same pixels after restore, including on slower mobile browsers.
  await page.waitForFunction(expected => {
    const canvas = document.querySelector('.md-canvas[aria-busy="false"] > canvas');
    return canvas && canvas.toDataURL() === expected;
  }, drawn);
  assert.equal(await drawing() === drawn, true, 'The design looks the same in a right-to-left page');
  const english = [];
  for (const index of [0, 1, 2, 3]) {
    await page.locator('.md-form [role=tablist]').first().getByRole('tab').nth(index).click();
    await settle();
    english.push(...await page.locator('.md-page').evaluate(root => {
      const found = [], add = text => { if (/[A-Za-z]{2}/.test(text.replace(/\b(fps|PNG|JPEG|Studio notes)\b/g, ''))) found.push(text.trim()); };
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) if (!walker.currentNode.parentElement.closest('textarea,[translate=no]')) add(walker.currentNode.data);
      for (const node of root.querySelectorAll('[aria-label],[title],[placeholder]')) for (const name of ['aria-label', 'title', 'placeholder']) add(node.getAttribute(name) ?? '');
      return found;
    }));
  }
  assert.deepEqual([...new Set(english)], [], 'Left in English');
  await page.locator('.md-form [role=tablist]').first().getByRole('tab').nth(1).click();
  const headline = arabic.getByRole('button', { name: 'العنوان الرئيسي', exact: true });
  await headline.focus();
  await page.keyboard.press('0');
  await settle();
  const from = await headline.boundingBox();
  await page.keyboard.press('Shift+ArrowRight');
  await settle();
  assert.ok((await headline.boundingBox()).x > from.x, 'Right moves right in a right-to-left page');
  await capture('layers-arabic');
  console.log(width, 'layers arranged on the preview by pointer and keyboard');
});
