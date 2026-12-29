import type { ModelSpec } from '@openhiggsfield/contracts';
import { deviceModels, inspectComputer, inspectDevice, inspectWorkflow, LOCAL_MODELS, type Device } from '@openhiggsfield/providers';
import { sources } from '@openhiggsfield/studio-core';
import { launcher, localContext } from './launcher.ts';

export const goals = [
  { id: 'z-image', title: 'Make an image', tool: 'Image' },
  { id: 'video', title: 'Make a video', tool: 'Video' },
  { id: 'edit', title: 'Edit a picture', tool: 'Image' },
  { id: 'upscale', title: 'Enlarge a picture', tool: 'Image' },
  { id: 'cutout', title: 'Remove a background', tool: 'Image' },
  { id: 'lip-sync', title: 'Animate a portrait', tool: 'Lip sync' },
  { id: 'upscale-video', title: 'Enlarge a video', tool: 'Video' },
  { id: 'swap', title: 'Swap a character', tool: 'Recreate' },
  { id: 'effects', title: 'Animate a photo', tool: 'Video' }
] as const;
export type Goal = typeof goals[number];
export const runner = () => {
  const paired = sources.get().device;
  return paired?.key ? { token: paired.key, origin: paired.url } : launcher;
};
export interface Match { model: ModelSpec; url?: string; device?: Device; available: boolean; memoryWarning?: boolean }
export interface Inventory { options: Match[]; status?: Device; engine: boolean }
export function workflowReady(report: Awaited<ReturnType<typeof inspectWorkflow>>) {
  return !report.unknown.length && report.files.length > 0 && report.files.every(file => file.status === 'installed');
}
export function checkpointLabel(name: string) {
  if (name === 'sd_xl_base_1.0.safetensors') return 'SDXL Base';
  if (name === 'v1-5-pruned-emaonly.safetensors') return 'Stable Diffusion 1.5';
  return name.replace(/\.(?:safetensors|ckpt)$/i, '');
}
export function runnerOptions(status: Device): Match[] {
  if (!status.comfy || status.installing) return [];
  return deviceModels(status).map(model => ({ model, device: status,
    available: !!status.recommendation?.installed && status.recommendation.name === model.id }));
}
export const names = (option: Match) => option.device ? checkpointLabel(option.model.id) : option.model.name;

/** Only inspect metadata. A returned server or a catalog entry alone does not establish that a graph can run. */
export async function discover(goal: Goal | undefined, signal: AbortSignal): Promise<Inventory> {
  const saved = sources.get().comfyui;
  const paired = runner();
  // Automatic checks stay on this computer. Remote connections remain available in Advanced.
  const localAddress = saved?.on && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(saved.url) && saved.url;
  const url = launcher?.comfy || localAddress ||
    (location.origin === 'http://127.0.0.1:4747' ? location.origin + '/api/comfyui' : 'http://127.0.0.1:8188');
  const context = { ...localContext(url), signal };
  const [devices, status] = await Promise.all([
    inspectComputer(context).catch(() => undefined),
    paired ? inspectDevice(paired.token, paired.origin, signal).catch(() => undefined) : undefined
  ]);
  signal.throwIfAborted();
  const models = LOCAL_MODELS.filter(m => !goal || m.id === goal.id);
  const files = new Map<string, Promise<Response>>();
  const request = context.fetch ?? fetch;
  context.fetch = (input, init) => {
    const key = String(input);
    if (!files.has(key)) files.set(key, request(input, init));
    return files.get(key)!.then(result => result.clone());
  };
  const local = await Promise.all(models.map(async (model): Promise<Match> => {
    const report = devices && await inspectWorkflow(model, context).catch(() => undefined);
    const memoryWarning = ['video', 'lip-sync'].includes(model.id) && !!devices?.length &&
      devices.every(d => d.total !== undefined && d.total < 16 * 2 ** 30);
    return { model, url, available: !!report && workflowReady(report), memoryWarning };
  }));
  signal.throwIfAborted();
  const checkpoints = status && (!goal || goal.id === 'z-image') ? runnerOptions(status) : [];
  return { status, engine: !!devices || !!status?.comfy, options: [...checkpoints, ...local] };
}
