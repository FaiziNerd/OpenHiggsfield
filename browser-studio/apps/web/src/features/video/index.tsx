import { Launch } from '../../kit/launch.tsx';
import type { ModelSpec } from '@openhiggsfield/contracts';
import { CameraControls, cameraFrom, cameraPrompt } from './camera.tsx';
import { Frames } from './frames.tsx';
import { Segments } from '@openhiggsfield/ui';
import { Film } from 'lucide-react';
import { useState } from 'react';
import type { PageProps } from '../../features.ts';
import { ElementButton, GenerateButton, PromptBox, SettingChips, InputStatus, CountStepper } from '../../kit/composer.tsx';
import { useDraft } from '../../kit/draft.ts';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { linkedSettings, useLinkedInput } from '../../kit/linked-input.ts';
import { ModelChip } from '../../kit/model-pick.tsx';
import { Results, useMade } from '../../kit/results.tsx';
import { go } from '../../kit/router.ts';
import { Art } from '../../kit/scene.tsx';
import { PortraitStudio } from './lip-sync.tsx';
import { LipSync, VideoTools } from './tools.tsx';
import './video.css';

const EDITS: { id: string; name: string; about: string; prompt: string; asks?: string }[] = [
  { id: 'change', name: 'Edit video', about: 'Change anything with words', prompt: '{text}', asks: 'Make it snow, and give her a yellow coat' }, { id: 'extend', name: 'Extend', about: 'Keep the shot going', prompt: 'Continue this shot seamlessly from its last frame. {text}', asks: 'She opens the door and walks in' },
  { id: 'reframe', name: 'Reframe', about: 'A new shape for another screen', prompt: 'Reframe this clip to the chosen shape. Fill new areas naturally. Keep the subject in frame and unchanged. {text}' }, { id: 'background', name: 'Remove background', about: 'Plain green behind the subject', prompt: 'Replace the background of this clip with a flat pure green. Keep clean edges around the subject and all of its motion. {text}' },
  { id: 'depth', name: 'Depth map', about: 'Near is white, far is black', prompt: 'Turn this clip into its depth map: near things white, far things black, smooth greys between. Same motion and framing. {text}' },
];
const takesVideo = (m: ModelSpec) => Boolean(m.slots.video); const makesVideo = (m: ModelSpec) => !m.slots.video?.required && m.id !== 'upscale-video' && !(m.slots.audio?.required);
const recreates = (m: ModelSpec) => Boolean(m.slots.video && (m.slots.references || m.slots.start));

export default function VideoPage({ path, query }: PageProps) {
  return path[0] === 'lip-sync' ? <PortraitStudio id={query.get('ref')}/> : <Composer path={path} query={query}/>;
}
function Composer({ path, query }: PageProps) {
  const tab = path[0] === 'edit' || path[0] === 'recreate' ? path[0] : 'create'; const [job, setJob] = useState('change'); const [camera, setCamera] = useState(() => cameraFrom(query)); const [mode, setMode] = useState<'frames' | 'references'>('frames');
  const draft = useDraft({ kind: 'video', from: 'video', initial: linkedSettings(query), mode: tab === 'create' ? mode : undefined, prompt: query.get('prompt') ?? '', ...(query.get('model') ? { model: query.get('model')! } : {}), filter: tab === 'create' ? makesVideo : tab === 'edit' ? takesVideo : recreates });
  useLinkedInput(query, draft, tab === 'create' ? ['start', 'end'] : tab === 'recreate' ? ['ref', 'video'] : ['video']);
  const made = useMade((c) => c.kind === 'video'); const m = draft.model; const edit = EDITS.find((e) => e.id === job)!;
  const send = () => { const p = draft.prompt.trim(); if (tab === 'edit') return void draft.send(edit.prompt.replace('{text}', p).trim()); if (tab === 'recreate') return void draft.send(`Replace the person in the video with the character in the reference picture. Keep the motion, timing, camera and place. ${p}`.trim()); return void draft.send(cameraPrompt(p, camera)); };
  const [advanced, setAdvanced] = useState(false);
  if (!advanced && !path.length && !query.size && !made.length && tab === 'create') return <Launch video draft={draft} expand={() => setAdvanced(true)} />;
  return <div className="split video-studio">
    <aside className="side"><div className="side-body">
      <Segments label="What to do" look="tabs" value={tab} options={[['create', 'Create video'], ['edit', 'Edit video'], ['recreate', 'Recreate']]} onChange={(t) => go(t === 'create' ? 'ai/video' : `video/${t}`)} />
      <div className="side-preview hover-play"><Art name={m?.name ?? 'video'} about={m?.maker ?? ''} move={camera.moves[0] || 'dolly-in'} /><span><small>{m?.maker}</small><strong>{m?.name ?? 'No model fits yet'}</strong></span></div>
      <ModelChip draft={draft} look="row" />
      {m?.provider === 'device' && <p className="note small">{m.about}</p>}
      <InputStatus draft={draft} />
      {tab === 'create' && <Frames draft={draft} changeMode={setMode} />}
      {tab === 'edit' && <><div className="edit-list">{EDITS.map((e) => <button key={e.id} type="button" aria-pressed={e.id === job} onClick={() => setJob(e.id)}><Film size={15} /><span><strong>{e.name}</strong><small>{e.about}</small></span></button>)}<a href="#/ai/video/reframe"><Film size={15} /><span><strong>Reframe in browser</strong><small>Crop and position without a model</small></span></a><a href="#/upscale"><Film size={15} /><span><strong>Upscale</strong><small>Opens the upscale page</small></span></a></div><MediaSlot accept="video" label="Your clip" value={draft.slots.video} onChange={(x) => draft.setSlot('video', x)} /></>}
      {tab === 'recreate' && <div className="slots-2"><MediaSlot accept="video" label="Clip to copy" hint="The motion" value={draft.slots.video} onChange={(x) => draft.setSlot('video', x)} /><MediaSlot accept="image" label="Your character" hint="With permission" value={draft.references[0]} onChange={(x) => draft.setReferences(x ? [x] : [])} /></div>}
      <div className="prompt-box"><PromptBox draft={draft} rows={4} onSend={send} placeholder={tab === 'edit' ? (edit.asks ?? 'Anything else? (optional)') : tab === 'recreate' ? 'Anything else? (optional)' : 'What happens in the shot?'} /><div className="row wrap"><ElementButton draft={draft} />{tab === 'create' && <CameraControls plan={camera} change={setCamera} />}</div>
        {tab === 'create' && camera.moves.length > 0 && <details className="camera-directions small"><summary>Camera instructions</summary><p>{cameraPrompt('', camera)}</p></details>}
      </div>
      <div className="row wrap"><SettingChips draft={draft} /><CountStepper draft={draft} /></div>
      {tab === 'edit' && <VideoTools clip={draft.slots.video} />}{tab === 'recreate' && <LipSync portrait={draft.references[0]} />}
    </div><div className="side-foot"><GenerateButton draft={draft} onClick={send} blocked={draft.conflict} /></div></aside>
    <div className="main"><a className="btn btn-soft video-assets" href="#/assets">View Library</a>{made.length ? <><h1 className="section-title">Your videos</h1><div style={{ height: 14 }} /><Results list={made} /></> : <div className="how">
      <span className="small dim">How it works</span>
      <h1 className="display page-title">Make your AI video in three steps</h1>
      <p className="dim">From references to a finished video</p>
      <div className="grid grid-3 keep-1">{[
        ['Choose a reference', 'Pick a photo from your library or bring a clip to edit.', 'start-end', '#/assets', 'Open library'],
        ['Direct the shot', 'Pair camera moves and choose how the scene unfolds.', 'after-hours', '#/motion', 'Try camera moves'],
        ['Review and export', 'Trim the best take, add a soundtrack and export the cut.', 'amber-dunes', '#/editing-room', 'Open Editing Room']
      ].map(([title, about, cover, href, action], i) =>
        <a key={cover} href={href} className="how-card"><img alt="" src={`./reel/${cover}.jpg`} /><b>{i + 1}</b>
          <h3>{title}</h3><p>{about}</p><span>{action} ↗</span></a>)}
      </div>
    </div>}</div>
  </div>;
}
