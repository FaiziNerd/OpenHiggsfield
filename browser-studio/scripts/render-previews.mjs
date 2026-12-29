// Rebuild the browser studio's example reel from the original procedural scenes.
// No inputs, external requests, model downloads, audio or third-party media.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const publicRoot = join(root, 'apps/web/public');
const manifest = join(root, 'docs/preview-media.json');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const covers = {
  animate:'portrait candy', billboard:'street neon', 'character-sheet':'portrait paper', colourise:'silk rose',
  comic:'temple crimson', cover:'planet moon', emoji:'blocks candy', expand:'peaks fog', 'face-swap':'portrait teal',
  figurine:'blocks paper', 'game-intro':'tunnel lime', hair:'portrait rose', headshot:'portrait golden',
  'in-hand':'product paper', interior:'room golden', 'match-style':'temple paper', miniature:'street noon',
  'new-angle':'car crimson', 'nine-angles':'car violet', older:'portrait mono', outfit:'portrait neon',
  packshots:'product golden', pose:'portrait violet', poster:'stage crimson', pour:'product dusk',
  'product-shot':'product teal', 'product-spin':'product rose', relight:'portrait dusk', repair:'forest golden',
  restyle:'street paper', 'retro-3d':'blocks violet', seamless:'ocean teal', season:'forest forest',
  sketch:'temple mono', skin:'portrait paper', soundscape:'planet rose', 'start-end':'street dusk',
  sticker:'blocks lime', 'storyboard-sheet':'signal dusk', talking:'portrait fog', together:'street rose',
  'trading-card':'temple teal', ugc:'product candy', unbox:'blocks teal', 'video-clean':'peaks golden',
  'video-face':'portrait lime', 'video-restyle':'car neon', 'video-scene':'room rose', voxel:'blocks noon',
};
const films = {
  'ember-tide':'ocean ember', 'violet-gate':'temple violet', 'night-crossing':'street neon',
  'after-hours':'car teal', 'amber-dunes':'dunes golden', 'studio-arc':'product crimson',
};
const examples = { 'signal-1':'signal dusk', 'signal-2':'portrait dusk', 'signal-3':'signal moon' };
const recipes = [];
for (const [name, palette] of Object.entries({...covers, ...films, ...examples})) {
  const [world, mood] = palette.split(' ');
  const film = name in films;
  const example = name in examples;
  const folder = example ? 'examples' : 'reel';
  const seed = Number.parseInt(digest(name).slice(0, 6), 16) / 0xffffff;
  const pose = { orbit: film ? -8 : seed * 28 - 14, forward: example && name.endsWith('3') ? .55 : seed * .11 };
  const [width, height] = film || example ? [1120,630] : [600,640];
  const scene = { world, mood, seed };
  recipes.push({ path: folder + '/' + name + '.jpg', scene, pose, width, height });
  if (film) recipes.push({ path: folder + '/' + name + '.mp4', scene, pose, width: 640, height: 360, seconds: 4, bitrate: 1_540_000 });
}

if (process.argv[2] === '--check') {
  const expected = JSON.parse(await readFile(manifest, 'utf8'));
  const actual = (await Promise.all(['reel', 'examples'].map(async dir => (await readdir(join(publicRoot, dir))).map(f => dir + '/' + f)))).flat();
  assert.deepEqual(actual.sort(), recipes.map(r => r.path).sort());
  assert.equal(expected.length, recipes.length);
  for (const [i, { bytes, sha256, ...recipe }] of expected.entries()) {
    assert.deepEqual(recipe, recipes[i]);
    const data = await readFile(join(publicRoot, recipe.path));
    assert.equal(data.byteLength, bytes);
    assert.equal(digest(data), sha256, recipe.path);
    if (recipe.seconds) assert.equal(data.toString('ascii', 4, 8), 'ftyp');
    else assert.equal(data.readUInt16BE(0), 0xffd8);
  }
  console.log('Verified ' + expected.length + ' original previews and all reel paths.');
} else {
  const folder = resolve(process.argv[2] || 'preview-build');
  await Promise.all(['reel','examples'].map(dir => mkdir(join(folder, dir), { recursive: true })));
  const server = await createServer({ root, configFile: false, appType: 'custom', logLevel: 'error',
    server: { host:'127.0.0.1', port:0, hmr:false }, optimizeDeps: { include: ['mp4-muxer'] } });
  server.middlewares.use('/stage', (_, response) => response.writeHead(200, { 'Content-Type':'text/html' }).end('<!doctype html><title>Scene render</title>'));
  await server.listen();
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  const browser = await chromium.launch({ channel: process.env.SCREEN_BROWSER || 'chrome', headless:true,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage();
    page.on('console', item => { if (item.type() === 'error') console.error(item.text()); });
    await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
    await page.goto(origin + '/stage');
    await page.evaluate(async () => {
      const { drawScene } = await import('/packages/scenes/src/index.ts');
      const { writeMovie } = await import('/packages/on-device/src/movie.ts');
      const { REST } = await import('/packages/catalog/src/types.ts');
      window.render = async ({ scene, pose, width, height, seconds, bitrate }) => {
        const canvas = Object.assign(document.createElement('canvas'), { width, height });
        async function draw(t) {
          const p = { ...REST, ...pose };
          const ease = (1 - Math.cos(t * 2 * Math.PI)) / 2;
          if (seconds) {
            p.orbit += ease * 23;
            p.forward += ease * .18;
            p.lift = 3.5 * Math.sin(t * 2 * Math.PI);
          }
          for (let i = 0; i < 600; i++) {
            const state = drawScene(canvas, scene, { pose: p, time: ease * 2 });
            if (state === 'drawn') return;
            if (state === 'never') throw Error('Cannot draw ' + scene.world);
            await new Promise(resolve => setTimeout(resolve, 20));
          }
          throw Error('Shader timeout');
        }
        await draw(0);
        const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data;
        const levels = new Set();
        for (let i = 0; i < pixels.length; i += 64) levels.add(pixels[i] + pixels[i+1] + pixels[i+2]);
        if (levels.size < 12) throw Error('Flat scene ' + scene.world);
        const blob = seconds ? await writeMovie({ canvas, seconds, fps:24, bitrate, draw }) :
          await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .87));
        if (seconds && blob.type !== 'video/mp4') throw Error('An MP4 encoder is needed for preview loops.');
        return new Promise(resolve => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.readAsDataURL(blob);
        });
      };
    });
    const rows = [];
    for (const recipe of recipes) {
      const path = join(folder, recipe.path);
      const data = process.argv.includes('--resume') && await readFile(path).catch(() => undefined) ||
        Buffer.from(await page.evaluate(recipe => window.render(recipe), recipe), 'base64');
      await writeFile(path, data);
      rows.push({ ...recipe, bytes: data.length, sha256: digest(data) });
      console.log(recipe.path, data.length);
    }
    await writeFile(join(folder, 'preview-media.json'), JSON.stringify(rows, null, 2) + '\n');
  } finally {
    await browser.close();
    await server.close();
  }
}
