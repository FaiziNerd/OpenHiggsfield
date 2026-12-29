import { strToU8, Zip, ZipPassThrough } from 'fflate';
import { toCsv } from '@openhiggsfield/studio-core';
import { ending, type Media } from '../../kit/media.ts';
import { storyProject } from './plan.ts';
import type { StoryDraft } from './draft.ts';

// Include current cast, pictures and audio only. Keep discarded takes, private
// browser IDs and temporary URLs out of files meant for collaborators.
export async function productionZip(board: StoryDraft) {
  const parts: Blob[] = [];
  const zip = new Zip((error, bytes) => {
    if (error) throw error;
    parts.push(new Blob([Uint8Array.from(bytes)]));
  });
  async function add(path: string, content: Blob | string) {
    const entry = new ZipPassThrough(path);
    zip.add(entry);
    if (typeof content === 'string') entry.push(strToU8(content), true);
    else {
      const reader = content.stream().getReader();
      try {
        while (true) {
          const {value, done} = await reader.read();
          if (done) break;
          entry.push(value);
        }
        entry.push(new Uint8Array(0), true);
      } finally { reader.releaseLock(); }
    }
    return path;
  }
  async function media(prefix: string, file?: Media) {
    if (!file) return;
    const type = file.blob.type.split(';')[0]!;
    const ext = type === 'image/gif' || type === 'image/avif' ? type.slice(6) :
      type === 'audio/x-wav' ? 'wav' : type === 'audio/ogg' ? 'ogg' : ending(type);
    return { path: await add(prefix + '.' + ext, file.blob), name: file.name, type };
  }
  async function audio(prefix: string, key: string) {
    const track = board.sounds[key];
    if (!track) return;
    const {file, ...mix} = track;
    return { ...mix, source: await media(prefix, file) };
  }
  const {title, look, aspect, mode, count, text} = board;
  const refs = [], shots = [];
  for (const [index, file] of board.refs.entries()) {
    refs.push({...await media('cast/reference-' + (index+1), file), guide:file.url === board.guideId});
  }
  for (const [index, shot] of board.shots.entries()) {
    const prefix = 'shots/' + (index+1);
    shots.push({
      title:shot.title, action:shot.action, framing:shot.framing, move:shot.move, speed:shot.speed,
      durationSec:shot.durationSec, still:await media(prefix, board.images[shot.id]),
      audio:await audio(prefix + '-audio', shot.id),
    });
  }
  const soundtrack = await audio('soundtrack','score');
  await add('script.txt',text);
  await add('shot-list.csv',toCsv(storyProject(title,aspect,look,board.shots,[])));
  await add('storyboard.json', JSON.stringify({title,look,aspect,mode,count,refs,shots,soundtrack}, null, 2));
  zip.end();
  return new Blob(parts, {type:'application/zip'});
}
