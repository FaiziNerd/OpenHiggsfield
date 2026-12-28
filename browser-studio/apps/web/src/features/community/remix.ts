import type { Project } from '@openhiggsfield/contracts';
import { newProject, newShot, normalizeProject } from '@openhiggsfield/studio-core';
import { to } from '../../kit/router.ts';

// Only publish the storyboard fields shown to the sender. Apply the same allowlist
// to incoming links so they cannot reference media from the recipient's library.
function storyboard(source: Project) {
  const cast = new Map(source.characters.map((person, i) => [person.id, 'char_' + i]));
  return {
    version: 1, title: source.title, aspect: source.aspect, look: source.look, setup: source.setup,
    characters: source.characters.map(({ name, description, wardrobe }, i) => ({
      id: 'char_' + i, name, description, wardrobe
    })),
    shots: source.shots.map(({ title, durationSec, framing, move, speed, action, characterIds }) => ({
      title, durationSec, framing, move, speed, action,
      characterIds: characterIds.flatMap(id => cast.get(id) ?? [])
    }))
  };
}

const MAX_LINK = 16_000;
export function remixLink(project: Project, address: string) {
  const url = new URL(address);
  url.search = '';
  url.hash = to('community', { remix: JSON.stringify(storyboard(normalizeProject(project))) });
  if (url.href.length > MAX_LINK) throw Error('This storyboard is too long for a link. Download the project file instead.');
  return url.href;
}

export function readRemix(value: string): Project {
  if (value.length > MAX_LINK) throw Error('This remix link is too long.');
  const clean = storyboard(normalizeProject(JSON.parse(value)));
  return newProject({ ...clean, version: 1, shots: clean.shots.map(shot => newShot(shot)) });
}
