import type { ModelSpec } from '@openhiggsfield/contracts';
import { to } from './router.ts';

/** Select the workspace that exposes the model's required input slots. */
export function modelRoute(model: ModelSpec) {
  if (model.provider === 'browser-voice') return to('audio', { model: model.id });
  if (model.provider === 'comfyui' && model.id === 'lip-sync') return '#/video/lip-sync';
  const page = model.output === 'video' && model.slots.video?.required ?
    (model.slots.references || model.slots.start ? 'video/recreate' : 'video/edit') :
    model.output === 'audio' ? 'audio' : 'ai/' + model.output;
  return to(page, { model: model.provider + '/' + model.id,
    ...(model.provider === 'device' && { aspect: model.aspect?.initial, duration: model.duration?.initial }) });
}
