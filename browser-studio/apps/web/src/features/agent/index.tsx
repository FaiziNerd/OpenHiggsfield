import { creations, newId, type AgentItem } from '@openhiggsfield/studio-core';
import { Button, IconButton, Spinner, toast } from '@openhiggsfield/ui';
import { ArrowUp, Clapperboard, Image as ImageIcon, MessageSquarePlus, Users, Video, Wrench } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PageProps } from '../../features.ts';
import { jobs, oldChat, queueError, queueRequest, stopRequest } from '../../kit/agent.ts';
import { AskFirst } from '../../kit/approval.tsx';
import { PromptBox } from '../../kit/composer.tsx';
import { useKept, useLive } from '../../kit/live.ts';
import { Media, Viewer } from '../../kit/results.tsx';
import { askForSource, canChat } from '../../kit/studio.ts';
import './agent.css';

const STARTS = [[Clapperboard, 'Plan a one-minute film about a lost letter that arrives forty years late'], [ImageIcon, 'Make three pictures of a tiny island with one tree, in different light'], [Video, 'Turn my last picture into a slow clip'], [Users, 'Invent a detective and save her so I can use her later']] as const;
function Made({ id, onOpen }: { id: string; onOpen: () => void }) { const c = useLive(creations.items).find((x) => x.id === id); return c ? <button type="button" className="agent-made" onClick={onOpen} aria-label="Open result"><Media creation={c} /></button> : null; }
function Line({ item, show }: { item: AgentItem; show: (id: string) => void }) {
  if (item.kind !== 'tool') return <p className={`say say-${item.kind}`}>{item.text}</p>;
  const result = item.done;
  return <div className="agent-tool"><Wrench size={14} /><span>{item.words}</span>
    {result?.link && <a className="btn btn-small btn-soft" href={result.link.href}>Open {result.link.name}</a>}
    {result?.creation && <Made id={result.creation} onOpen={() => show(result.creation!)} />}
    {result && !result.creation && !result.link && <p className="say small">{result.text}</p>}</div>;
}
export default function Agent(_: PageProps) {
  const all = useLive(jobs); const error = useLive(queueError); const [thread, setThread] = useKept('agent.thread', 'first');
  const [old] = useState(oldChat); const [prompt, setPrompt] = useState(''); const [start, setStart] = useState(''); const [open, setOpen] = useState<string>();
  const [saving, setSaving] = useState(false); const end = useRef<HTMLDivElement>(null); const time = useRef<HTMLInputElement>(null);
  const earlier = thread === 'first' ? old.items : []; const here = all.filter((j) => j.thread === thread); const empty = !earlier.length && !here.length;
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [thread, here.length, here.at(-1)?.items.length]);
  const send = async () => {
    if (!prompt.trim() || saving || error) return;
    if (!canChat()) { askForSource('Connect OpenRouter or a local chat model for the agent.'); return; }
    const at = start ? new Date(start).getTime() : undefined;
    if (!time.current?.reportValidity() || (at !== undefined && !(at > Date.now()))) { toast('Choose a future time or clear the time.', { bad: true }); return; }
    setSaving(true);
    if (await queueRequest(prompt, thread, at)) { setPrompt(''); setStart(''); }
    setSaving(false);
  };
  return <div className={`agent ${empty ? '' : 'agent-on'}`}>
    <aside className="agent-side">
      <div className="row between"><h2>Jobs</h2><Button size="small" onClick={() => { setThread(newId('chat')); setPrompt(''); setStart(''); }}><MessageSquarePlus size={15} />New chat</Button></div>
      <p className="dim small">Keep this tab open, even on other pages. A sleeping tab may start late. Reloading stops the running job.</p>
      <AskFirst caller="Agent" />
      {error && <p role="alert" className="say-bad">{error}</p>}
      {!all.length ? <p className="faint small">No jobs yet.</p> : <ul aria-label="Agent jobs">{all.toReversed().map((j) =>
        <li key={j.id}><button type="button" className="agent-job" aria-current={thread === j.thread} onClick={() => {
          setThread(j.thread); requestAnimationFrame(() => document.getElementById(j.id)?.focus());
        }}><strong>{j.status}</strong><span>{j.text}</span><small>{new Date(j.startAt).toLocaleString()}</small></button>
          {(j.status === 'waiting' || j.status === 'running') && <Button size="small" onClick={() => void stopRequest(j.id)}>Stop</Button>}</li>)}</ul>}
    </aside>
    <section className="agent-main">{empty ? <div className="agent-hero"><h1 className="display">Agent</h1><p className="dim">Plan films, make pictures and clips, or save a character.</p></div> :
      <div className="agent-log" aria-live="polite">{earlier.map((item, i) => <Line key={i} item={item} show={setOpen} />)}
        {here.map((job) => <article id={job.id} key={job.id} tabIndex={-1} className="stack">
          <p className="say say-user">{job.text}</p>
          {job.items.map((item, i) => <Line key={i} item={item} show={setOpen} />)}
          {job.status === 'waiting' && <p className="dim small">Waiting · {new Date(job.startAt).toLocaleString()}</p>}
          {job.status === 'running' && <p className="dim small row"><Spinner />Running</p>}
          {job.error && <p className="say say-bad">{job.error}</p>}
        </article>)}<div ref={end} /></div>}
      <div className="agent-compose stack">
        <div className="agent-box"><PromptBox draft={{ prompt, setPrompt }} placeholder="What should we make?" rows={2} onSend={() => void send()} improve={false} />
          <IconButton label="Add to queue" className="agent-send" disabled={saving || !!error || !prompt.trim()} onClick={() => void send()}><ArrowUp size={18} /></IconButton></div>
        <div className="row wrap"><label className="row wrap small dim">Start time (optional)<input className="input" ref={time} type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></label>
          {start && <Button size="small" onClick={() => setStart('')}>Clear</Button>}</div>
      </div>
      {empty && <div className="agent-starts">{STARTS.map(([Icon, words]) => <button key={words} type="button" onClick={() => setPrompt(words)}><Icon size={17} />{words}</button>)}</div>}
    </section><Viewer id={open} onClose={() => setOpen(undefined)} /></div>;
}
