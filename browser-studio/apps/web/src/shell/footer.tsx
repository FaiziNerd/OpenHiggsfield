import { Logo } from './logo.tsx';
const REPO = 'https://github.com/imagine-art/OpenHiggsfield';
const COLUMNS: [string, [string, string][]][] = [
  ['Create', [['Image', '#/image'], ['Edit image', '#/image-editing'], ['AI Influencer', '#/ai-influencer'], ['Video', '#/video'], ['Audio', '#/audio'], ['Camera Moves', '#/motion'], ['Motion Design','#/motion-design'], ['Storyboard Generator','#/storyboard'], ['Effects', '#/effects'], ['Apps', '#/apps']]],
  ['Studios', [['Cinema Studio', '#/cinema'], ['Anime Studio', '#/studios/anime'], ['Short Drama', '#/studios/short-drama'], ['Ads Studio', '#/studios/ads'], ['Marketing Studio', '#/studios/marketing'], ['All studios', '#/studios']]],
  ['Work', [['Canvas', '#/canvas'], ['Editing Room', '#/editor'], ['Agent', '#/agent'], ['Elements', '#/character'], ['Moodboards', '#/moodboard'], ['Library', '#/library']]],
  ['Explore', [['GPU', '#/gpu'], ['Community', '#/community'], ['Arena', '#/arena'], ['Contests', '#/contests'], ['Learn', '#/learn'], ['Pricing', '#/pricing'], ['MCP', '#/mcp']]],
  ['Project', [['GitHub', REPO], ['Discord', 'https://discord.gg/ETFn9MzWvG'], ['Languages', '#/languages'], ['Studio tools', '#/todo'], ['Where the code comes from', `${REPO}/blob/main/docs/sources.md`], ['Licence: Apache 2.0', `${REPO}/blob/main/LICENSE`]]],
];
export function Footer() {
  return <footer className="foot"><div className="foot-lime"><h2 className="display">The whole film studio.<br />Open to everyone.</h2><div className="foot-columns">{COLUMNS.map(([title, links]) => <div key={title}><h3>{title}</h3>{links.map(([name, href]) => <a key={name} href={href} {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{name}</a>)}</div>)}</div></div><div className="foot-bar"><span className="row"><Logo size={20} />OpenHiggsfield</span><span>Built in the open by ImagineArt and contributors.</span><a href="./third-party-notices.txt">Third-party notices</a></div></footer>;
}
