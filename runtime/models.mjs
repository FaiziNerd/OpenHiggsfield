import { zImage } from './workflows/z-image.mjs';
import { fetchVerified, installPack, locked, stepError } from './pack-install.mjs';
import { download } from './adapters/huggingface.mjs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stat } from 'node:fs/promises';
export { hardware } from './adapters/hardware.mjs';

export const catalog = [
  {
    id: 'sdxl', name: 'sd_xl_base_1.0.safetensors', repo: 'stabilityai/stable-diffusion-xl-base-1.0',
    revision: '462165984030d82259a11f4367a4eed129e94a7b',
    size: 6938078334, sha: '31e35c80fc4829d14f90153f4c74cd59c90b779f6afe05a74cd6120b893f7e5b',
    license: 'CreativeML Open RAIL++-M', minVRAM: 8, minUnified: 24, pixels: 1024
  },
  {
    id: 'sd15', name: 'v1-5-pruned-emaonly.safetensors', repo: 'stable-diffusion-v1-5/stable-diffusion-v1-5',
    revision: '451f4fe16113bff5a5d2269ed5ad43b0592e9a14',
    size: 4265146304, sha: '6ce0161689b3853acaa03779ec93eafe75a02f4ced659bee03f50797806fa2fa',
    license: 'CreativeML Open RAIL-M', minVRAM: 4, minUnified: 16, pixels: 512
  },
  zImage
];

export async function checkpointDir() {
  const homes = process.env.COMFYUI_DIR ? [process.env.COMFYUI_DIR] : [
    join(homedir(), 'ComfyUI'), join(homedir(), 'Documents', 'ComfyUI'), join(process.cwd(), 'ComfyUI'),
    fileURLToPath(new URL('./.local/ComfyUI', import.meta.url))
  ];
  for (const home of homes) {
    const path = join(home, 'models', 'checkpoints');
    if (await stat(path).then(s => s.isDirectory(), () => false)) return path;
  }
  return null;
}

// The old ranking is available only after a manual, restricted-model choice.
export function recommendManual(hw, models, choice) {
  const { unified, memoryGB, vramGB, diskGB } = hw;
  const fits = catalog.filter(m => !m.files && (!choice || m.id === choice)).filter(m => unified ? memoryGB >= m.minUnified : vramGB >= m.minVRAM && memoryGB >= 8);
  const ready = fits.find(m => models.includes(m.name));
  const candidate = ready || fits.find(m => diskGB === null || diskGB >= Math.ceil(m.size / 1e9) + 1);
  if (!candidate) return { recommendation: null, reason: fits.length
    ? 'Insufficient free space for a compatible download plus 1 GB of headroom.'
    : 'No automatic fit. Start GPU-enabled ComfyUI, choose your own checkpoint or use a provider.' };
  const { id, name, size, license, repo } = candidate;
  const device = unified ? memoryGB + ' GB unified memory' : vramGB + ' GB VRAM';
  return {
    recommendation: { id, name, gb: Math.ceil(size / 1e8) / 10, license, url: 'https://huggingface.co/' + repo, installed: !!ready },
    reason: (ready ? 'Already available. ' : '') + device + ' · try ' + candidate.pixels + 'px, batch 1.' +
      (diskGB === null && !ready ? ' Set COMFYUI_DIR to your ComfyUI folder and restart the runner to install.' : '')
  };
}

export function recommend(hw, models) {
  const installed=models.includes(zImage.name);
  const fits=hw.unified ? hw.memoryGB>=zImage.minUnified : hw.memoryGB>=zImage.minRAM && hw.vramGB>=zImage.minVRAM;
  const room=installed || hw.diskGB===null || hw.diskGB>=Math.ceil(zImage.size/1e9)+1;
  const manualOptions=catalog.filter(m=>!m.files).map(m=>recommendManual(hw,models,m.id).recommendation).filter(Boolean);
  const recommendation=fits && room ? {
    id:zImage.id, name:zImage.name, installed, license:zImage.license,
    url:'https://huggingface.co/'+zImage.repo, gb:Math.ceil(zImage.size/1e8)/10
  } : null;
  const memoryNeed = hw.unified
    ? `Needs at least ${zImage.minUnified} GB unified memory (detected ${hw.memoryGB} GB).`
    : `Needs at least ${zImage.minRAM} GB RAM and ${zImage.minVRAM} GB VRAM (detected ${hw.memoryGB} GB RAM, ${hw.vramGB} GB VRAM).`;
  const reason=!fits ? `This computer may need more memory. ${memoryNeed} Try a browser tool or choose a model.` :
    !room ? 'Free at least 14 GB, then check again.' :
    installed ? 'Ready on this computer.' :
    hw.diskGB===null ? 'Open ComfyUI Desktop and restart the app to find your models.' :
    'Fits this computer. You can download it once and use it across the studios.';
  return {recommendation,manualOptions,reason};
}

export function installationChoice(result, input) {
  if(input.id===zImage.id) {
    return result.comfy && result.recommendation?.id===zImage.id && !result.recommendation.installed ? zImage : null;
  }
  if(input.acceptLicense!==true) return null;
  const selected=input.manual===true ? result.manualOptions.find(m=>m.id===input.id) :
    recommendManual(result,result.models).recommendation;
  return selected?.id===input.id && !selected.installed ? catalog.find(m=>m.id===input.id) : null;
}

export function describeFailure(err, { model, variant, fallback = 'Connection interrupted. Select Download again to resume.' } = {}) {
  const isNoSpace = err?.code === 'ENOSPC' || err?.step === 'disk-space';
  const step = isNoSpace ? 'disk-space' : (typeof err?.step === 'string' ? err.step : 'download');
  const reason = isNoSpace
    ? 'Free disk space and try the download again.'
    : (typeof err?.step === 'string' && err?.message ? err.message : (err?.message && !/[/\\]/.test(err.message) ? err.message : fallback));
  const file = typeof err?.file === 'string' && err.file ? basename(err.file) : undefined;
  return {
    error: reason,
    failure: {
      step,
      ...(model && { model }),
      ...(variant && { variant }),
      ...(file && { file }),
      reason,
    },
  };
}

export { download };

// Publish only verified files. An interrupted checkpoint download continues where it stopped.
export async function install(model, directory, report, source = download) {
  if(model.files) return installPack(model,directory,report,source);
  await locked(join(directory, '.studio-' + (model.id ?? model.name) + '.lock'),
    'Another studio is installing this model. Check again after it finishes.', async () => {
      if (await stat(join(directory, model.name)).then(() => true, () => false)) throw stepError('existing-file', 'File already exists. Check your ComfyUI folder and refresh ComfyUI.', model.name);
      await fetchVerified(directory, model, source, bytes => report(Math.min(99, Math.floor(bytes * 100 / model.size))));
      report(100);
    });
}
