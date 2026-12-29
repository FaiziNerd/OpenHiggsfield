import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Cloud, Download, Laptop, ListFilter, Sparkles, WandSparkles } from 'lucide-react';
import { installModel } from '@openhiggsfield/providers';
import { Button, Spinner } from '@openhiggsfield/ui';
import { launcher } from './launcher.ts';
import { modelRoute } from './model-route.ts';
import { go } from './router.ts';
import { applyDeviceStatus, connect } from './studio.ts';
import { checkpointLabel, discover, goals, names, runner, type Goal, type Inventory, type Match } from './setup-models.ts';
import './quick-setup.css';

const release = 'https://github.com/imagine-art/OpenHiggsfield/releases/latest';
const notebook = 'https://colab.research.google.com/github/imagine-art/OpenHiggsfield/blob/main/runtime/Studio-Colab.ipynb';
const browserTools = [
  ['Edit a photo', 'Brush, remove or adjust a region', '#/image-editing', 'relight'],
  ['Edit a video', 'Cut, brighten and change perspective', '#/editing-room?tool=moments', 'video-restyle'],
  ['Make an animatic', 'Turn a story and your audio into video', '#/storyboard-generator?mode=animatic', 'storyboard-sheet'],
  ['Design motion', 'Animate titles, logos and charts', '#/motion-design', 'app-burning-sunset']
] as const;
type Page = 'start' | 'goal' | 'best' | 'choose' | 'browser' | 'cloud';

function LocalLauncher() {
  if (launcher) return <div className="starter-help">
    <p>Open ComfyUI on this computer and check again. If you just installed it, restart the launcher so it can find your models.</p>
    <a className="btn btn-lime" href="https://github.com/Comfy-Org/desktop" target="_blank" rel="noreferrer">Get ComfyUI Desktop <ArrowRight size={15} /></a>
  </div>;
  if (/Android|iPhone|iPad/i.test(navigator.userAgent)) return <p>For local generation, open the desktop launcher on your computer. On this device, choose a browser tool or use the cloud.</p>;
  return <div className="starter-help">
    <p>Download the launcher for your computer, unzip it and open <strong>Start OpenHiggsfield</strong>. The studio opens with your computer connected. Local generation also needs ComfyUI.</p>
    <a className="btn btn-lime" href={release} target="_blank" rel="noreferrer"><Download size={15} />Get the launcher</a>
  </div>;
}

function LocalSetup({ goal, close }: { goal?: Goal; close?: () => void }) {
  const [found, set] = useState<Inventory>();
  const [attempt, refresh] = useState(0);
  const [review, show] = useState(false);
  const [busy, wait] = useState(false);
  const [error, warn] = useState('');
  useEffect(() => {
    let mounted = true;
    let timer: ReturnType<typeof setTimeout>;
    const request = new AbortController();
    set(undefined);
    show(false);
    warn('');
    const poll = async () => {
      try {
        const result = await discover(goal, AbortSignal.any([request.signal, AbortSignal.timeout(8000)]));
        if (!mounted) return;
        set(result);
        if (result.status?.installing) timer = setTimeout(poll, 1500);
      } catch { if (mounted) warn('The check took too long. Make sure the desktop app is running and try again.'); }
    };
    void poll();
    return () => { mounted = false; clearTimeout(timer); request.abort(); };
  }, [goal, attempt]);
  const selected = found?.options.find(option => option.available && !option.memoryWarning);
  const recommendation = found?.status?.recommendation;
  const canInstall = (!goal || goal.id === 'z-image') && recommendation && !recommendation.installed && found?.status?.comfy &&
    found.status.diskGB !== null && !found.status.installing && found.status.progress !== 100;
  async function open(option: Match) {
    wait(true);
    warn('');
    try {
      if (option.device) {
        const pair = runner();
        if (!pair) throw Error();
        applyDeviceStatus(pair.token, option.device, pair.origin);
      } else if (option.url) {
        await connect('comfyui', { key: '', url: option.url, remember: false });
      }
      close?.();
      window.location.hash = modelRoute(option.model);
    } catch { warn('The connection was lost. Check this computer again.'); }
    finally { wait(false); }
  }
  async function install() {
    const pair = runner();
    if (!pair || !recommendation || !canInstall) return;
    wait(true);
    try {
      await installModel(pair.token, recommendation.id, pair.origin);
      refresh(n => n + 1);
    } catch { warn('Could not start this download. Check free space and try again.'); }
    finally { wait(false); }
  }
  const noMatch = goal ? !selected : !found?.options.some(m => m.available && !m.memoryWarning);
  return <section className="starter-result" aria-live="polite">
    {goal && <span className="starter-task">{goal.title}</span>}
    {!found && !error && <div className="row"><Spinner />Checking this computer for installed models…</div>}
    {found && goal && selected && <div className="starter-ready">
      <CheckCircle2 size={24} /><h2>{names(selected)}</h2>
      <p>{selected.device ? 'This model is installed and fits the memory reported by your computer.' : 'We found the required tools and files on this computer. No model download is needed.'}</p>
      <Button tone="lime" busy={busy} onClick={() => void open(selected)}>Open {goal.tool} <ArrowRight size={15} /></Button>
    </div>}
    {found && (noMatch || (!goal && canInstall)) && <div className="starter-help">
      {noMatch && <h2>{found.engine ? 'No verified match yet' : 'No local model found'}</h2>}
      {found.status?.installing ? <p>Downloading and checking the model · {found.status.progress}%</p>
        : canInstall && recommendation ? <>
          <p>{checkpointLabel(recommendation.name)} fits this computer. It needs a {recommendation.gb} GB download.</p>
          {!review ? <Button tone="lime" onClick={() => show(true)}>Review download</Button> : <>
            <p>Review the <a href={recommendation.url} target="_blank" rel="noreferrer"><u>{recommendation.license} license</u></a> before installing. This saves the model to your computer.</p>
            <Button tone="lime" busy={busy} onClick={() => void install()}>Accept license and download</Button>
          </>}
        </> : noMatch && <>
          {found.status?.progress === 100 && !recommendation?.installed ? <p>Refresh the model list in ComfyUI, then check again.</p> :
            found.engine ? <p>{found.status?.diskGB === null && recommendation && !recommendation.installed && (!goal || goal.id === 'z-image') ? 'We couldn’t find a folder for this model. Open ComfyUI Desktop and restart the launcher to check again.' : found.options.some(m => m.memoryWarning) ? 'This video model needs about 16 GB of graphics memory.' : 'The required files or tools are missing or could not be verified. Choose another model or use the cloud.'}</p>
              : <LocalLauncher />}
        </>}
      {found.status?.error && <p role="alert">The download did not finish. Check your connection and free space.</p>}
    </div>}
    {found && !goal && <div className="starter-models">
      {found.options.toSorted((a,b) => Number(b.available) - Number(a.available)).map(option => {
        const label = option.device ? 'Make an image' : goals.find(g => g.id === option.model.id)?.title;
        const ready = option.available && !option.memoryWarning;
        return <button key={option.model.provider + option.model.id} type="button" disabled={busy || !ready} onClick={() => void open(option)}>
          <span><strong>{names(option)}</strong><small>{label}</small></span>
          <span>{option.memoryWarning ? 'Needs more memory' : ready ? 'Open' : 'Unavailable'}</span>
        </button>;
      })}
    </div>}
    {error && <p role="alert">{error}</p>}
    {(found || error) && !found?.status?.installing && <Button size="small" tone="plain" disabled={busy} onClick={() => refresh(n => n + 1)}>Check again</Button>}
  </section>;
}

export function QuickSetup({ children, close }: { children: ReactNode; close?: () => void }) {
  const [page, choose] = useState<Page>('start');
  const [goal, select] = useState<Goal>();
  const [advanced, toggle] = useState(false);
  function enter(next: Page) { choose(next); toggle(false); }
  const title = page === 'start' ? 'How would you like to start?' : page === 'goal' ? 'What do you want to do?' :
    page === 'best' ? 'Your best available model' : page === 'choose' ? 'Choose a model' : page === 'browser' ? 'Create in this browser' : 'Use the cloud';
  return <div className="starter">
    <div className="starter-body">
      {page !== 'start' && <Button tone="plain" size="small" onClick={() => enter(page === 'best' ? 'goal' : 'start')}><ArrowLeft size={14} />Back</Button>}
      <h1>{title}</h1>
      {page === 'start' && <>
        <p>Use a model on your computer or start with a browser tool. Nothing downloads until you approve it.</p>
        <div className="starter-decision">
          <button type="button" aria-label="Pick the best available model" onClick={() => enter('goal')}><Sparkles /><strong>Pick the best available model</strong><span>Tell us what you want to make. We’ll check what’s ready on this computer.</span><ArrowRight /></button>
          <button type="button" aria-label="Choose a model" onClick={() => enter('choose')}><ListFilter /><strong>Choose a model</strong><span>See which models you can use and open one directly.</span><ArrowRight /></button>
        </div>
      </>}
      {page === 'goal' && <div className="starter-goals">{goals.map(item => <button type="button" key={item.id} onClick={() => { select(item); enter('best'); }}>
        {item.title}<ArrowRight size={14} /></button>)}</div>}
      {(page === 'best' || page === 'choose') && <LocalSetup goal={page === 'best' ? goal : undefined} close={close} />}
      {page === 'browser' && <div className="starter-browser">{browserTools.map(([name, about, href, cover]) =>
        <a key={href} href={href} onClick={close}><img src={'./reel/' + cover + '.jpg'} alt="" /><span><strong>{name}</strong><small>{about}</small></span></a>)}</div>}
      {page === 'cloud' && <section className="starter-result">
        <Cloud /><h2>Google Colab</h2><p>Make a picture, enlarge a still or animate a first frame. Google controls GPU availability and may charge for use. Check the price, model licence and download size in the notebook before running it.</p>
        <a className="btn btn-lime" href={notebook} target="_blank" rel="noreferrer">Open notebook <ArrowRight size={15} /></a>
        <Button tone="plain" size="small" onClick={() => { close?.(); go('assets', { import: 'colab' }); }}>Import a finished file</Button>
      </section>}
      <div className="starter-alternatives">
        {page !== 'browser' && <Button tone="soft" onClick={() => enter('browser')}><WandSparkles size={16} />Use browser tools</Button>}
        {page !== 'cloud' && <Button tone="soft" onClick={() => enter('cloud')}><Cloud size={16} />Use the cloud</Button>}
        {(page === 'browser' || page === 'cloud') && <Button tone="soft" onClick={() => enter('goal')}><Laptop size={16} />Use my computer</Button>}
      </div>
      <button type="button" className="starter-advanced" aria-expanded={advanced} onClick={() => toggle(!advanced)}>Advanced <ChevronDown size={14} /></button>
    </div>
    {advanced && <div className="starter-manual">{children}</div>}
  </div>;
}
