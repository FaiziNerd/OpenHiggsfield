import { CreationGuide } from './creation-guide.tsx';
import { Plus, SlidersHorizontal, X } from 'lucide-react';
import type { Draft } from './draft.ts';
import { AddReferences, GenerateButton, InputStatus, PromptBox, ReferenceStrip, SettingChips } from './composer.tsx';
import { ModelChip } from './model-pick.tsx';
import { MediaButton } from './media-pick.tsx';
import './launch.css';

export function Launch({ draft, video = false, expand }: { draft: Draft; video?: boolean; expand: () => void }) {
  const src = './reel/' + (video ? 'genjutsu-couple-1024' : 'reel-sand-storm-1024');
  const send = async () => { if ((await draft.send()).length) expand(); };
  return <><section className={video ? 'create-launch launch-video' : 'create-launch'}>
    <video key={src} src={src+'.mp4'} poster={src+'.jpg'} muted playsInline loop autoPlay={!matchMedia('(prefers-reduced-motion: reduce)').matches} aria-hidden="true" />
    <div className="create-copy">
      <h1>{video ? <>Free AI video generator.<br />Studio-grade results</> : <>Free AI image generator:<br />Text to image, photos &amp; art</>}</h1>
      <p>{video ? 'Set the scene and direct the camera. Start with a prompt or a reference frame, choose your video model and fine-tune the timing and composition. Open the editor for camera moves, frame controls and sound.' : 'Give your idea a subject, a setting, and a style. Create product photos, campaign visuals, and character concepts with Nano Banana, GPT Image, FLUX, and more. Choose your model, generate, and refine in a single workspace.'}</p>
      {video && <button type="button" className="btn btn-white phone-video" onClick={expand}>Create your video</button>}
      <div className="create-bar">
        <div className="create-fields">
          <ReferenceStrip draft={draft} /><InputStatus draft={draft} />
          <div className="row">
            {draft.slots.start || (draft.frames && !draft.references.length) ? draft.slots.start ? <button className="chip" onClick={() => draft.setSlot('start', undefined)}>Start frame <X size={14}/></button> : <MediaButton className="chip" label="Add start frame" accept="image" onPick={([m]) => draft.setSlot('start', m)}><Plus size={16}/></MediaButton> : <AddReferences draft={draft}/>}
            <PromptBox draft={draft} rows={1} improve={false} placeholder={'Describe any visual idea. We will generate ' + (video ? 'a video.' : 'an image.')} onSend={send} />
          </div>
          <div className="row wrap"><ModelChip draft={draft}/><SettingChips draft={draft} only={video ? ['duration','aspect'] : ['aspect']}/><button className="chip" title="Open full editor" aria-label="Open full editor" onClick={expand}><SlidersHorizontal size={14}/></button></div>
        </div>
        <GenerateButton draft={draft} onClick={send} blocked={draft.conflict}>{draft.settings.count > 1 ? `Generate ×${draft.settings.count}` : 'Generate'}</GenerateButton>
      </div>
    </div>
  </section><CreationGuide video={video} draft={draft} expand={expand}/></>;
}
