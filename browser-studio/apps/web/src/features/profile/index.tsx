import { useState } from 'react';
import { ArrowUpRight, ChevronRight, Film, Heart, Images, Languages, Network, PanelsTopLeft, Settings, Users } from 'lucide-react';
import { creations } from '@openhiggsfield/studio-core';
import { Button, Field, LinkButton, toast } from '@openhiggsfield/ui';
import { useKept, useLive } from '../../kit/live.ts';
import { useWork } from '../../kit/work.ts';
import './profile.css';

const actions = [
  { title: 'Live Canvas', about: 'Start or join a shared graph', href: '#/canvas/room', Icon: Users },
  { title: 'Sources', about: 'Models and connections', href: '#/sources', Icon: Settings },
  { title: 'Languages', about: 'Choose an interface language', href: '#/languages', Icon: Languages }
];

export default function Profile() {
  const [name, saveName] = useKept('profile.name', '');
  const [draft, type] = useState(name);
  const items = useLive(creations.items);
  const work = useWork();
  const counts = [
    { name: 'Library', count: items.filter(c => c.status === 'done' && !!c.assetId).length, href: '#/gallery/all', Icon: Images },
    { name: 'Favourites', count: items.filter(c => c.favourite).length, href: '#/gallery/all?show=favourites', Icon: Heart },
    { name: 'Projects', count: work.length, href: '#/community/projects', Icon: PanelsTopLeft }
  ];
  return <div className="page profile-page">
    <section className="profile-intro">
      <div className="profile-monogram" aria-hidden>{Array.from(name || 'G')[0]!.toUpperCase()}</div>
      <div><h1>{name || 'Guest'}</h1><p className="dim">Local profile · This browser</p></div>
    </section>
    <nav className="profile-stats" aria-label="Your work">
      {counts.map(({ name, count, href, Icon }) => <a href={href} key={name}><Icon size={17} /><strong>{count}</strong><span>{name}</span></a>)}
    </nav>
    <form className="panel profile-form" onSubmit={e => {
      e.preventDefault();
      saveName(draft.trim());
      type(draft.trim());
      toast(draft.trim() ? 'Display name saved' : 'Guest name restored');
    }}>
      <Field label="Display name">
        <input className="input" maxLength={28} value={draft} placeholder="Guest" onChange={e => type(e.target.value)} />
      </Field>
      <Button tone="lime" type="submit" disabled={draft.trim() === name}>Save</Button>
      <p className="small dim">Live Canvas suggests this name when you enter a room. Change or clear it before joining.</p>
    </form>
    <div className="profile-columns">
      <section><h2>Recent projects</h2>
        {work.length === 0 ? <div className="profile-empty"><Film size={22} /><p>Your films, edits and canvases will appear here.</p>
          <LinkButton href="#/canvas" size="small" tone="white">Start a canvas <ArrowUpRight size={14} /></LinkButton></div> :
          work.slice(0, 5).map(item => <a className="profile-link" key={item.href} href={item.href}>
            {item.kind === 'Canvas' ? <Network size={19} /> : <Film size={19} />}
            <span><strong>{item.name}</strong><small>{item.kind} · {item.about}</small></span><ChevronRight size={15} />
          </a>)}
      </section>
      <section><h2>Workspace</h2>
        {actions.map(({ title, about, href, Icon }) => <a key={href} href={href} className="profile-link">
          <Icon size={19} /><span><strong>{title}</strong><small>{about}</small></span><ChevronRight size={15} />
        </a>)}
      </section>
    </div>
    <p className="dim small">This profile stays in this browser. Export projects before clearing site data.</p>
  </div>;
}
