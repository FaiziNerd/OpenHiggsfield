import { useEffect, useState } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { newProject, newShot, projects } from '@openhiggsfield/studio-core';
import type { Project } from '@openhiggsfield/contracts';
import { Button, Field } from '@openhiggsfield/ui';
import { useLive } from '../../kit/live.ts';
import { go } from '../../kit/router.ts';

export function editText(text: Y.Text, next: string) {
  const before = text.toString();
  let start = 0, tail = 0;
  while (start < before.length && next[start] === before[start]) start++;
  while (tail < Math.min(before.length, next.length) - start && before.at(-1-tail) === next.at(-1-tail)) tail++;
  text.doc!.transact(() => {
    if (before.length > start + tail) text.delete(start, before.length - start - tail);
    text.insert(start, next.slice(start, next.length - tail));
  });
}
function field(text: Y.Text) {
  return { className: 'input', value: text.toString(), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => editText(text, e.target.value) };
}
export function roomProject(doc: Y.Doc) {
  return newProject({ title: doc.getText('title').toString(), shots: doc.getArray<string>('shots').toArray().map(id =>
    newShot({ title: doc.getText('title-' + id).toString(), action: doc.getText(id).toString() })) });
}
function Session({ room, source, relay, close }: { room: string; source?: Project; relay: boolean; close: () => void }) {
  const [doc] = useState(() => {
    const d = new Y.Doc();
    if (source) {
      d.getText('title').insert(0, source.title);
      for (const shot of source.shots) {
        const id = crypto.randomUUID();
        d.getArray<string>('shots').push([id]);
        d.getText(id).insert(0, shot.action);
        d.getText('title-' + id).insert(0, shot.title);
      }
    }
    return d;
  });
  const [, redraw] = useState(0);
  const [connection, report] = useState(relay ? 'Connecting to relay' : 'This browser only');
  const [peers, count] = useState(1);
  const [error, warn] = useState('');
  useEffect(() => {
    const provider = new WebsocketProvider('ws://127.0.0.1:1234', 'studio-' + room, doc, { connect: relay });
    if (!relay) provider.connectBc();
    const update = () => redraw(i => i + 1);
    doc.on('update', update);
    provider.on('status', ({ status }: { status: string }) => report('Relay · ' + status));
    provider.awareness.on('change', () => count(provider.awareness.getStates().size));
    return () => { doc.off('update', update); provider.destroy(); provider.awareness.destroy(); };
  }, [doc, room, relay]);
  const shots = doc.getArray<string>('shots');
  return <div className="panel stack">
    <div className="row between wrap"><h2>Live script</h2><small role="status">{connection} · {peers} present</small></div>
    <Field label="Send this room code to your collaborator"><input className="input" readOnly value={room} onFocus={e => e.target.select()} /></Field>
    <p className="dim">Everyone in this room can edit the film title and shot text. Save a copy before leaving. Media and camera settings stay with the original.</p>
    <input aria-label="Shared film title" placeholder="Film title" {...field(doc.getText('title'))} />
    {shots.toArray().map((id, i) => <div className="stack" key={id}>
      <div className="row"><b>{i+1}</b><input aria-label={'Shot title ' + (i+1)} {...field(doc.getText('title-' + id))} />
        <Button size="small" onClick={() => shots.delete(i, 1)}>Remove</Button></div>
      <textarea aria-label={'Shot action ' + (i+1)} {...field(doc.getText(id))} />
    </div>)}
    <div className="row wrap"><Button onClick={() => shots.push([crypto.randomUUID()])}>Add shot</Button>
      <Button tone="lime" disabled={!shots.length} onClick={() => {
        const copy = roomProject(doc);
        void projects.save(copy).then(() => go('cinema/' + copy.id)).catch(e => warn(e.message));
      }}>Save a copy and open</Button><Button onClick={close}>Leave room</Button></div>
    {error && <p role="alert">{error}</p>}
  </div>;
}
export function Collaboration() {
  const items = useLive(projects.items);
  const [selected, choose] = useState('');
  const [code, type] = useState('');
  const [relay, toggle] = useState(false);
  const [room, join] = useState<{ room: string; source?: Project }>();
  return room ? <Session {...room} relay={relay} close={() => join(undefined)} /> :
    <div className="panel stack"><h2>Write together</h2>
      <p className="dim">Share a live script across tabs. For other devices use a trusted local Yjs relay on port 1234 through an SSH tunnel. Anyone with the code and relay access can edit.</p>
      <label><input type="checkbox" checked={relay} onChange={e => toggle(e.target.checked)} /> Use local relay</label>
      <div className="row wrap"><select className="input grow" aria-label="Starting script" value={selected} onChange={e => choose(e.target.value)}>
        <option value="">Blank script</option>{items.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
      </select><Button onClick={() => join({ room: crypto.randomUUID(), source: projects.find(selected) ?? newProject({ shots: [newShot()] }) })}>Start room</Button></div>
      <div className="row wrap"><input className="input grow" aria-label="Room code" placeholder="Room code" value={code} onChange={e => type(e.target.value.trim())} />
        <Button disabled={!/^[0-9a-f-]{36}$/.test(code)} onClick={() => join({ room: code })}>Join room</Button></div>
    </div>;
}
