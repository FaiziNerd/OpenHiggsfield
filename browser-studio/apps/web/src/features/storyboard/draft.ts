import { createStore, get, set } from 'idb-keyval';
import type { Shot } from '@openhiggsfield/contracts';
import type { Media } from '../../kit/media.ts';
import type { DraftSound } from './sound.tsx';
import { plan } from './plan.ts';

export interface StoryDraft {
  text: string; title: string; look: string; mode: string; count: number; aspect: string;
  shots: Shot[]; refs: Media[]; guideId: string;
  images: Record<string, Media>; previous: Record<string, Media>; sounds: Record<string, DraftSound>;
}

const demo = 'A paper boat floats down a canal. A child runs alongside it. The current pulls the boat under a bridge. It emerges into the sunlight.';
function legacy<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem('openhiggsfield.storyboard.' + key);
    return value === null ? fallback : JSON.parse(value) ?? fallback;
  } catch { return fallback; }
}
export function initialStory(animatic: boolean): StoryDraft {
  return {
    text:legacy('brief', demo), title:legacy('title','Paper boat'),
    look:legacy('look','Soft summer light, warm film grain'), mode:legacy('mode','auto'),
    count:legacy('count',4), aspect:legacy('aspect','16:9'),
    shots:legacy('frames', animatic ? plan(demo, false, 4) : []),
    refs:[], guideId:'', images:{}, previous:{}, sounds:{}
  };
}

let storage: ReturnType<typeof createStore> | undefined;
const store = () => storage ??= createStore('openhiggsfield-storyboard', 'drafts');
export const saveStory = (value: StoryDraft) => set('current', value, store());
export function files(draft: StoryDraft) {
  return [...draft.refs, ...Object.values(draft.images), ...Object.values(draft.previous),
    ...Object.values(draft.sounds).map(track => track.file)];
}

// The saved Blobs are independent of the library. Object URLs, including
// the reference chosen as a guide, must be rebound for each browsing session.
export async function readStory() {
  const draft = await get<StoryDraft>('current', store());
  if (!draft) return;
  const guide = draft.refs.find(file => file.url === draft.guideId);
  const attached = new Set(files(draft));
  for (const file of attached) file.url = URL.createObjectURL(file.blob);
  draft.guideId = guide?.url ?? '';
  return draft;
}
