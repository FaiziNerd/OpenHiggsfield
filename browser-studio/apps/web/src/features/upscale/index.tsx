import type { ModelSpec } from '@openhiggsfield/contracts';
import type { PixelSize } from '@openhiggsfield/on-device';
import { addCreation, asset, sourceIds } from '@openhiggsfield/studio-core';
import { Button, Compare, Range, Segments, toast } from '@openhiggsfield/ui';
import { Download } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PageProps } from '../../features.ts';
import { GenerateButton, SettingChips } from '../../kit/composer.tsx';
import { useDraft, type Draft } from '../../kit/draft.ts';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { fileName, fromCreation, input, picture, save, toMedia, type Media } from '../../kit/media.ts';
import { ModelChip } from '../../kit/model-pick.tsx';
import { beginSteps, PictureDraft, usePictureSteps } from '../../kit/picture-draft.tsx';
import { Results, useMade } from '../../kit/results.tsx';
import { askForSource, isOn, run } from '../../kit/studio.ts';
import './upscale.css';

type Kind = 'image' | 'video';
interface Options {
  local: boolean; factor: '2' | '4';
  model?: string; settings?: Draft['settings'];
  result?: { blob: Blob; size: string };
}
const defaults: Options = {local:true, factor:'2'};
const dimensions = (size: PixelSize) => size.width + ' × ' + size.height;
const key = (m: ModelSpec) => m.provider + '/' + m.id;

function Comparison({ file, result }: { file: Media; result: Blob }) {
  const [url] = useState(() => URL.createObjectURL(result));
  const left = useRef<HTMLVideoElement>(null), right = useRef<HTMLVideoElement>(null);
  const [time, seek] = useState(0), [length, duration] = useState(0), [playing, play] = useState(false);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const a = left.current!, b = right.current!;
      if (Math.abs(a.currentTime - b.currentTime) > .04) a.currentTime = b.currentTime;
      seek(b.currentTime);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [playing]);
  if (file.kind === 'image') return <Compare before={<img src={file.url} alt="Before"/>} after={<img src={url} alt="After"/>}/>;
  function stop() { left.current?.pause(); right.current?.pause(); play(false); }
  return <>
    <Compare before={<video ref={left} src={file.url} playsInline muted aria-label="Before"/>}
      after={<video ref={right} src={url} playsInline aria-label="After" onLoadedMetadata={e => duration(e.currentTarget.duration)}
        onEnded={stop} onError={() => toast('This browser cannot play the result. Download it to open in another player.', {bad:true})}/>}/>
    <div className="row" style={{paddingTop:12}}>
      <Button size="small" disabled={!length} onClick={() => {
        if (playing) return stop();
        void Promise.all([left.current!.play(),right.current!.play()]).then(() => play(true)).catch(() => { stop(); toast('Playback failed. Try downloading the clip.', {bad:true}); });
      }}>{playing ? 'Pause' : 'Play both'}</Button>
      <div className="grow"><Range label="Compare at" min={0} max={length} step={.01} value={time} show={time.toFixed(2)+' s'}
        onChange={t => { stop(); seek(t); left.current!.currentTime = t; right.current!.currentTime = t; }}/></div>
    </div>
  </>;
}

export default function Upscale({ query }: PageProps) {
  return <UpscaleWorkspace key={query.toString()} query={query}/>;
}
function UpscaleWorkspace({ query }: Pick<PageProps,'query'>) {
  const [kind, setKind] = useState<Kind>(query.get('kind')==='video'?'video':'image');
  const [file, setFile] = useState<Media>();
  const linked = query.get('model') || undefined;
  const history = usePictureSteps<Options>(linked ? {...defaults,local:false,model:linked} : defaults);
  const { local:preferLocal, factor, result, model, settings } = history.steps.current;
  const change = (patch: Partial<Options>) => history.change({result:undefined, ...patch});
  const [busy, setBusy] = useState<{ at?: number; words: string }>();
  const job = useRef<AbortController | null>(null);
  const [note, setNote] = useState('');
  const [info, setInfo] = useState<{text?: string; error?: string; target?: PixelSize}>();
  const made = useMade(c => c.from === 'upscale');
  const filter = useCallback((m: ModelSpec) => /upscal|enhance|crisp/i.test(m.id+' '+m.name) &&
    (!!m.partial || (kind === 'video' ? Boolean(m.slots.video) : Boolean(m.slots.references || m.slots.start))), [kind]);
  const draft = useDraft({kind, from:'upscale', filter, model:linked});
  const external = draft.models.find(m => key(m) === model);
  // If the linked model has disappeared, never substitute another paid model.
  const unavailable = !preferLocal && !!linked && model === linked && !external;
  const local = preferLocal || unavailable;
  const setup = !local && (!draft.model || !isOn(draft.model.provider));
  const mismatch = !local && !!model && (!external || draft.model !== external);
  const waitForModel = mismatch ? 'Choose an available enlargement model.' : !local && draft.model?.partial ? 'Waiting for model settings. Reconnect your source if this continues.' : undefined;
  const builtIn: ModelSpec = { id:'esrgan', provider:'browser-image', name:'Real-ESRGAN', maker:'Xintao Wang',
    about:'Enlarge here for free. No upload.', output:kind, slots:{}, extras:[], promptRequired:false };
  const models = [builtIn,...draft.models].sort((a,b) => Number(b.provider === 'imagineart') - Number(a.provider === 'imagineart'));
  const picker = { ...draft, models, model:local ? builtIn : draft.model, automatic:() => builtIn,
    choose:(next:ModelSpec) => {
      if (next === builtIn) change({local:true});
      else { draft.choose(next); change({local:false, model:key(next)}); }
    } };
  const media = input(file);
  const request = local || waitForModel ? undefined : draft.request(
    draft.model?.promptKey ? 'Enlarge and restore fine detail.' : '',
    !media ? {} : kind === 'video' ? {video:media} : {references:[media]},
  );
  useEffect(() => { if (!local && external && external !== draft.model) draft.choose(external); }, [local,external,draft.model]);
  useEffect(() => { if (settings) draft.set(settings); }, [settings]);
  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => {
    let active = true;
    void fromCreation(query.get('use')).then(media => {
      if (!media) return;
      if (!active || media.kind === 'audio') { URL.revokeObjectURL(media.url); return; }
      setKind(media.kind);
      setFile(media);
    }).catch(() => { if (active) toast('Choose an available picture or clip.', {bad:true}); });
    return () => { active=false; };
  }, [query]);
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);
  useEffect(() => {
    let current = true;
    if (local) void import('@openhiggsfield/on-device').then(k => k.firstUse('esrgan'))
      .then(w => { if (current) setNote(w.text); }).catch(() => { if (current) setNote('First use downloads Real-ESRGAN and its runtime.'); });
    return () => { current = false; };
  }, [local, result]);
  useEffect(() => {
    setInfo(undefined);
    if (!file || !local) return;
    const check = new AbortController();
    void (async () => {
      const k = await import('@openhiggsfield/on-device');
      const size = kind === 'video' ? await k.inspectClip(file.blob, check.signal) : await picture(file.blob);
      const { width, height } = size;
      const text = dimensions(size);
      if ('close' in size) size.close();
      if (check.signal.aborted) return;
      try {
        const target = k.enlargedSize({width,height}, Number(factor) as 2|4, kind === 'video');
        setInfo({text:text+' → '+dimensions(target)+('fps' in size ? ' · '+size.frames+' frames · '+size.fps.toFixed(2)+' fps' : ''),target});
      } catch(e) { setInfo({text,error:(e as Error).message}); }
    })().catch(e => { if (!check.signal.aborted) setInfo({error:e.message}); });
    return () => check.abort();
  }, [file, local, factor, kind]);

  function select(next?:Media) {
    if (busy) { if (next) URL.revokeObjectURL(next.url); return; }
    setFile(next);
    history.replace(beginSteps({...history.steps.current,result:undefined}));
  }
  async function example() {
    const name = kind === 'image' ? 'after-hours.jpg' : 'after-hours.mp4';
    try {
      const response = await fetch('./reel/'+name);
      if (!response.ok) throw Error();
      select(toMedia(await response.blob(),name));
    } catch { toast('The example could not load. Choose your own file.',{bad:true}); }
  }
  async function start() {
    if (waitForModel) return;
    if (setup) { askForSource('Connect the selected model or choose Real-ESRGAN to enlarge here.', draft.model?.provider); return; }
    if (!file || job.current || (local && !info?.target)) return;
    const control = new AbortController();
    const { signal } = control;
    job.current = control;
    setBusy({words:'Preparing your file'});
    const report = (at: number, words: string) => { if (!signal.aborted) setBusy({at, words}); };
    try {
      let blob: Blob;
      const k = await import('@openhiggsfield/on-device');
      if (local) {
        const f = Number(factor) as 2|4;
        blob = kind === 'video' ? await k.enlargeClip(file.blob, f, signal, report)
          : await k.enlarge(file.blob, f, report, signal);
      } else {
        if (!request) return;
        const item = await run(request, 'upscale', { signal, onStatus:words => setBusy({words}) });
        if (!item || item.status !== 'done') return;
        const output = await asset(item.assetId);
        if (!output || item.kind !== kind) throw Error('The model did not return a usable result. Check Library.');
        blob = output;
      }
      signal.throwIfAborted();
      const decoded = kind === 'video' ? await k.inspectClip(blob, signal) : await picture(blob);
      const size = dimensions(decoded);
      if ('close' in decoded) decoded.close();
      if (local && size !== dimensions(info!.target!)) throw Error('The saved dimensions differ from the requested size. Try another scale.');
      signal.throwIfAborted();
      change({ result:{blob,size} });
      if (local) {
        setBusy({words:'Saving to Library'});
        try {
          await addCreation(blob, { kind, prompt: file.name+' · '+factor+'×', from:'upscale', modelName:'Real-ESRGAN',
            resolution:size, sourceIds:sourceIds(file.assetId) });
        } catch { toast('Library storage is full. Download the result to keep it.',{bad:true}); }
      }
    } catch (e) { if (!signal.aborted) toast((e as Error).message, {bad:true}); }
    finally { if (job.current === control) { job.current = null; setBusy(undefined); } }
  }
  return <div className="page page-narrow">
    <div className="center"><h1 className="display page-title">Enlarge a picture or clip</h1>
      <p>Restore detail and compare the result with your original.</p></div>
    <div className="upscale-box">
      {result && file ? <Comparison key={file.url+result.size+result.blob.size} file={file} result={result.blob}/> :
        file ? <MediaSlot accept={kind} label="Your file" value={file} onChange={select}/> :
          <div className="upscale-empty">
            <img src="./reel/after-hours.jpg" alt="Example street scene" />
            <MediaSlot accept={kind} label={kind === 'image' ? 'Add a picture' : 'Add a clip'} hint="Drop it here" value={undefined} onChange={select}/>
          </div>}
      {busy && <div className="upscale-busy" role="status"><p>{busy.words}</p>
        {busy.at !== undefined && <progress max={1} value={busy.at}/>}
        {busy.words !== 'Saving to Library' && <Button onClick={() => job.current?.abort()}>Stop</Button>}</div>}
    </div>
    <fieldset className="upscale-bar" disabled={!!busy}>
      <Segments label="Kind" value={kind} options={[['image','Picture'],['video','Clip']]} onChange={k => {
        if (k !== kind) { setKind(k); setFile(undefined); history.replace(beginSteps(defaults)); }
      }}/>
      {kind === 'image' && <Segments label="Where" value={local?'here':'model'} options={[['here','In this browser'],['model','With a model']]}
        onChange={way => change({local:way === 'here', model:draft.model && key(draft.model)})}/>}
      {(kind === 'video' || !local) && <ModelChip draft={picker}/>}
      {local ? <Segments label="How much" value={factor} options={[['2','2×'],['4','4×']]} onChange={value => change({factor:value})}/> :
        <SettingChips draft={{...draft, set:patch => change({settings:{...draft.settings,...patch}})}}/>}
      <span className="grow"/>
      {!file && <Button onClick={() => void example()}>Try an example</Button>}
      {result && <><Button onClick={() => select()}>Change file</Button>
        <Button tone="lime" onClick={() => save(result.blob,fileName('enlarged', result.blob.type))}><Download size={15}/>Download</Button></>}
      <GenerateButton draft={{sending:!!busy}} request={request} count={1} onClick={() => void start()} blocked={waitForModel || (setup ? undefined : !file ? 'Choose a file first.' : local && !info?.target ? info?.error || 'Reading file' : undefined)}>
        {setup ? 'Set up this model' : 'Enlarge'}
      </GenerateButton>
    </fieldset>
    <div className="center small" style={{marginTop:12}}>
      {local && <><strong>{info?.text}</strong>{info?.error && <p role="alert">{info.error}</p>}
        <p className="dim">{kind === 'video' && 'MP4 up to 60 seconds. Each frame is processed in turn, which can take a while. '}{note}</p></>}
      {waitForModel && <p>{waitForModel}</p>}
      {unavailable && <p role="status">The requested model is unavailable. Choose another model or enlarge in this browser.</p>}
      {!local && request?.model.provider === 'imagineart' && <p className="dim">
        {request.extras?.scale && <strong>{request.extras.scale}× · </strong>}
        ImagineArt receives your file after approval and charges for this enlargement. <a href="#/rates"><u>Compare rates</u></a>
        {setup && <> · <a href="https://platform.imagine.art/" target="_blank" rel="noreferrer"><u>Get your API key</u></a></>}
      </p>}
      {!local && setup && <p>Connect your own source before sending this file.</p>}
      {result && <p>Drag to compare. Original on the left, enlarged to {result.size} on the right.</p>}
    </div>
    <fieldset className="row wrap" disabled={!!busy}>
      {file && history.controls}
      <PictureDraft name="upscale" file={file} state={history.steps} restore={(media, steps) => {
        if (media.kind === 'audio') return;
        setKind(media.kind); setFile(media); history.replace(steps);
      }}/>
    </fieldset>
    {!!made.length && <section className="section"><div className="section-head"><h2>Enlarged</h2></div><Results list={made}/></section>}
  </div>;
}
