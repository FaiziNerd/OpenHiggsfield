import { useEffect, useState } from 'react';
import { inspectDevice, installModel, type Device } from '@openhiggsfield/providers';
import { sources } from '@openhiggsfield/studio-core';
import { Button, Field } from '@openhiggsfield/ui';
import { launcher } from './launcher.ts';
import { useLive } from './live.ts';
import { applyDeviceStatus, disconnect } from './studio.ts';

export function DeviceCard({ onDone }: { onDone?: () => void }) {
  const saved = useLive(sources).device;
  const [key, setKey] = useState(saved?.key ?? launcher?.token ?? '');
  const [status, setStatus] = useState<Device>();
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(Boolean(saved?.key || launcher?.token));
  const origin = saved?.url || launcher?.origin || '';
  const choice = status?.recommendation;
  const waitingForRefresh = status?.progress === 100 && !status.installing && !status.error && !choice?.installed;

  function failed(e: unknown) {
    disconnect('device');
    setStatus(undefined);
    setError(e instanceof Error ? e.message : 'Could not check the image runner.');
    setChecking(false);
  }

  // Check a saved pairing on mount and poll an accepted install without ever repeating the POST.
  useEffect(() => {
    if (!checking || !key) return;
    let current = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const next = await inspectDevice(key, origin);
        if (!current) return;
        setStatus(next);
        applyDeviceStatus(key, next, origin);
        if (next.installing) timer = setTimeout(poll, 1500);
        else setChecking(false);
      } catch (e) { if (current) failed(e); }
    };
    void poll();
    return () => { current = false; clearTimeout(timer); };
  }, [checking, key, origin]);

  const [starting, setStarting] = useState(false);
  async function install() {
    if (!choice) return;
    setStarting(true);
    setError('');
    try {
      await installModel(key, choice.id, origin);
      setChecking(true);
    } catch (e) { failed(e); }
    finally { setStarting(false); }
  }
  const busy = checking || starting;
  return <section className="source stack">
    <h3>Find a model for my computer</h3>
    {!status && !launcher && <p className="dim small">Start ComfyUI. In the project folder run <code>npm ci --prefix runtime</code> once, then <code>node runtime/server.mjs</code>. Paste the token printed by the runner. It stays in memory until you disconnect or reload.</p>}
    {!saved && !status && !launcher && <Field label="Pairing token"><input className="input" type="password" autoComplete="off" disabled={busy} value={key} onChange={e => { setKey(e.target.value.trim()); setStatus(undefined); setError(''); }} /></Field>}
    <div className="row wrap">
      <Button size="small" disabled={!key || busy} onClick={() => { setError(''); setChecking(true); }}>Check computer</Button>
      {(saved || status) && <Button size="small" tone="line" onClick={() => { disconnect('device'); setChecking(false); setKey(launcher?.token ?? ''); setStatus(undefined); setError(''); }}>Disconnect</Button>}
    </div>
    {status && <div className="stack small" aria-live="polite">
      <strong>{status.gpu} · {status.memoryGB} GB RAM{status.diskGB !== null && ' · ' + status.diskGB + ' GB free disk'}</strong>
      <span>{status.reason}</span>
      {!status.comfy && <span>Start ComfyUI on port 8188 and check again before generating.</span>}
      {choice && <span>{choice.name} · {choice.gb} GB · <a href={choice.url} target="_blank" rel="noreferrer"><u>{choice.license}</u></a></span>}
      {status.installing ? <span>Downloading and verifying · {status.progress}%</span> :
        waitingForRefresh ? <span>Installed. Refresh ComfyUI and check again.</span> :
        choice && !choice.installed && status.diskGB !== null && <Button disabled={busy} onClick={() => void install()}>Accept license and download</Button>}
      {saved?.on && !busy && status.models.length > 0 && <a className="btn btn-lime" href={'#/ai/image?model=' + encodeURIComponent('device/' + (choice?.installed ? choice.name : status.models[0]))} onClick={onDone}>Open Image</a>}
    </div>}
    {(error || status?.error) && <p className="bad-text small" role="alert">{error || status?.error}</p>}
  </section>;
}
