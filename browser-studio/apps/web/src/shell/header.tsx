import { Badge, IconButton } from '@openhiggsfield/ui';
import { sources } from '@openhiggsfield/studio-core';
import { ArrowUpRight, FolderOpen, Settings, Menu as MenuIcon, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FEATURES } from '../features.ts';
import { useLive } from '../kit/live.ts';
import { MakerMark } from '../kit/model-pick.tsx';
import { useRoute } from '../kit/router.ts';
import { Art } from '../kit/scene.tsx';
import { anySource, askForSource } from '../kit/studio.ts';
import { Logo } from './logo.tsx';
import { CreationMenu } from './creation-menu.tsx';
import { covers, menus } from './menus.ts';
import { SearchPanel } from './search.tsx';

const NAV: { id: string; name: string; href: string; menu?: string; isNew?: boolean }[] = [
  { id: 'home', name: 'Home', href: '#/' }, { id: 'image', name: 'Image', href: '#/ai/image', menu: 'image' }, { id: 'video', name: 'Video', href: '#/ai/video', menu: 'video' }, { id: 'audio', name: 'Audio', href: '#/audio' }, { id: 'mcp', name: 'MCP', href: '#/mcp' }, { id: 'agent', name: 'Agentic', href: '#/supercomputer' },
  { id: 'studios', name: 'Studios', href: '#/generate', menu: 'studios', isNew: true }, { id: 'gpu', name: 'GPU', href: '#/gpu' }, { id: 'community', name: 'Community', href: '#/community', menu: 'community' }, { id: 'contests', name: 'Contests', href: '#/community/contests' }, { id: 'arena', name: 'Arena', href: '#/arena' }, { id: 'learn', name: 'Learn', href: '#/academy' }, { id: 'more', name: 'More', href: '#/apps', menu: 'more' },
];
function MegaMenu({ id }: { id: string }) {
  const m = menus[id]!();
  if (id === 'image' || id === 'video') return <CreationMenu key={id} kind={id} menu={m} />;
  return <div className={`mega mega-${id}`}>{m.cards.length > 0 && <div className="mega-cards">{m.cards.map((c) => <a key={c.name} href={c.href} className="mega-card">{covers[c.href] ? <img className="art" src={'./reel/'+covers[c.href]+'.jpg'} alt="" /> : <Art name={c.scene ?? c.name} {...(c.art ? { scene: c.art } : {})} />}<strong>{c.name}{c.isNew && <Badge>New</Badge>}</strong><small>{c.about}</small></a>)}</div>}{m.columns.length > 0 && <div className="mega-columns">{m.columns.map((c) => <div key={c.title} className={c.title === 'Models' ? 'mega-models' : ''}><h3 className="label">{c.title}</h3><div>{c.links.map((l) => <a key={l.name + l.href} href={l.href} {...(l.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{c.title === 'Models' && <MakerMark name={l.about || l.name} size={30} />}<span><strong>{l.name}{l.href.startsWith('http') && <ArrowUpRight size={12} />}</strong><small>{l.about}</small></span></a>)}</div></div>)}</div>}</div>;
}
export function Header({ current }: { current: string }) {
  const [open, setOpen] = useState<string>(); const [mobile, setMobile] = useState(false); const [search, setSearch] = useState(false); const timer = useRef(0); const route = useRoute(); const on = useLive(sources); const box = useRef<HTMLElement>(null);
  useEffect(() => { clearTimeout(timer.current); setOpen(undefined); setMobile(false); }, [route]);
  useEffect(() => { const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); } if (e.key === 'Escape') {
      clearTimeout(timer.current);
      if (box.current?.querySelector('.mega')?.contains(document.activeElement)) box.current.querySelector<HTMLElement>('nav a[aria-expanded=true]')?.focus();
      setOpen(undefined);
      setMobile(false);
    } }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, []);
  const show = (id: string | undefined, wait: number) => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(id), wait); };
  return (
    <>
      <header className="top" ref={box} onPointerLeave={() => show(undefined, 160)}>
        <a href="#/" className="top-logo" aria-label="OpenHiggsfield home"><Logo /><strong className="only-small">OpenHiggsfield</strong></a>
        <nav aria-label="Main">{NAV.map((n) => <a key={n.id} href={n.href} aria-current={current === n.id ? 'page' : undefined} aria-expanded={n.menu ? open === n.menu : undefined} onClick={(e)=>{clearTimeout(timer.current);if(n.id!=='more')setOpen(undefined);if(n.id==='more'){e.preventDefault();clearTimeout(timer.current);setOpen('more');}}} onPointerEnter={(e) => { if (e.pointerType === 'mouse') show(n.menu, open ? 60 : 120); }} onKeyDown={(e) => { if (n.menu && e.key === 'ArrowDown') { e.preventDefault(); setOpen(n.menu); requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('.mega a')?.focus()); } }}>{n.name}{n.isNew && <Badge>New</Badge>}</a>)}<IconButton label="Search (⌘K)" onClick={() => setSearch(true)}><Search size={16} /></IconButton></nav>
        <div className="top-end"><IconButton label="Search" className="only-small mobile-search" onClick={() => setSearch(true)}><Search size={18} /></IconButton><a className="icon-btn not-small" href="#/sources" title="Sources" aria-label="Sources"><Settings size={16} /></a><a className="top-link top-soft not-small" title="Library" aria-label="Library" href="#/library"><FolderOpen size={14} /></a><a className="top-link top-soft top-price" href="#/pricing"><span style={{color:"#ff0054"}}>◆</span> Pricing</a>{anySource(on) ? <a className="btn btn-soft top-go" href="#/sources"><i className="dot" />Sources</a> : <button type="button" className="btn btn-lime top-go" onClick={() => askForSource()}>Get started</button>}<IconButton label={mobile ? 'Close menu' : 'Menu'} className="only-small" aria-expanded={mobile} onClick={() => setMobile(!mobile)}>{mobile ? <X size={20} /> : <MenuIcon size={20} />}</IconButton></div>
        {open && <div className="mega-wrap" onClick={e => {
          if ((e.target as HTMLElement).closest('a')) { clearTimeout(timer.current); setOpen(undefined); }
        }} onPointerEnter={() => clearTimeout(timer.current)}><MegaMenu id={open} /></div>}
      </header>
      {open && <div className="mega-shade" onClick={() => setOpen(undefined)} />}
      {mobile && <nav className="drawer" aria-label="Menu">
        <button className="btn btn-soft" onClick={() => { setMobile(false); setSearch(true); }}><Search size={16}/>Search all tools</button>
        <div className="drawer-tools">{[['Image','ai/image','headshot'],['Video','ai/video','motion-action-run'],['Edit image','image-editing','relight'],['AI Influencer','ai-influencer','older']].map(([name,href,cover]) =>
          <a href={'#/' + href} key={name}><img src={'./reel/'+cover+'.jpg'} alt=""/><span>{name}</span></a>)}</div>
        {[...NAV.filter(n=>!['more','image','video'].includes(n.id)), { id:'studio-list',name:'All studios',href:'#/studios' },
          ...FEATURES.filter(f=>!f.hidden && !['image-editing','influencer','cinema'].includes(f.id) && !NAV.some(n=>n.id===f.id)).map(f=>({id:f.id,name:f.name,href:'#/'+f.id}))]
          .map(n => <a key={n.id} href={n.href} aria-current={current === n.id ? 'page' : undefined} onClick={() => setMobile(false)}>{n.name}</a>)}
      </nav>}
      <SearchPanel open={search} onClose={() => setSearch(false)} />
    </>
  );
}
