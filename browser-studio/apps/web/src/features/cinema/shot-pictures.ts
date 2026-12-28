import type { GenerateRequest, MediaInput, ModelSpec, Project, Shot } from '@openhiggsfield/contracts';
import { asset, shotDrawing } from '@openhiggsfield/studio-core';
import { LIMIT } from '../../kit/media.ts';
import { flatten } from '../../kit/paint.ts';

function picture(blob: Blob, name: string): MediaInput {
  if (!blob.type.startsWith('image/') || blob.type === 'image/svg+xml') throw new Error('Choose a PNG or JPEG picture.');
  if (blob.size > LIMIT) throw new Error('Choose a picture under 100 MB.');
  return { blob, name };
}

/** Marks drawn on the shot's picture come first, then the 3D guide, then the people in the shot. A missing picture must never silently turn into a text-only job. */
export async function shotPictures(project: Project, shot: Shot, kind: 'image' | 'video', slots: ModelSpec['slots']): Promise<Pick<GenerateRequest, 'start' | 'references'>> {
  const drawing = shotDrawing(shot); const pictures: MediaInput[] = [];
  if (drawing?.send || (!shot.guideId && (drawing || (kind === 'video' && shot.imageId)))) {
    const own = await asset(shot.imageId); if (!own) throw new Error('The shot picture is missing.');
    pictures.push(drawing?.send ? { blob: await flatten(own, drawing.marks), name: 'marked.png' } : picture(own, shot.title));
  }
  if (shot.guideId) {
    const guide = await asset(shot.guideId); if (!guide) throw new Error('The guide is missing. Set it again or remove it.');
    if (!slots.start && !slots.references) throw new Error('This model cannot use a guide. Pick another model or remove the guide.');
    pictures.push(picture(guide, shot.title));
  }
  if (drawing?.send && !slots.start && !slots.references) throw new Error('This model cannot use a picture. Pick another model.');
  const useStart = Boolean(pictures.length) && (!slots.references || slots.start?.required || (kind === 'video' && !!slots.start));
  const start = useStart ? pictures.shift() : undefined; const refs = pictures;
  if (refs.length > (slots.references?.max ?? 0)) throw new Error('This model takes one picture. Remove the 3D guide or send the clean picture.');
  if (kind === 'image' && slots.references) {
    for (const c of project.characters) {
      if (refs.length >= slots.references.max) break;
      if (!shot.characterIds.includes(c.id)) continue;
      const blob = await asset(c.imageId); if (blob) refs.push(picture(blob, c.name));
    }
  }
  return { ...(start ? { start } : {}), ...(refs.length ? { references: refs } : {}) };
}
