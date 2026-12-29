import { PlainError, type ModelSpec, type Provider } from '@openhiggsfield/contracts';
import { fromBase64 } from '../http.ts';
import { deviceRequest, type Device } from './device.ts';

const choices = {
  fal: ['fal','FLUX.1 Schnell'],
  replicate: ['Replicate','FLUX.1 Schnell'],
  imagineart: ['ImagineArt','ImagineArt 1.5'],
} as const;

/** The launcher keeps credentials. Only the service chosen in its private
 * prompt is offered here, even if the computer has other configured keys. */
export function preferredImage(status?: Pick<Device,'preferredProvider'|'providers'>):ModelSpec | undefined {
  const id = status?.preferredProvider;
  if (!id || !Object.hasOwn(choices,id) || !Array.isArray(status.providers) || !status.providers.includes(id)) return;
  const [service,model] = choices[id];
  return { id,provider:'launcher-image',maker:service,name:model+' · '+service,output:'image',
    about:'One image from text. Your prompt goes to '+service+'. Charges may apply.',
    promptKey:'prompt',promptRequired:true,promptMax:2000,slots:{},extras:[] };
}
export const launcherImage:Provider = {
  id:'launcher-image',name:'Start with provider',needs:'runner',local:false,inBrowser:false,
  about:'Choose fal, Replicate or ImagineArt in the private desktop launcher.',makes:['image'],
  async models(c) {
    const model = preferredImage(await deviceRequest(c,'/status'));
    return model ? [model] : [];
  },
  async generate(input,c) {
    const { model,prompt } = input;
    if (!c.key || !c.url || model.provider!==launcherImage.id || !Object.hasOwn(choices,model.id))
      throw new PlainError('Open Start with provider and choose a service first.');
    if (!prompt.trim() || prompt.length>2000) throw new PlainError('Enter a prompt of up to 2,000 characters.');
    if (input.references?.length || input.start || input.end || input.video || input.audio)
      throw new PlainError('Remove the attached media. This service accepts a text prompt only.');
    const current = preferredImage(await deviceRequest(c,'/status'));
    if (!current || current.id!==model.id) throw new PlainError('The provider changed. Reopen Choose a model.');
    const [service,name] = choices[current.id as keyof typeof choices];
    if (!c.approveImage?.(service,name,prompt)) throw new PlainError('Cancelled. No prompt sent.');
    c.signal?.throwIfAborted();
    c.onStatus?.('Making one image with '+service);
    try {
      const result = await deviceRequest(c,'/generate',{ provider:current.id,prompt },true);
      const image = typeof result?.image==='string' && result.image.match(/^data:(image\/(?:png|jpeg|webp));base64,([a-zA-Z0-9+/]+=*)$/);
      if (!image) throw Error();
      return [{kind:'image',blob:fromBase64(image[2],image[1])}];
    } catch {
      throw new PlainError('No image received. Check your '+service+' account for a job or charge before retrying.',true);
    }
  },
};
