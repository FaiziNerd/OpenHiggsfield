import { keep, newId } from '@openhiggsfield/studio-core';
import { Button, Field, toast } from '@openhiggsfield/ui';
import { useEffect, useState } from 'react';
import type { PageProps } from '../../features.ts';
import { useAsset, useKept } from '../../kit/live.ts';
import { save, toMedia } from '../../kit/media.ts';
import './contests.css';

interface Entry { id: string; name: string; asset: string; kind: 'image' | 'video' }
export interface Contest {
  id: string; brief: string; closes: number; ends: number; entries: Entry[];
  ballots: { code: string; vote?: string }[];
}
export const phase = (c: Contest, now = Date.now()) => now < c.closes ? 'Entries open' : now < c.ends ? 'Voting' : 'Results';
export function vote(c: Contest, code: string, entry: string, now = Date.now()) {
  if (phase(c, now) !== 'Voting') throw Error('Voting is closed.');
  if (!c.entries.some(e => e.id === entry)) throw Error('Choose an entry.');
  if (!c.ballots.some(b => b.code === code && !b.vote)) throw Error('That code is invalid or already used.');
  return { ...c, ballots: c.ballots.map(b => b.code === code ? { ...b, vote: entry } : b) };
}
function Submission({ entry }: { entry: Entry }) {
  const url = useAsset(entry.asset);
  if (!url) return <p className="dim">Loading entry…</p>;
  return entry.kind === 'video' ? <video src={url} controls playsInline /> : <img src={url} alt="Contest entry" />;
}
export default function Contests(_: PageProps) {
  const [all, store] = useKept<Contest[]>('local.contests', []);
  const [selected, select] = useState('');
  const [brief, describe] = useState('');
  const [closes, deadline] = useState('');
  const [ends, finish] = useState('');
  const [judges, seats] = useState(3);
  const [now, tick] = useState(Date.now);
  const [name, identify] = useState('');
  const [code, type] = useState('');
  const [busy, wait] = useState(false);
  useEffect(() => { const timer = setInterval(() => tick(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const current = all.find(c => c.id === selected) ?? all[0];
  const update = (next: Contest) => store(list => list.map(c => c.id === next.id ? next : c));
  function create() {
    const closesAt = Date.parse(closes), endsAt = Date.parse(ends);
    if (!brief.trim() || !(closesAt > Date.now() && endsAt > closesAt) || !Number.isInteger(judges) || judges < 1 || judges > 100) {
      toast('Enter a brief, two future deadlines in order and 1–100 judges.', { bad: true }); return;
    }
    const c: Contest = { id: newId('contest'), brief: brief.trim(), closes: closesAt, ends: endsAt, entries: [],
      ballots: Array.from({ length: judges }, () => ({ code: crypto.randomUUID().slice(0, 8) })) };
    store([c, ...all]); select(c.id); describe(''); type('');
  }
  async function enter(file: File) {
    if (!current || phase(current) !== 'Entries open') return;
    wait(true);
    try {
      const media = toMedia(file);
      URL.revokeObjectURL(media.url);
      if (media.kind === 'audio') throw Error('Choose an image or video.');
      const entry: Entry = { name: name.trim(), id: newId('entry'), kind: media.kind, asset: await keep(file) };
      if (phase(current) !== 'Entries open') throw Error('Submissions have closed.');
      update({ ...current, entries: [...current.entries, entry].sort((a, b) => a.id.localeCompare(b.id)) });
      identify(''); toast('Entry saved.');
    } catch (e) { toast((e as Error).message, { bad: true }); }
    finally { wait(false); }
  }
  const state = current && phase(current, now);
  const result = state === 'Results';
  const count = (id: string) => current!.ballots.filter(b => b.vote === id).length;
  return <div className="page stack"><h1 className="display page-title">Contests</h1>
    <p className="dim">Host a private contest on one browser. Collect entries here and hand each judge one ballot code before the deadline. Judges take turns on this device. Names and totals appear after voting.</p>
    <details className="panel" open={!current || undefined}><summary>New contest</summary>
      <div className="stack contest-create">
        <Field label="Creative brief"><textarea className="input" placeholder="Tell a story in a single shot" value={brief} onChange={e => describe(e.target.value)} /></Field>
        <div className="row wrap">
          <Field label="Entries close"><input type="datetime-local" className="input" value={closes} onChange={e => deadline(e.target.value)} /></Field>
          <Field label="Voting closes"><input type="datetime-local" className="input" value={ends} onChange={e => finish(e.target.value)} /></Field>
          <Field label="Judges"><input type="number" className="input" min="1" max="100" value={judges} onChange={e => seats(+e.target.value)} /></Field>
        </div>
        <Button tone="lime" onClick={create}>Create contest</Button>
      </div>
    </details>
    {current && <>
      <select aria-label="Contest" className="input" value={current.id} onChange={e => { select(e.target.value); type(''); }}>
        {all.map(c => <option key={c.id} value={c.id}>{c.brief.slice(0, 56)} · {phase(c, now)}</option>)}
      </select>
      <h2>{current.brief}</h2>
      <p>{state} · Entries close {new Date(current.closes).toLocaleString()} · Voting ends {new Date(current.ends).toLocaleString()}</p>
      {state === 'Entries open' && <div className="panel stack">
        <Button onClick={() => save(new Blob([current.ballots.map(b => b.code).join('\n')], { type: 'text/plain' }), 'ballot-codes.txt')}>Download judge codes</Button>
        <Field label="Creator name"><input className="input" value={name} onChange={e => identify(e.target.value)} /></Field>
        <Field label="Submit one picture or video"><input className="input" type="file" disabled={!name.trim() || busy} accept="image/*,video/*" onChange={e => {
          const file = e.target.files?.[0]; e.target.value = ''; if (file) void enter(file);
        }} /></Field>
      </div>}
      {state === 'Voting' && <input className="input" aria-label="Ballot code" placeholder="One-time ballot code" value={code} onChange={e => type(e.target.value.trim())} />}
      {!current.entries.length && <p className="dim">No entries.</p>}
      <div className="grid grid-3">{(result ? current.entries.toSorted((a,b) => count(b.id)-count(a.id)) : current.entries).map((entry, i) =>
        <article className="panel stack contest-entry" key={entry.id}>
          <Submission entry={entry} />
          <strong>{result ? entry.name + ' · ' + count(entry.id) + ' votes' : 'Entry ' + (i + 1)}</strong>
          {state === 'Voting' && <Button disabled={!code} onClick={() => {
            try { update(vote(current, code, entry.id)); type(''); toast('Vote recorded.'); }
            catch (e) { toast((e as Error).message, { bad: true }); }
          }}>Vote for this entry</Button>}
        </article>)}</div>
    </>}
  </div>;
}
