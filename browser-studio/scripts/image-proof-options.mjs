// Identical UI path in the simulated setup check and the opt-in local run.
import assert from 'node:assert/strict';
export const imageSeed=137;
export async function selectFullImage(page){
  const button=name=>page.getByRole('button',{name,exact:true});
  const option=name=>page.getByRole('menuitemradio',{name,exact:true});
  await button('Model: Z-Image Turbo').waitFor();
  await button('Shape: 1:1').waitFor();
  await button('Size: Draft · 512×512').click();
  await option('Full · 768×768').click();
  await button('Size: Full · 768×768').waitFor();
  await button('More settings').click();
  const seed=page.getByPlaceholder('Random');
  await seed.fill(String(imageSeed));
  assert.equal(await seed.inputValue(),String(imageSeed));
  await page.keyboard.press('Escape');
}
