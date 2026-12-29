import { addCreation } from '@openhiggsfield/studio-core';
import { Button, Field, Range, Segments, toast } from '@openhiggsfield/ui';
import { ArrowDownToLine, Redo2, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PageProps } from '../../features.ts';
import { SIGNAL } from '../../kit/example.ts';
import { useKept } from '../../kit/live.ts';
import { MediaButton } from '../../kit/media-pick.tsx';
import { picture, save } from '../../kit/media.ts';
import { go } from '../../kit/router.ts';
import { hostList, hostOf, hosts, initial, remember, reopen, revise, usesTiles, usesTime, type Card, type History } from './desk.ts';
import { packageArtwork } from './download.ts';
import { draw, png, type Artwork } from './render.ts';
import { SelectLayer } from './selection.tsx';
import { Slack } from './slack.tsx';
import { Blender } from './blender.tsx';
import figma from './vendor/figma.LICENSE.txt?raw';
import openreel from './vendor/openreel.LICENSE.txt?raw';
import slack from './vendor/slack.LICENSE.txt?raw';
import './style.css';

export default function Plugins({path}:PageProps) {
  const host = hostOf(path[0]);
  const [name,line,action,guide] = hosts[host];
  const [draft,update] = useState<History>();
  const [bitmap,show] = useState<{blob?:Blob;value:ImageBitmap}>();
  const [art,preview]=useState<Artwork>();
  const [problem,warn]=useState('');
  const [warning,storage]=useState('');
  const [busy,tell]=useState('');
  const [latest,record]=useKept('plugins.'+host+'.latest','');
  const canvas=useRef<HTMLCanvasElement>(null);
  const card=draft?.now;
  const ready = art?.source===card && art?.host===host ? art : undefined;
  const tiled=usesTiles(host);

  useEffect(()=>{
    let here=true;
    void reopen().then(saved=>{
      if (here) update(saved ?? {past:[],now:initial,next:[]});
    }).catch(()=>{
      if (here) {
        storage('Could not open the saved project. Check storage and reload before saving.');
        update({past:[],now:initial,next:[]});
      }
    });
    return ()=>{here=false;};
  },[]);
  useEffect(()=>{
    if (!draft || warning) return;
    void remember(draft).catch(()=>storage('Your changes could not be saved. Free browser space, then save again.'));
  },[draft,warning]);
  useEffect(()=>{
    const source=card?.picture;
    const controller=new AbortController();
    let decoded:ImageBitmap|undefined;
    warn('');
    void (async()=>{
      const blob=source ?? await (await fetch(SIGNAL[0]!,{signal:controller.signal})).blob();
      decoded=await picture(blob);
      if (controller.signal.aborted) decoded.close();
      else show({blob:source,value:decoded});
    })().catch(()=>{ if(!controller.signal.aborted) warn('The picture could not be opened. Choose a different image.'); });
    return ()=>{controller.abort();decoded?.close();};
  },[card?.picture]);
  useEffect(()=>{
    if (!card || !bitmap || bitmap.blob!==card.picture || !canvas.current) return;
    try {
      const next=draw(card,host,bitmap.value);
      const view=canvas.current;
      view.width=next.preview.width;
      view.height=next.preview.height;
      view.getContext('2d')!.drawImage(next.preview,0,0);
      preview(next);
    } catch { warn('The preview could not be drawn. Choose a smaller image.'); }
  },[card,host,bitmap]);
  useEffect(()=>{
    function shortcut(event:KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || busy ||
        (event.target instanceof HTMLElement && event.target.matches('input,textarea,select,[contenteditable]'))) return;
      const k=event.key.toLowerCase();
      if (k!=='z' && k!=='y') return;
      event.preventDefault();
      update(d=>d && revise(d,k==='y' || event.shiftKey?'redo':'undo'));
    }
    document.addEventListener('keydown',shortcut);
    return ()=>document.removeEventListener('keydown',shortcut);
  },[busy]);

  if (!draft || !card) return <div className="page">Opening artwork…</div>;
  const edit=(change:Partial<Card>|'undo'|'redo')=>update(old=>old && revise(old,change));
  const pick=(picture:Blob,name:string)=>edit({picture,name});
  async function keep() {
    if (!draft) return;
    try { await remember(draft);storage('');toast('Artwork and history saved in this browser.'); }
    catch {storage('Your changes could not be saved. Free browser space, then save again.');}
  }
  async function send(destination:'file'|'library'|'layers'|'image-editing') {
    if (!ready || busy) return;
    tell(destination==='file'?'Preparing download…':'Saving a copy…');
    try {
      if (destination==='file') {
        const [file,filename]=await packageArtwork(ready);
        save(file,filename); record('Download requested · '+new Date().toLocaleString());
      } else {
        const item=await addCreation(await png(ready.preview),{kind:'image',from:'plugins',modelName:name+' artwork',prompt:ready.source.title});
        if(destination==='library') toast('Picture saved to your library.',{href:'#/library',link:'View library'});
        else go(destination,{use:item.id});
      }
    } catch {
      toast(destination==='file'?'This download failed. Try saving a picture to the library.':'Could not save this picture. Check browser storage and try again.',{bad:true});
    } finally {tell('');}
  }
  return <div className="page ph-page">
    <nav className="row wrap ph-nav" aria-label="Choose an app">{hostList.map(id=><a className="pill" key={id} href={'#/plugins/'+id}
      aria-current={host===id?'page':undefined}>{hosts[id][0]}</a>)}</nav>
    <header><h1 className="display page-title">{name}</h1><p className="dim">{line}</p></header>
    <div className="ph-layout">
      <section className="stack">
        <div className="ph-stage">
          <canvas ref={canvas} aria-label={name+' preview'} data-tiles={tiled || undefined} hidden={!ready}/>
          {!ready && <p role={problem?'alert':'status'}>{problem || 'Reading picture…'}</p>}
        </div>
        <div className="row between wrap">
          <span className="dim small cut">{card.name ? 'Selected · '+card.name : 'Example · The Signal'}</span>
          {ready && <span className="small">{ready.preview.width} × {ready.preview.height} {tiled?'tiles':'px'}{usesTime(host)?' · '+card.seconds+' s':''}</span>}
        </div>
        <div className="row wrap">
          <Button size="small" disabled={!draft.past.length || !!busy} onClick={()=>edit('undo')}><Undo2 size={14}/>Undo</Button>
          <Button size="small" disabled={!draft.next.length || !!busy} onClick={()=>edit('redo')}><Redo2 size={14}/>Redo</Button>
          <Button size="small" disabled={!!busy} onClick={()=>void keep()}>Save project</Button>
          <Button size="small" disabled={!ready || !!busy} onClick={()=>void send('library')}>Save picture to library</Button>
        </div>
        {warning && <p role="alert">{warning}</p>}
        {host==='blender' && <Blender art={ready}/>}
        {host==='slack' ? <Slack art={ready}/> : <div className="ph-guide stack">
          <h2>Open in {name}</h2>
          <p>{guide}</p>
          <p className="dim">{host!=='blender' && 'This browser can’t check whether '+name+' is installed. '}The download stays on your device until you open or share it.</p>
          {latest && <small>{latest}</small>}
        </div>}
        <details className="ph-next">
          <summary>Keep editing in the studio</summary>
          <p className="dim">Save a copy to your library and open another tool. Return here and choose the changed picture from your library.</p>
          <div className="row wrap">
            <Button size="small" disabled={!ready || !!busy} onClick={()=>void send('layers')}>Open in Layers</Button>
            <Button size="small" disabled={!ready || !!busy} onClick={()=>void send('image-editing')}>Open image editor</Button>
          </div>
        </details>
      </section>
      <fieldset className="panel stack ph-tools" disabled={!!busy}>
        <h2>Artwork</h2>
        <div className="row wrap">
          <MediaButton label="Choose picture" className="btn btn-soft" accept="image" onPick={([media])=>{
            if (!media) return;
            URL.revokeObjectURL(media.url);pick(media.blob,media.name);
          }}>Choose picture</MediaButton>
          {card.picture && <Button size="small" onClick={()=>edit({picture:undefined,name:undefined})}>Use example</Button>}
          <SelectLayer pick={pick}/>
        </div>
        <p className="small dim">Choose an image from your device, your library or an exported selection. One draft follows you between apps.</p>
        <Segments label="Format" value={card.shape} onChange={shape=>edit({shape})} options={[['wide','Wide'],['square','Square'],['tall','Tall']]}/>
        <Range label="Zoom" value={card.zoom} min={100} max={250} show={card.zoom+'%'} onChange={zoom=>edit({zoom})}/>
        <Field label="Caption"><input className="input" maxLength={72} value={card.title} placeholder="Leave empty for picture only" onChange={e=>edit({title:e.target.value})}/></Field>
        {card.title.trim() && <>
          <Segments label="Caption position" value={card.placement} onChange={placement=>edit({placement})}
            options={[['top','Top'],['middle','Middle'],['bottom','Bottom']]}/>
          <div className="row wrap ph-colours">
            <label><input type="color" value={card.ink} onChange={e=>edit({ink:e.target.value})}/>Letters</label>
            <label><input type="color" value={card.paper} onChange={e=>edit({paper:e.target.value})}/>Backing</label>
          </div>
        </>}
        {usesTime(host) && <Range label="Still duration" value={card.seconds} min={1} max={30} show={card.seconds+' s'} onChange={seconds=>edit({seconds})}/>}
        {tiled && <Range label="Tiles across" value={card.columns} min={16} max={96} step={8} onChange={columns=>edit({columns})}/>}
        {host==='minecraft' && <small className="dim">Block colours depend on your texture pack. Use a short caption for a clearer build.</small>}
        {host==='figma' && <small className="dim">Includes a local Figma plugin and separate images. Editable lettering uses Inter in Figma and may shift slightly.</small>}
        {host==='photoshop' && <small className="dim">If Photoshop asks to refresh text, choose Update.</small>}
        <Button tone="lime" size="big" disabled={!ready} busy={!!busy} onClick={()=>void send('file')}>
          <ArrowDownToLine size={16}/>{busy || action}
        </Button>
        <details><summary>Advanced</summary>
          {host==='minecraft' && <p>Save <code>studio.schem</code> in your WorldEdit schematics folder. Run <code>//schem load studio</code> and <code>//paste</code> in an empty area. Reverse with <code>//undo</code>.</p>}
          {host==='figma' && <p>Use <code>code.js</code> with a local Figma Design plugin. Remove the plugin from Development when finished.</p>}
          <p>Artwork and undo history are saved in this browser. Clearing this draft removes its local history for every destination. Downloads and library copies stay available.</p>
          <Button size="small" onClick={()=>{
            if(confirm('Clear this draft and its history across all apps?')) update({past:[],now:initial,next:[]});
          }}>Clear shared draft</Button>
        </details>
      </fieldset>
    </div>
    <details className="ph-notices"><summary>Module credits</summary>
      {[['OpenReel',openreel],['Figma plugin samples',figma],['Slack SDK',slack]].map(([project,notice])=><div key={project}><h3>{project}</h3><pre>{notice}</pre></div>)}
    </details>
  </div>;
}
