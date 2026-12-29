import { CircleUserRound, Folder, House, Sparkle, Users } from 'lucide-react';

export const dockLinks = [
  { id: 'home', name: 'Home', href: '#/', Icon: House },
  { id: 'community', name: 'Community', href: '#/community', Icon: Users },
  { id: 'start', name: 'Generate', href: '#/start/imagine', Icon: Sparkle },
  { id: 'library', name: 'Library', href: '#/gallery/all', Icon: Folder },
  { id: 'profile', name: 'Profile', href: '#/profile', Icon: CircleUserRound }
];

export function MobileDock({ current }: { current: string }) {
  return <nav className="mobile-dock" aria-label="Quick navigation">
    {dockLinks.map(({ id, href, name, Icon }) => <a key={id} href={href} aria-label={name}
      className={id === 'start' ? 'dock-create' : ''} aria-current={current === id ? 'page' : undefined}>
      <Icon size={id === 'start' ? 24 : 19} fill={id === 'profile' ? 'none' : 'currentColor'} />
      {id !== 'start' && <span>{name}</span>}
    </a>)}
  </nav>;
}
