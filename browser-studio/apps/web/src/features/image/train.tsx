import { train, trainingOptions } from '@openhiggsfield/providers';
import { Button, Dialog, Field } from '@openhiggsfield/ui';
import { useState } from 'react';
import { isOn, contextOf, askForSource } from '../../kit/studio.ts';

export function Trainer() {
  const [open, show] = useState(false);
  const [choices, models] = useState<string[]>([]);
  const [checkpoint, choose] = useState('');
  const [files, pick] = useState<File[]>([]);
  const [name, rename] = useState('');
  const [caption, describe] = useState('');
  const [steps, count] = useState(300);
  const [busy, wait] = useState(false);
  const [status, tell] = useState('');
  const [consent, allow] = useState(false);
  async function submit(start: boolean) {
    if (!isOn('comfyui')) { askForSource('Connect ComfyUI before training.'); return; }
    const context = { ...contextOf('comfyui'), onStatus: tell };
    wait(true);
    tell('Checking ComfyUI');
    try {
      if (!start) {
        const found = await trainingOptions(context);
        models(found); choose(found[0] ?? '');
        tell(found.length ? 'Select an SD 1.5 or SDXL checkpoint.' : 'No compatible checkpoint installed.');
      } else {
        const path = await train(context, checkpoint, name.trim(), caption, steps, files);
        tell('Saved in ComfyUI at ' + path + '. Move the file to models/loras to use it in a LoRA loader.');
      }
    } catch (e) { tell((e as Error).message); } finally { wait(false); }
  }
  return <>
    <Button onClick={() => show(true)}>Train a LoRA</Button>
    <Dialog open={open} onClose={() => show(false)} title="Train a LoRA" width={540}>
      <div className="stack">
        <p className="dim">Train a style or subject on your ComfyUI server. This experimental workflow uses 512 px center crops and one shared caption. It may use substantial GPU memory.</p>
        <Button disabled={busy} onClick={() => void submit(false)}>Check training support</Button>
        {!!choices.length && <Field label="Checkpoint"><select className="input" value={checkpoint} onChange={e => choose(e.target.value)}>{choices.map(c => <option key={c}>{c}</option>)}</select></Field>}
        <Field label="10 to 30 pictures"><input className="input" type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={e => { pick(Array.from(e.target.files ?? [])); allow(false); }} /></Field>
        <Field label="Adapter name"><input className="input" value={name} placeholder="sunlit-ceramics" onChange={e => rename(e.target.value)} /></Field>
        <Field label="Caption with a trigger word"><input className="input" value={caption} onChange={e => describe(e.target.value)} /></Field>
        <Field label="Training steps"><input className="input" type="number" min={10} max={2000} value={steps} onChange={e => count(Number(e.target.value))} /></Field>
        <label><input type="checkbox" checked={consent} onChange={e => allow(e.target.checked)} /> I can use these pictures for training and send them to my connected ComfyUI server.</label>
        <Button tone="lime" disabled={busy || !consent || !checkpoint || !files.length} onClick={() => void submit(true)}>Train on {files.length} pictures</Button>
        <p role="status">{status}</p>
      </div>
    </Dialog>
  </>;
}
