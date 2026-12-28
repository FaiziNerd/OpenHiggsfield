import { APPS, APP_GROUPS, fillPrompt, type AppData } from '@openhiggsfield/catalog';
import type { GenerateRequest, ModelSpec } from '@openhiggsfield/contracts';
import { Empty, Field, LinkButton, SearchBox, toast } from '@openhiggsfield/ui';
import { ArrowLeft, LayoutGrid } from 'lucide-react';
import { useCallback, useState } from 'react';
import type { PageProps } from '../../features.ts';
import { CountStepper, GenerateButton, SettingChips } from '../../kit/composer.tsx';
import { useDraft } from '../../kit/draft.ts';
import { Card } from '../../kit/fan.tsx';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { input, type Media } from '../../kit/media.ts';
import { ModelChip } from '../../kit/model-pick.tsx';
import { Results, useMade } from '../../kit/results.tsx';
import { Art } from '../../kit/scene.tsx';
import './apps.css';

/** Which models can take what this app collects. */
export function fitsApp(app: AppData, m: ModelSpec): boolean {
  const need = (type: string) => app.inputs.filter((i) => i.type === type && !i.optional); const images = need('image').length; const s = m.slots; if (need('video').length ? !s.video : s.video?.required) return false; if (need('audio').length ? !s.audio : s.audio?.required) return false; if (!m.promptKey && !/\b(cutout|upscale)\b/.test(m.id)) return false;
  if (!images) return !s.start?.required && !s.references?.required; if (app.inputs.some((i) => i.id === 'end')) return Boolean(s.start && s.end); return images === 1 ? Boolean(s.references || s.start) : (s.references?.max ?? 0) >= images;
}
function AppPage({ app }: { app: AppData }) {
  const filter = useCallback((m: ModelSpec) => fitsApp(app, m), [app]); const draft = useDraft({ kind: app.output, from: `apps/${app.id}`, filter }); const [answers, setAnswers] = useState<Record<string, string>>(() => Object.fromEntries(app.inputs.map((i) => [i.id, i.initial ?? '']))); const [media, setMedia] = useState<Record<string, Media | undefined>>({}); const made = useMade((c) => c.from === `apps/${app.id}`);
  const send = () => {
    const lack = app.inputs.find((i) => !i.optional && (i.type === 'text' ? !answers[i.id]?.trim() : i.type !== 'choice' && !media[i.id])); if (lack) { toast(`Add this first: ${lack.label.toLowerCase()}.`, { bad: true }); return; }
    const pictures = app.inputs.filter((i) => i.type === 'image' && i.id !== 'end').flatMap((i) => (media[i.id] ? [input(media[i.id])!] : [])); const more: Partial<GenerateRequest> = { ...(media.video ? { video: input(media.video)! } : {}), ...(media.audio ? { audio: input(media.audio)! } : {}), ...(media.end ? { end: input(media.end)! } : {}) };
    if (pictures.length) { if (media.end || (app.output === 'video' && draft.model?.slots.start && pictures.length === 1)) more.start = pictures[0]!; else more.references = pictures; }
    void draft.send(fillPrompt(app.prompt, answers), more);
  };
  return <div className="page app-page"><a className="btn btn-plain" href="#/apps"><ArrowLeft size={15} />All apps</a><div className="app-split"><section className="panel stack"><div><h1 className="display">{app.name}</h1><p className="dim">{app.about}</p></div>
    <div className="app-media">{app.inputs.filter((i) => i.type === 'image' || i.type === 'video' || i.type === 'audio').map((i) => <MediaSlot key={i.id} accept={i.type as 'image'} label={i.label} hint={i.hint || (i.optional ? 'Optional' : '')} value={media[i.id]} onChange={(m) => setMedia({ ...media, [i.id]: m })} />)}</div>
    {app.inputs.map((i) => i.type === 'choice' ? <fieldset key={i.id} className="choices"><legend className="label">{i.label}</legend>{i.options!.map((o) => <button key={o} type="button" className="chip" aria-pressed={answers[i.id] === o} onClick={() => setAnswers({ ...answers, [i.id]: o })}>{o}</button>)}</fieldset> : i.type === 'text' ? <Field key={i.id} label={i.label}><input className="input" value={answers[i.id]} onChange={(e) => setAnswers({ ...answers, [i.id]: e.target.value })} /></Field> : null)}
    {draft.model ? <><ModelChip draft={draft} look="row" /><div className="row wrap"><SettingChips draft={draft} /><CountStepper draft={draft} /></div></> : <p className="note">No connected or listed model takes these inputs yet. <a href="#/sources"><u>Open sources</u></a></p>}<GenerateButton draft={draft} onClick={send} /></section>
    <section className="app-out">{made.length ? <Results list={made} /> : <div className="app-art hover-play"><Art name={app.name} about={app.about} live /><p>Your result shows up here.</p></div>}</section></div>
    <section className="section"><div className="section-head"><h2>More like this</h2></div><div className="grid grid-5">{APPS.filter((a) => a.group === app.group && a.id !== app.id).slice(0, 5).map((a) => <Card key={a.id} href={`#/apps/${a.id}`} name={a.name} about={a.about} action="Open" />)}</div></section></div>;
}
export default function Apps({ path }: PageProps) {
  const params = new URLSearchParams(location.hash.split('?')[1]);
  const [find, setFind] = useState(params.get('q') ?? '');
  const [group, setGroup] = useState(APP_GROUPS.find(g => g === params.get('group')) ?? 'All');
  function filter(q:string, category:string) {
    setFind(q); setGroup(category);
    const next = new URLSearchParams();
    if(q) next.set('q',q);
    if(category !== 'All') next.set('group',category);
    history.replaceState(history.state,'','#/apps'+(next.size ? '?'+next.toString() : ''));
  }
  const app = APPS.find((a) => a.id === path[0]); if (path[0]) return app ? <AppPage key={app.id} app={app} /> : <Empty title="No app with that name" action={<LinkButton href="#/apps">All apps</LinkButton>} />;
  const list = APPS.filter((a) => (group === 'All' || group === a.group) && `${a.name} ${a.about}`.toLowerCase().includes(find.toLowerCase()));
  return <div className="page app-directory">
    <LayoutGrid size={26} />
    <h1 className="display page-title">Welcome to <span className="title-lime">OpenHiggsfield Apps</span></h1>
    <p className="dim">One-click AI effects for portraits, video, product shots and more.</p>
    <div className="app-filters"><div><SearchBox value={find} onChange={q=>filter(q,group)} label="Search" /></div><div className="pills">{['All', ...APP_GROUPS].map((g) => <button key={g} type="button" className="pill" aria-pressed={g === group} onClick={() => filter(find,g)}>{g}</button>)}</div></div>
    {APP_GROUPS.filter((g) => group === 'All' || g === group).map((g) => { const here = list.filter((a) => a.group === g); return here.length > 0 && <section key={g} className="section" style={{ marginTop: 36 }}><div className="section-head"><h2>{g}</h2></div><div className="grid grid-5">{here.map((a) => <Card key={a.id} href={`#/apps/${a.id}`} name={a.name} about={a.about} action="Try now" />)}</div></section>; })}{!list.length && <Empty title="Nothing found" />}</div>;
}
