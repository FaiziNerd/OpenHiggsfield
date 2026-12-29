import type { ModelSpec } from '@openhiggsfield/contracts';
import { browserSpeech } from '@openhiggsfield/providers';
import { edits } from '@openhiggsfield/studio-core';
import { Pick, Segments } from '@openhiggsfield/ui';
import { AudioWaveform, Languages, Mic, Music, Sparkles } from 'lucide-react';
import type { PageProps } from '../../features.ts';
import { GenerateButton, PromptBox, SettingChips } from '../../kit/composer.tsx';
import { useDraft } from '../../kit/draft.ts';
import { useLive } from '../../kit/live.ts';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { ModelChip } from '../../kit/model-pick.tsx';
import { Results, useMade } from '../../kit/results.tsx';
import { go } from '../../kit/router.ts';
import { Translate } from './translate.tsx';
import { Dialogue } from './dialogue.tsx';
import './audio.css';

type Tab = 'speech' | 'change' | 'sound' | 'music' | 'translate';
const isChange = (m: ModelSpec) => Boolean(m.slots.audio); const isMusic = (m: ModelSpec) => /music|song/i.test(`${m.id} ${m.name}`); const isSound = (m: ModelSpec) => /sound|sfx|effect/i.test(`${m.id} ${m.name}`) && !isMusic(m); const isSpeech = (m: ModelSpec) => !isChange(m) && !isMusic(m) && !isSound(m);
const FILTERS: Record<Tab, (m: ModelSpec) => boolean> = { speech: isSpeech, change: isChange, sound: isSound, music: isMusic, translate: isSpeech };
const WORDS: Record<Tab, { title: string; hint: string; about: string }> = {
  speech: { title: 'Give it a voice', hint: 'Type what should be said', about: 'Choose a voice and type your script. The sound goes into your library.' }, change: { title: 'Same words, new voice', hint: '', about: 'Record yourself, keep the acting, change who is speaking. Use only voices you may use.' },
  sound: { title: 'Any sound you can name', hint: 'Heavy wooden door, slow creak, echo in a stone hall', about: 'Doors, rain, engines, footsteps.' }, music: { title: 'Music for the scene', hint: 'Slow piano, warm tape noise, a cello joins later', about: 'Describe the instruments, the pace and the feeling.' }, translate: { title: 'One voice, many languages', hint: '', about: '' },
};
export default function AudioPage({ path, query }: PageProps) {
  if(path[0]==='dialogue')return <Dialogue/>;
  return <SoundEditor key={path[0]??'speech'} path={path} query={query}/>;
}
function SoundEditor({path,query}:PageProps){
  const tab = (path[0] && path[0] in WORDS ? path[0] : 'speech') as Tab; const draft = useDraft({ kind: 'audio', from: `audio/${tab}`, filter: FILTERS[tab], model: query.get('model') === browserSpeech.id ? browserSpeech.id : undefined });
  const effects = tab === 'sound' && query.get('mode') !== 'generate';
  const made = useMade((c) => effects ? c.from === 'audio/sound' && c.kind === 'video' : tab === 'translate' ? c.from === 'audio/translate' : c.kind === 'audio'); const words = WORDS[tab]; const m = draft.model;
  const local = m?.provider === browserSpeech.provider; const speed = local && m.extras.find((e) => e.key === 'speed');
  const edit = useLive(edits.items).find((e) => e.id === query.get('edit') && tab === 'speech');
  const active = local && made.find((c) => c.provider === m.provider && (c.status === 'waiting' || c.status === 'running'));
  async function send() {
    const here = location.hash; const [sound] = await draft.send();
    if (edit && sound?.status === 'done' && location.hash === here) go(`editor/${edit.id}`, { add: sound.id });
  }
  return <div className="split"><aside className="side audio-panel"><div className="side-body">
    <Segments label="Kind of sound" look="tabs" value={tab} options={[['speech', 'Speech'], ['change', 'Voice change'], ['sound', 'Sounds'], ['music', 'Music'], ['translate', 'Translate']]} onChange={(t) => go(t === 'speech' ? 'audio' : `audio/${t}`)} />
    {tab === 'sound' && <Segments label="Sound tools" value={effects ? 'mix' : 'generate'}
      options={[['mix','Mix with video'], ['generate','Generate a sound']]}
      onChange={value => go('audio/sound', value === 'mix' ? {} : { mode: 'generate' })} />}
    {tab === 'translate' || effects ? <Translate effects={effects} /> : <>{m ? <ModelChip draft={draft} look="row" /> : <p className="note">Connect ElevenLabs under <a href="#/sources"><u>Sources</u></a> for this one.</p>}
      {local && <p className="note small">{m.about}</p>}
      {tab==='speech'&&<a className="btn btn-soft" href="#/audio/dialogue">Two speakers</a>}
      {tab === 'change' && <MediaSlot accept="audio" label="Your recording" value={draft.slots.audio} onChange={(x) => draft.setSlot('audio', x)} />}
      {m?.voice && <div className="row between"><span className="label">Voice</span><Pick label="Voice" value={draft.now.voice} values={m.voice.values} {...(m.voice.labels ? { names: m.voice.labels } : {})} onChange={(voice) => draft.set({ voice })} icon={<Mic size={14} />} /></div>}
      {speed && <div className="row between"><span className="label">Speed</span><Pick label="Speed" value={draft.now.extras.speed!} values={speed.values} names={speed.labels} onChange={(speed) => draft.set({ extras: { ...draft.settings.extras, speed } })} /></div>}
      {tab !== 'change' && <div className="prompt-box"><PromptBox draft={draft} rows={8} placeholder={words.hint} improve={tab !== 'speech'} /><span className="faint small">{draft.prompt.length}{m?.promptMax ? ` / ${m.promptMax}` : ''} characters</span></div>}{!local && <div className="row wrap"><SettingChips draft={draft} /></div>}</>}
  </div>{tab !== 'translate' && !effects && <div className="side-foot">{active && <span className="small dim" role="status">{active.note || 'Starting'}</span>}{edit && <span className="small cut">Editing room · {edit.name}</span>}<GenerateButton draft={{ sending: draft.sending || Boolean(active) }} onClick={() => void send()}>{edit ? 'Generate and add to edit' : 'Generate'}</GenerateButton></div>}</aside>
    <div className="main">{made.length ? <><h1 className="section-title">{effects ? 'Your video mixes' : tab === 'translate' ? 'Your dubbed videos' : 'Your sounds'}</h1><div style={{ height: 14 }} /><Results list={made} /></> : <div className="audio-hero"><div className="bars" aria-hidden>{Array.from({ length: 56 }, (_, i) => <i key={i} style={{ '--h': `${18 + Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.21)) * 82}%`, '--d': `${(i % 11) * -0.13}s` } as React.CSSProperties} />)}</div><h1 className="display page-title">{effects ? 'Sound in sync' : words.title}</h1><p className="dim">{effects ? 'Keep the original sound and make room for dialogue, ambience or effects. Everything stays on this device.' : words.about}</p><div className="audio-kinds">{[[Mic, 'Speech', 'audio'], [AudioWaveform, 'Voice change', 'audio/change'], [Sparkles, 'Sounds', 'audio/sound'], [Music, 'Music', 'audio/music'], [Languages, 'Translate', 'audio/translate']].map(([I, n, h]) => { const Icon = I as typeof Mic; return <a key={n as string} href={`#/${h as string}`} className="panel"><Icon size={20} />{n as string}</a>; })}</div></div>}</div></div>;
}
