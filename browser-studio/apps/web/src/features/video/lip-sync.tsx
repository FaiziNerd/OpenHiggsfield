import { LinkButton, toast } from '@openhiggsfield/ui';
import { useEffect, useState } from 'react';
import { fromCreation, type Media } from '../../kit/media.ts';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { Results, useMade } from '../../kit/results.tsx';
import { LipSync } from './tools.tsx';

export function PortraitStudio({ id }: { id: string | null }) {
  const [portrait, choose] = useState<Media>();
  const [pending, wait] = useState(Boolean(id));
  const made = useMade(c => c.kind === 'video' && c.provider === 'comfyui' && c.model === 'lip-sync');
  useEffect(() => {
    if (!id) return;
    let active = true;
    void fromCreation(id).then(media => {
      if (active && media?.kind === 'image') choose(media);
      else {
        if (media) URL.revokeObjectURL(media.url);
        if (active) toast('Choose a portrait from your library.', { bad: true });
      }
    }).catch(e => { if (active) toast(e.message, { bad: true }); }).finally(() => { if (active) wait(false); });
    return () => { active = false; };
  }, [id]);
  useEffect(() => () => { if (portrait) URL.revokeObjectURL(portrait.url); }, [portrait]);
  return <div className="page page-narrow">
    <div className="row between wrap">
      <h1 className="display page-title">Lip sync</h1>
      <LinkButton href="#/gpu">Check GPU setup</LinkButton>
    </div>
    <p className="dim">Pair a portrait with a recording. ComfyUI renders the clip on your computer.</p>
    <div className="portrait-grid">
      <div className="stack panel">
        <h3>Your character</h3>
        {pending ? <p>Opening portrait…</p> : <MediaSlot accept="image" label="Add portrait" hint="Upload or choose from Library" value={portrait} onChange={choose}/>}
        <p className="dim small">Use a clear, front-facing portrait and a recording you have permission to use.</p>
      </div>
      <LipSync portrait={portrait}/>
    </div>
    {made.length > 0 && <section className="section"><div className="section-head"><h2>Your clips</h2></div><Results list={made}/></section>}
  </div>;
}
