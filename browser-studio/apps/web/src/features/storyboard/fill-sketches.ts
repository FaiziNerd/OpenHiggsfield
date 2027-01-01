import type { Shot } from '@openhiggsfield/contracts';
import type { Media } from '../../kit/media.ts';
import { toMedia } from '../../kit/media.ts';
import { sketch } from './takes.ts';
import type { StoryDraft } from './draft.ts';

export function emptyFrames(board: Pick<StoryDraft, 'shots' | 'images'>) {
  return board.shots.flatMap((shot, index) =>
    !board.images[shot.id] && shot.action.trim() ? [{ shot, index }] : []);
}

/** Fill only empty, described shots. Own all new URLs until the whole batch succeeds. */
export async function fillSketches(
  board: StoryDraft, signal: AbortSignal, progress: (shotNumber: number) => void,
  draw: (shot: Shot, look: string, aspect: string, variation: boolean) => Promise<Blob> = sketch,
): Promise<Record<string, Media>> {
  const filled: Record<string, Media> = {};
  try {
    for (const { shot, index } of emptyFrames(board)) {
      signal.throwIfAborted();
      progress(index + 1);
      const blob = await draw(shot, board.look, board.aspect, false);
      signal.throwIfAborted();
      filled[shot.id] = toMedia(blob, 'Sketch ' + (index + 1) + '.jpg');
    }
    signal.throwIfAborted();
    return { ...board.images, ...filled };
  } catch (error) {
    for (const file of Object.values(filled)) URL.revokeObjectURL(file.url);
    throw error;
  }
}
