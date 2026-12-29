import { toast } from '@openhiggsfield/ui';
import { useEffect } from 'react';
import type { Draft, DraftOptions } from './draft.ts';
import { fromCreation } from './media.ts';

/** Model-specific choices settle against the catalogue before display, as in the settings menu. */
export function linkedSettings(query: URLSearchParams): DraftOptions['initial'] {
  const initial: DraftOptions['initial'] = {};
  const seed = query.get('seed');
  if (seed && /^\d{1,9}$/.test(seed)) initial.seed = seed;
  for (const key of ['aspect', 'duration', 'resolution'] as const) {
    const value = query.get(key);
    if (value) initial[key] = value;
  }
  return initial;
}

/** Deep links use local creation IDs only. Never fetch URLs from the address bar. */
export function useLinkedInput(query: URLSearchParams, draft: Draft, keys: readonly ('ref' | 'start' | 'end' | 'video')[]) {
  useEffect(() => {
    let active = true;
    const urls: string[] = [];
    for (const key of keys) {
      const id = query.get(key);
      if (!id) continue;
      void fromCreation(id).then((media) => {
        if (!active) { if (media) URL.revokeObjectURL(media.url); return; }
        if (!media || media.kind !== (key === 'video' ? 'video' : 'image')) {
          if (media) URL.revokeObjectURL(media.url);
          toast('This file is missing or incompatible. Choose another from Library.', { bad: true });
        } else {
          urls.push(media.url);
          if (key === 'ref') draft.setReferences([media]);
          else draft.setSlot(key, media);
        }
      }).catch((error) => { if (active) toast((error as Error).message, { bad: true }); });
    }
    return () => { active = false; for (const url of urls) URL.revokeObjectURL(url); };
  }, [query]);
}
