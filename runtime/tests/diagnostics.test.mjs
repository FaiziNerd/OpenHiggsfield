import test from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { describeFailure, install, recommend } from '../models.mjs';
import { installPack } from '../pack-install.mjs';
import { createWan, inspectWan, wan } from '../workflows/wan.mjs';

test('recommend and inspectWan report detected vs required memory and missing ComfyUI nodes', async () => {
  const smallImage = recommend({ unified: false, memoryGB: 16, vramGB: 4, diskGB: 40 }, []);
  assert.equal(smallImage.recommendation, null);
  assert.match(smallImage.reason, /8 GB VRAM/);
  assert.match(smallImage.reason, /detected 16 GB RAM, 4 GB VRAM/);

  const missingNodeReport = await inspectWan(
    { comfy: true, unified: true, memoryGB: 24, diskGB: 45 },
    async (url) => {
      const name = url.split('/').at(-1);
      if (name === 'WanVaceToVideo') return {};
      return {
        [name]: {
          input: {
            required: {
              clip_name: [['a']],
              unet_name: [['b']],
              vae_name: [['c']],
              type: [['wan']],
            },
          },
        },
      };
    },
  );
  assert.deepEqual(missingNodeReport.missingNodes, ['WanVaceToVideo']);
  assert.match(missingNodeReport.reason, /WanVaceToVideo/);

  const lowMemVideo = await inspectWan(
    { comfy: true, unified: true, memoryGB: 16, diskGB: 45 },
    async (url) => {
      const name = url.split('/').at(-1);
      return {
        [name]: {
          input: {
            required: {
              clip_name: [['a']],
              unet_name: [['b']],
              vae_name: [['c']],
              type: [['wan']],
            },
          },
        },
      };
    },
  );
  assert.equal(lowMemVideo.variant, 'standard');
  assert.match(lowMemVideo.reason, /24 GB unified memory \(detected 16 GB\)/);
});

test('installPack and install tag structured step and filename without leaking directories', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'studio-diag-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const checkpoints = join(root, 'checkpoints');
  await mkdir(checkpoints);

  const payload = Buffer.from('good-weights');
  const fileSpec = {
    folder: 'diffusion_models',
    name: 'model.safetensors',
    size: payload.length,
    sha: createHash('sha256').update(payload).digest('hex'),
  };
  const pack = { id: 'test-pack', repo: 'example/repo', revision: 'abc', size: payload.length, files: [fileSpec] };

  // Corrupted download -> step: verify
  await assert.rejects(
    installPack(pack, checkpoints, () => {}, async () => new Blob([Buffer.from('bad!-weights')]).stream()),
    (err) => {
      assert.equal(err.step, 'verify');
      assert.equal(err.file, 'model.safetensors');
      return /verification/.test(err.message);
    },
  );

  // Existing mismatched file -> step: existing-file
  await mkdir(join(root, 'diffusion_models'), { recursive: true });
  await writeFile(join(root, 'diffusion_models', 'model.safetensors'), 'wrong-version');
  await assert.rejects(
    installPack(pack, checkpoints, () => {}, async () => new Blob([payload]).stream()),
    (err) => {
      assert.equal(err.step, 'existing-file');
      assert.equal(err.file, 'model.safetensors');
      return /different version/.test(err.message);
    },
  );

  // Single checkpoint already exists -> step: existing-file
  await writeFile(join(checkpoints, 'single.safetensors'), 'already');
  await assert.rejects(
    install({ id: 'sd15', name: 'single.safetensors', size: 7, sha: '0'.repeat(64) }, checkpoints, () => {}),
    (err) => {
      assert.equal(err.step, 'existing-file');
      assert.equal(err.file, 'single.safetensors');
      return /already exists/.test(err.message);
    },
  );
});

test('wan install preserves real step failure details instead of swallowing them', async () => {
  const state = { installing: false, progress: 0 };
  const err = new Error('A model file has a different version. Move it aside in ComfyUI before trying again.');
  err.step = 'existing-file';
  err.file = 'wan_2.1_vae.safetensors';

  const video = createWan({
    inspect: async () => ({
      model: wan.id,
      name: wan.name,
      variant: 'compact',
      canInstall: true,
      ready: false,
      installed: false,
      gb: 6.4,
    }),
  });
  const reply = await video(
    { model: wan.id, action: 'install' },
    {
      status: async () => ({ directory: '/tmp/checkpoints', result: { comfy: true, unified: true, memoryGB: 24, diskGB: 40 } }),
      install: async () => { throw err; },
      state,
      locked: () => false,
    },
  );
  assert.equal(reply.installing, true);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(state.installing, false);
  assert.match(state.error, /different version/);
  assert.deepEqual(state.failure, {
    step: 'existing-file',
    model: 'wan-t2v',
    variant: 'compact',
    file: 'wan_2.1_vae.safetensors',
    reason: 'A model file has a different version. Move it aside in ComfyUI before trying again.',
  });
});

test('describeFailure strips directory paths and classifies ENOSPC as disk-space', () => {
  const disk = describeFailure(Object.assign(new Error('ENOSPC: /Users/alice/ComfyUI/models'), { code: 'ENOSPC' }), {
    model: 'z-image',
    variant: 'automatic',
  });
  assert.equal(disk.failure.step, 'disk-space');
  assert.equal(disk.failure.reason.includes('/Users/alice'), false);

  const rawPath = describeFailure(new Error('EACCES: open /Users/alice/secret/model.bin'), {
    model: 'z-image',
    variant: 'automatic',
  });
  assert.equal(rawPath.error.includes('/Users/alice'), false);
  assert.equal(rawPath.failure.step, 'download');
});
