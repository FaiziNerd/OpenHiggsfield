/** What the header menus and the footer show. */
import type { Scene } from '@openhiggsfield/scenes';
import { STUDIO_ART } from '../kit/fan.tsx';
import type { ModelSpec } from '@openhiggsfield/contracts';
import { STUDIOS } from '@openhiggsfield/catalog';
import { modelRoute } from '../kit/model-route.ts';
import { modelsOf } from '../kit/studio.ts';
export interface Link { name: string; href: string; about?: string; isNew?: boolean; scene?: string; art?: Partial<Scene> }
export const covers: Record<string, string> = {
  '#/ai/image': 'headshot', '#/ai/video': 'video-scene', '#/ai-influencer': 'older',
  '#/ai/video/edit': 'video-restyle', '#/generate': 'start-end',
  '#/image': 'headshot', '#/image-editing': 'relight', '#/character': 'character-sheet', '#/layers': 'packshots', '#/upscale': 'repair',
  '#/video': 'video-scene', '#/motion': 'motion-action-run', '#/effects': 'reel-sand-storm-1024', '#/video/recreate': 'video-face',
  '#/cinema': 'start-end', '#/studios/anime': 'app-comic-book', '#/studios/ads': 'product-shot',
  '#/studios/marketing': 'billboard', '#/studios/musical': 'soundscape', '#/studios/short-drama': 'genjutsu-couple-1024',
  '#/studios/shorts': 'ugc', '#/editor': 'storyboard-sheet'
};
export interface Menu { cards: Link[]; columns: { title: string; links: Link[] }[] }
const makers = (kind: 'image' | 'video', count: number): Link[] => { const seen = new Set<string>(); const out: ModelSpec[] = []; for (const m of modelsOf(kind)) { const key = m.maker || m.name; if (!seen.has(key)) { seen.add(key); out.push(m); } } return out.slice(0, count).map((m) => ({ name: m.name, about: m.maker, href: modelRoute(m) })); };
export const studioLinks: Link[] = [{ name: 'Cinema Studio', href: '#/cinema', about: 'Direct a film shot by shot', art: { world: 'signal', mood: 'dusk', seed: 0.31 } }, ...STUDIOS.map((s) => ({ name: s.name, href: `#/studios/${s.id}`, about: s.card, art: STUDIO_ART[s.id]! })), { name: 'Editing Room', href: '#/editor', about: 'Cut, sound, titles', scene: 'Editing room stage' }];
export const menus: Record<string, () => Menu> = {
  image: () => ({
    cards: [
      { name: 'Create Image', href: '#/ai/image' },
      { name: 'Edit Image', href: '#/image-editing' },
      { name: 'Elements', href: '#/character' },
      { name: 'AI Influencer', href: '#/ai-influencer' }
    ],
    columns: [
      { title: 'Features', links: [
        { name: 'Upscale', href: '#/upscale' },
        { name: 'Layers', href: '#/layers', about: 'Cut out or erase' },
        { name: 'Moodboards', href: '#/moodboard' },
        { name: 'Relight', href: '#/apps/relight' },
        { name: 'Outfit swap', href: '#/apps/outfit' },
        { name: 'Image tools', href: '#/image' },
        { name: 'All apps', href: '#/apps' }
      ] },
      { title: 'Models', links: makers('image', 9) }
    ]
  }),
  video: () => ({
    cards: [
      { name: 'Create Video', href: '#/ai/video' },
      { name: 'Edit Video', href: '#/ai/video/edit' },
      { name: 'Cinema Studio', href: '#/generate' },
      { name: 'Effects', href: '#/effects' }
    ],
    columns: [
      { title: 'Features', links: [
        { name: 'Camera Moves', href: '#/motion' },
        { name: 'Recreate', href: '#/ai/video/recreate' },
        { name: 'Anime Studio', href: '#/anime-studio' },
        { name: 'Editing Room', href: '#/editing-room' },
        { name: 'Reframe', href: '#/ai/video/reframe' },
        { name: 'Edit a moment', href: '#/editing-room?tool=moments' },
        { name: 'Motion Design', href: '#/motion-design' },
        { name: 'Storyboard Generator', href: '#/storyboard' },
        { name: 'Canvas', href: '#/canvas' },
        { name: 'Lip sync', href: '#/video/lip-sync' },
        { name: 'Talking photo', href: '#/apps/talking' },
        { name: 'Animate a photo', href: '#/apps/animate' },
        { name: 'Video tools', href: '#/video' }
      ] },
      { title: 'Models', links: makers('video', 9) }
    ]
  }),
  community: () => ({ cards: [], columns: [
    { title: 'Explore', links: [
      { name: 'Originals', href: '#/community/originals' },
      { name: 'Shots', href: '#/community/generations' },
      { name: 'Creators', href: '#/community/creators' },
      { name: 'Contests', href: '#/community/contests' }
    ] },
    { title: 'Your work', links: [
      { name: 'Projects', href: '#/community/projects' },
      { name: 'Saved', href: '#/community/saved' },
      { name: 'Live Canvas', href: '#/canvas/room' },
      { name: 'Profile', href: '#/profile' }
    ] }
  ] }),
  studios: () => ({ cards: studioLinks, columns: [{title:'Plan',links:[{name:'All studios',href:'#/studios'},{name:'Storyboard Generator',href:'#/storyboard'}]},{title:'Finish',links:[{name:'Motion Design',href:'#/motion-design'}]}] }),
  more: () => ({ cards: [], columns: [{ title: 'Your work', links: [{ name: 'Profile', href: '#/profile', about: 'Local name and recent projects' }, { name: 'Community', href: '#/community' }, { name: 'Projects', href: '#/community/projects', about: 'Find, share and remix films' }, { name: 'Library', href: '#/library', about: 'Everything you made' }, { name: 'Elements', href: '#/character', about: 'People, places, things' }, { name: 'Moodboards', href: '#/moodboard', about: 'Looks and colours' }] }, { title: 'Tools', links: [{ name:'Motion Design',href:'#/motion-design' },{ name:'Storyboard Generator',href:'#/storyboard' },{ name:'Marketing Studio',href:'#/studios/marketing' },{ name: 'Apps', href: '#/apps', about: 'Small tools' }, { name: 'Effects', href: '#/effects', about: 'One photo, one effect' }, { name: 'Canvas', href: '#/canvas', about: 'Building blocks' }, { name: 'Live Canvas', href: '#/canvas/room' }, { name: 'Upscale', href: '#/upscale', about: 'Free, in this browser' }] }, { title: 'Project', links: [{ name: 'GPU', href: '#/gpu', about: 'ComfyUI and Google Colab' }, { name: 'Sources', href: '#/sources', about: 'Keys and local models' }, { name: 'Studio tools', href: '#/todo', about: 'Setup and compatibility' }, { name: 'Languages', href: '#/languages', about: 'English, Español, العربية' }, { name: 'GitHub', href: 'https://github.com/imagine-art/OpenHiggsfield', about: 'Code and issues' }, { name: 'Discord', href: 'https://discord.gg/ETFn9MzWvG', about: 'Talk to the people building it' }] }] }),
};
