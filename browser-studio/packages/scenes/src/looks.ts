import type { WorldId } from './shader.ts';

/** Light and colour for a scene. Colours are linear light, 0 to 1 and above. */
export interface Mood { id: string; name: string; sky: string; haze: string; key: string; base: string; accent: string; /** Direction of the light: left/right, height, near/far. */ sun: [number, number, number]; night: number; fog: number }
export const MOODS: Mood[] = [
  { id: 'dusk', name: 'Blue dusk', sky: '#16305c', haze: '#7a7f98', key: '#ffa468', base: '#2a2f3a', accent: '#e8531e', sun: [-0.5, 0.16, 0.85], night: 0.3, fog: 1 },
  { id: 'golden', name: 'Golden hour', sky: '#3a6ea8', haze: '#f0a860', key: '#ffc060', base: '#c07a42', accent: '#2c4a7c', sun: [0.45, 0.2, 0.87], night: 0, fog: 1 },
  { id: 'neon', name: 'Neon night', sky: '#0b0820', haze: '#38155c', key: '#ff2e88', base: '#1b1830', accent: '#18d8ff', sun: [0.5, 0.5, -0.4], night: 0.9, fog: 1.3 },
  { id: 'lime', name: 'Signal lime', sky: '#07120a', haze: '#1b3a18', key: '#d1fe17', base: '#1a2418', accent: '#e8f4d8', sun: [0.55, 0.45, -0.5], night: 0.8, fog: 1.2 },
  { id: 'noon', name: 'Clear noon', sky: '#1f6ad0', haze: '#b4dcf4', key: '#fff2d8', base: '#7ca85a', accent: '#e23a2c', sun: [-0.45, 0.72, -0.5], night: 0, fog: 0.6 },
  { id: 'moon', name: 'Moonlight', sky: '#081228', haze: '#1c3a5e', key: '#a8ccff', base: '#243048', accent: '#c8d4e8', sun: [0.3, 0.42, 0.8], night: 1, fog: 1.1 },
  { id: 'rose', name: 'Rose haze', sky: '#7a5ab0', haze: '#f4a4b8', key: '#ffd0b0', base: '#c88a9a', accent: '#5a2c78', sun: [0.4, 0.26, 0.85], night: 0.1, fog: 1.2 },
  { id: 'ember', name: 'Ember', sky: '#280c0a', haze: '#a83414', key: '#ff7a28', base: '#3a1c14', accent: '#ffc83a', sun: [-0.4, 0.18, 0.9], night: 0.4, fog: 1.5 },
  { id: 'teal', name: 'Teal and orange', sky: '#0a3440', haze: '#4a8a8c', key: '#ffa050', base: '#28444a', accent: '#f07820', sun: [0.7, 0.34, -0.45], night: 0.2, fog: 1.1 },
  { id: 'violet', name: 'Ultraviolet', sky: '#120a38', haze: '#5a2ca8', key: '#c08cff', base: '#2a1c58', accent: '#ff5ab4', sun: [-0.6, 0.4, -0.5], night: 0.8, fog: 1.2 },
  { id: 'paper', name: 'Soft studio', sky: '#c8ccd4', haze: '#e4e0d8', key: '#fff4e4', base: '#d8d0c4', accent: '#e8542c', sun: [-0.55, 0.62, -0.55], night: 0, fog: 0.8 },
  { id: 'fog', name: 'Cold fog', sky: '#7c8c98', haze: '#aab6ba', key: '#e4ecec', base: '#46524e', accent: '#c83a28', sun: [0.2, 0.5, 0.8], night: 0, fog: 2.4 },
  { id: 'crimson', name: 'Crimson room', sky: '#1c0408', haze: '#58101c', key: '#ff3040', base: '#3c1418', accent: '#f4e4d0', sun: [0.6, 0.42, -0.5], night: 0.6, fog: 1.2 },
  { id: 'mono', name: 'Black and white', sky: '#30343a', haze: '#8c9094', key: '#ffffff', base: '#5a5c60', accent: '#d8dadc', sun: [-0.6, 0.4, 0.4], night: 0.2, fog: 1.2 },
  { id: 'forest', name: 'Deep green', sky: '#1c4434', haze: '#7ca884', key: '#ffe8a0', base: '#2c5434', accent: '#d8a02c', sun: [0.35, 0.5, 0.78], night: 0, fog: 1.4 },
  { id: 'candy', name: 'Candy pop', sky: '#ff6ab0', haze: '#ffb8d8', key: '#fff0a8', base: '#7ad8e8', accent: '#ff4a90', sun: [-0.5, 0.6, -0.6], night: 0, fog: 0.8 },
];
export interface Scene { world: WorldId; mood: string; /** 0 to 1. Changes the layout and small details. */ seed: number }

const number = (text: string) => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
const HINTS: [RegExp, WorldId[], string[]?][] = [
  [/cars?\b|road|truck|vehicle|driv|chase|grip|buckle/, ['car']], [/product|bottle|pack|unbox|fridge|billboard|ads?\b|commerc|perfume|button|gloss/, ['product']],
  [/sea\b|seaside|ocean|harbour|lighthouse|water|wave|surf|beach|pool|yacht|fish|splash|sail/, ['ocean']], [/city|street|neon|tokyo|urban|subway|graffiti|paparazzi|rain/, ['street'], ['neon', 'teal', 'violet', 'dusk', 'lime']],
  [/stage|dance|concert|music|rap|idol|moonwalk|spotlight|show/, ['stage'], ['violet', 'neon', 'crimson', 'lime']], [/space|earth|zero|star|planet|sci|alien|cosm/, ['planet'], ['moon', 'violet', 'ember', 'dusk']],
  [/forest|tree|garden|leaf|leaves|nature|bloom|moss|werewolf/, ['forest'], ['forest', 'fog', 'golden', 'moon']], [/mountain|snow|ice|powder|peak|cloud|aerial|helicopter|drone|landscape|fly/, ['peaks'], ['golden', 'dusk', 'rose', 'noon', 'moon']],
  [/portal|tunnel|laser|glitch|scan|cyber|hologram|corridor|x-ray|wireframe/, ['tunnel'], ['lime', 'neon', 'violet', 'teal']], [/pixel|block|game|toy|brick|tiny|plush|clay|3d/, ['blocks'], ['noon', 'candy', 'rose', 'golden']],
  [/melt|paint|ink|silk|liquid|smoke|powder|abstract|texture|marble|color|colour|light|film|burn|vintage|acid/, ['silk']], [/room|office|interior|sofa|cafe|library|horror|vampire|gallery|window/, ['room'], ['golden', 'crimson', 'teal', 'mono', 'moon']],
  [/portrait|face|beauty|makeup|hair|skin|eye|smile|selfie|head|shocked|tears|character|avatar|person|voice/, ['portrait']], [/fashion|editorial|suit|catwalk|luxury|statue|stone|temple|angel|renaissance/, ['temple', 'portrait'], ['paper', 'golden', 'mono', 'rose']],
  [/fire|flame|lava|volcano|explosion|ember/, ['dunes', 'temple'], ['ember', 'crimson']], [/desert|sand|sun|horizon|walk|reveal/, ['dunes'], ['golden', 'rose', 'ember', 'dusk']],
];
/** A hint has to begin a word, so “card” is not a car and “train” is not rain. */
const STARTS = HINTS.map(([rule, ...rest]) => [new RegExp(`\\b(?:${rule.source})`), ...rest] as const);
const ANY: WorldId[] = ['dunes', 'portrait', 'street', 'peaks', 'product', 'ocean', 'temple', 'car', 'room', 'signal', 'forest', 'stage', 'tunnel', 'planet', 'portrait', 'blocks', 'silk'];
const pick = <T,>(list: T[], n: number) => list[Math.floor(n * list.length) % list.length]!;
/** The same name always gives the same picture. `about` helps to choose one that fits. */
export function sceneFor(name: string, about = ''): Scene {
  const text = `${name} ${about}`.toLowerCase(); const found = STARTS.find(([rule]) => rule.test(text)); const n = number(name);
  return { world: pick(found?.[1] ?? ANY, number(`${name}/w`)), mood: pick(found?.[2] ?? MOODS.map((m) => m.id), number(`${name}/m`)), seed: n };
}
