import { newProject, newShot } from '@openhiggsfield/studio-core';
import { to } from './router.ts';

export interface Film {
  id: string; title: string; cover: string; description: string; look: string;
  shots: readonly [string, string, string]; move: string;
}

/** Original planning exercises. Bundled clips are visual references only. */
export const FILMS: Film[] = [
  {
    id: 'after-the-storm', title: 'After the Storm', cover: 'reel-sand-storm-1024', move: 'arc-left',
    description: 'A traveller crosses the dunes looking for the source of a light that only appears at dusk.',
    look: 'Copper dunes, ochre silk, high desert light and fine film grain.',
    shots: ['A traveller in an ochre dress climbs a ridge above a sea of dunes.', 'Wind whips her scarf past the lens as a distant light flickers on.', 'She shields her eyes and the light resolves into a ship on the sand.']
  },
  {
    id: 'five-minutes', title: 'Five Minutes Late', cover: 'motion-action-run', move: 'tracking',
    description: 'The best man has the rings, a city to cross and five minutes left.',
    look: 'Bright autumn colours, high noon, a crisp black tuxedo and a slightly frantic pace.',
    shots: ['A man in a tuxedo checks the time at an empty tram stop.', 'He sprints down a tree-lined avenue, brushing yellow leaves from his jacket.', 'Two gold rings glint in his open palm as a door swings wide.']
  },
  {
    id: 'low-tide', title: 'Low Tide', cover: 'app-burning-sunset', move: 'dolly-out',
    description: 'A letter washes ashore at the very place it was written thirty years ago.',
    look: 'Hazy light, warm shadows and distant clouds against the evening sea.',
    shots: ['A lone figure waits on a darkening beach.', 'Foam rolls back from an old glass bottle on the sand.', 'Salt-stained hands unfold a letter and uncover a familiar signature.']
  },
  {
    id: 'two-strangers', title: 'Two Strangers', cover: 'genjutsu-couple-1024', move: 'dolly-in',
    description: 'Two people on the last train discover they have been drawing the same place.',
    look: 'Rain on glass, reflections in the city at night and soft backlight.',
    shots: ['The last two passengers sit opposite each other as streetlights flicker past.', 'Their sketchbooks slide to the floor when the train stops.', 'They hold the matching drawings side by side and smile.']
  }
];
function scene(film: Film, i: number) {
  return { action: film.shots[i]!, durationSec: i === 1 ? 5 : 3, move: i === 0 ? 'static' : i === 1 ? film.move : 'dolly-in' };
}
export function filmProject(film: Film) {
  return newProject({ title: film.title, look: film.look, shots: film.shots.map((_, i) => newShot({
    ...scene(film, i), title: ['Opening', 'Turn', 'Reveal'][i], framing: i === 0 ? 'wide' : i === 1 ? 'medium' : 'close-up'
  })) });
}
export function filmRoute(film: Film, index: number, target: 'video' | 'image') {
  const shot = scene(film, index);
  return to('ai/' + target, { prompt: shot.action + ' ' + film.look, aspect: '16:9',
    ...(target === 'video' ? { move: shot.move, duration: String(shot.durationSec) } : {}) });
}
