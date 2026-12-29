import { QuickSetup } from './quick-setup.tsx';
import { launcher } from './launcher.ts';
import { DeviceCard } from './device-card.tsx';
import type { Provider } from '@openhiggsfield/contracts';
import { modelRoute } from './model-route.ts';
import { PROVIDERS } from '@openhiggsfield/providers';
import { sources } from '@openhiggsfield/studio-core';
import { Badge, Button, Dialog, Field, toast } from '@openhiggsfield/ui';
import { Cpu, ExternalLink, KeyRound, Plug, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useKept, useLive } from './live.ts';
import { connect, disconnect, modelLists, sourceDialog } from './studio.ts';

const MAKES = { image: 'Images', video: 'Video', audio: 'Sound', text: 'Text' };
/** One service: what it does, its key or address, and a real test before it is saved. */
export function SourceCard({ provider: p, start = false, onDone }: { provider: Provider; start?: boolean; onDone?: () => void }) {
  const all = useLive(sources); const list = useLive(modelLists)[p.id]; const saved = all[p.id]; const [open, setOpen] = useState(start); const [key, setKey] = useState(saved?.key ?? ''); const [url, setUrl] = useState(saved?.url || (p.id === 'comfyui' && launcher?.comfy) || p.defaultUrl || ''); const [chatModel, setChat] = useState(saved?.chat ?? ''); const [remember, setRemember] = useState(saved?.remember ?? false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  if (p.id === 'launcher-image') return <section className="source">
    <h3>Start with provider</h3>
    <p className="dim">Open the private launcher to make a picture through fal, Replicate or ImagineArt. See Choose a model → Use a provider. Charges may apply.</p>
  </section>;
  if (p.id === 'device') return <DeviceCard onDone={onDone} />;
  if (p.needs === 'none') return <section className="source"><div className="row"><span className="source-icon"><Cpu size={18} /></span><div className="grow"><h3 className="row wrap">{p.name}<Badge>Built in</Badge></h3><p className="dim small">{p.about}</p></div><a className="btn btn-small btn-soft" href={list?.models[0] ? modelRoute(list.models[0]) : '#/sources'} onClick={onDone}>Open</a></div></section>;
  const needsUrl = p.needs !== 'key' || !p.inBrowser; const needsKey = p.needs === 'key';
  const test = async () => { setBusy(true); setError(''); try { await connect(p.id, { key: key.trim(), url: url.trim(), remember, ...(chatModel.trim() ? { chat: chatModel.trim() } : {}) }); toast(`${p.name} is connected.`); setOpen(false); onDone?.(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };
  return <section className="source"><div className="row"><span className="source-icon">{p.local ? <Cpu size={18} /> : <KeyRound size={18} />}</span><div className="grow"><h3 className="row wrap">{p.name}{saved?.on && <Badge>Connected</Badge>}{p.local && <Badge tone="soft">Free</Badge>}</h3><p className="dim small">{p.about}</p></div>{saved?.on ? <Button size="small" tone="line" onClick={() => { disconnect(p.id); setKey(''); }}>Disconnect</Button> : <Button size="small" aria-expanded={open} onClick={() => setOpen(!open)}><Plug size={13} />{open ? 'Hide setup' : 'Connect'}</Button>}</div>
    <p className="faint small">{p.makes.map((m) => MAKES[m]).join(', ')}{saved?.on && list?.state === 'ready' && list.models.length ? ` · ${list.models.length} model${list.models.length === 1 ? '' : 's'}` : ''}{p.inBrowser ? '' : ' · needs the local helper (npm start)'}</p>
    {open && !saved?.on && <form className="stack" onSubmit={(e) => { e.preventDefault(); void test(); }}>
      {needsKey && <Field label="Your key"><input className="input" type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste it here" /></Field>}{needsUrl && <Field label="Address"><input className="input" value={url} onChange={(e) => setUrl(e.target.value)} spellCheck={false} /></Field>}{p.chat && <Field label="Text model (optional)"><input className="input" value={chatModel} onChange={(e) => setChat(e.target.value)} placeholder={p.chatModel || 'The first one it has'} spellCheck={false} /></Field>}
      <label className="row small dim"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />Remember on this computer. Otherwise it is forgotten when this tab closes.</label>
      {needsKey && <p className="faint small">The key goes from this page straight to {p.name} and nowhere else. Use a key with a spending limit, and remember it only on a computer you trust.</p>}
      {p.id === 'comfyui' && <p className="faint small">Start it so that this page may talk to it: <code>python main.py --enable-cors-header {location.origin}</code>. If you run this app with <code>npm start</code>, you can skip that and use this address instead: <code>http://127.0.0.1:4747/api/comfyui</code></p>}
      {error && <p className="bad-text small" role="alert"><TriangleAlert size={13} /> {error}</p>}
      <div className="row"><Button tone="lime" type="submit" busy={busy} disabled={needsKey && !key.trim()}>Test and connect</Button>{p.keyPage && <a className="btn btn-plain" href={p.keyPage} target="_blank" rel="noreferrer">Get a key <ExternalLink size={13} /></a>}</div>
    </form>}</section>;
}
export function NotebookCard({ close }: { close?: () => void }) {
  return <section className="source stack">
    <div className="row"><span className="source-icon"><Cpu size={18} /></span>
      <div className="grow"><h3 className="row wrap">Google Colab <Badge tone="soft">Interactive notebook</Badge></h3>
        <p className="dim small">Make an image, upscale a still or animate a start frame with a Google GPU. Availability and fees vary.</p>
      </div>
    </div>
    <ol className="small dim" style={{ paddingInlineStart: 18 }}>
      <li>Download the notebook. In Colab, choose File → Upload notebook.</li>
      <li>Select a GPU. Run step 1 and review the model licences and download size before proceeding.</li>
      <li>Download your result in step 3, stop the runtime and import the file into Library.</li>
    </ol>
    <div className="row wrap">
      <a className="btn btn-soft btn-small" href="./notebook/Studio-Colab.ipynb" download="Studio-Colab.ipynb">Download notebook</a>
      <a className="btn btn-soft btn-small" href="https://colab.research.google.com/" rel="noreferrer" target="_blank">Open Colab <ExternalLink size={13} /></a>
      <a className="btn btn-lime btn-small" href="#/assets?import=colab" onClick={close}>Import result</a>
    </div>
    <div className="row wrap small dim">
      <a href="./notebook/NOTICE-colab.txt" target="_blank" rel="noreferrer"><u>Credits</u></a>
      <a href="./notebook/LICENSE-colab.txt" target="_blank" rel="noreferrer"><u>Apache 2.0</u></a>
      <a href="./notebook/licenses/Fuobe-MIT.txt" target="_blank" rel="noreferrer"><u>MIT</u></a>
    </div>
  </section>;
}
export function SourceDialog() {
  const { open, reason } = useLive(sourceDialog);
  const [seen, remember] = useKept('started', false);
  const [welcome] = useState(() => !location.hash && !Object.values(sources.get()).some(s => s.on));
  const close = () => { remember(true); sourceDialog.set({ open: false, reason: '' }); };
  return <Dialog open={open || (welcome && !seen)} onClose={close} title="Get started" width={760}>
    <QuickSetup close={close}>
      <div className="stack">
        {reason && <p className="note">{reason}</p>}
        <p className="dim">Connect a service with your own key or run a model on your computer. Check the service’s charges before generating.</p>
        <NotebookCard close={close} />
        {PROVIDERS.map((p) => <SourceCard key={p.id} provider={p} onDone={close} />)}
      </div>
    </QuickSetup>
  </Dialog>;
}
