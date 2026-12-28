/**
 * Camera and film setup. Camera, lens, light and film stock wording comes from massless (MIT) in data/rig.ts; lens lengths,
 * apertures and part of the genres follow the cinema presets of openfield by VedSoni-dev (MIT), without the maker names.
 */
import { RIG } from './data/rig.ts';
import type { Option } from './types.ts';

const from = (list: readonly { id: string; name: string; note?: string; prompt: string }[]): Option[] => list.map(({ id, name, note, prompt }) => ({ id, name, prompt, ...(note ? { note } : {}) }));
const o = (id: string, name: string, note: string, prompt: string): Option => ({ id, name, note, prompt });

export const CAMERAS = [...from(RIG.camera), o('phone', 'Phone camera', 'Casual, everything sharp', 'shot on a phone, natural handheld framing, deep focus'), o('aerial', 'Aerial drone', 'High and smooth', 'aerial drone footage, high vantage point, smooth and level')];
export const LENSES = [...from(RIG.lens), o('swirl', 'Swirl portrait', 'Background turns around the subject', 'antique portrait lens, swirling background blur, soft edges'), o('split', 'Split focus', 'Near and far both sharp', 'split-focus shot, foreground face and distant background both sharp'), o('probe', 'Probe', 'Inside tiny places', 'long probe lens, extremely close, tiny things look huge')];
export const FOCALS = [
  o('8', '8 mm', 'Fisheye', '8mm fisheye, strongly curved edges'), o('14', '14 mm', 'Very wide', '14mm ultra-wide lens, stretched perspective'), o('24', '24 mm', 'Wide', '24mm wide lens, the place matters as much as the person'), o('35', '35 mm', 'Natural', '35mm lens, natural field of view'),
  o('50', '50 mm', 'Normal', '50mm normal lens, eye-level realism'), o('85', '85 mm', 'Portrait', '85mm portrait lens, flattering compression'), o('135', '135 mm', 'Long', '135mm telephoto, background pulled close'), o('200', '200 mm', 'Very long', '200mm telephoto, flattened distance'),
];
export const APERTURES = [
  o('1.4', 'f/1.4', 'Only the eyes sharp', 'f/1.4, very shallow depth of field'), o('2.8', 'f/2.8', 'Soft background', 'f/2.8, soft background'), o('4', 'f/4', 'Balanced', 'f/4, gentle separation from the background'), o('5.6', 'f/5.6', 'Mostly sharp', 'f/5.6, moderate depth of field'), o('11', 'f/11', 'All sharp', 'f/11, deep focus'), o('16', 'f/16', 'Sharp, starry lights', 'f/16, everything sharp, star-shaped highlights'),
];
export const LIGHTS = [...from(RIG.light), o('practicals', 'Lamps in frame', 'Lit by what you can see', 'lit only by lamps visible in the frame, warm pools of light'), o('window', 'Window light', 'Soft from one side', 'soft light from one large window, the other side falls into shadow'), o('topdown', 'From above', 'Eyes in shadow', 'single hard light from directly above, eyes in shadow'), o('backlit', 'Against the light', 'Glowing edges', 'strong light behind the subject, glowing edges, dark front'), o('crossed', 'Two soft sides', 'Even and gentle', 'two large soft lights from both sides, even and gentle')];
export const GENRES = [...from(RIG.genre).filter((g) => g.id !== 'none'), o('action', 'Action', 'Fast and physical', 'action film, fast physical movement, bold framing'), o('comedy', 'Comedy', 'Bright and light', 'comedy, bright even light, playful timing'), o('drama', 'Drama', 'Quiet and close', 'quiet drama, restrained acting, natural light')];
export const ERAS = [o('1920s', '1920s', 'Silent film', 'set in the 1920s, period clothes and streets'), o('1950s', '1950s', 'Studio colour', 'set in the 1950s, rich studio colour, tailored clothes'), o('1970s', '1970s', 'Warm and grainy', 'set in the 1970s, warm faded colour, wide collars'), o('1980s', '1980s', 'Neon and hair', 'set in the 1980s, neon signs, big hair, synthetic fabrics'), o('1990s', '1990s', 'Cool and flat', 'set in the 1990s, cool flat colour, loose clothes'), o('2000s', '2000s', 'Early digital', 'set in the early 2000s, early digital look'), o('today', 'Today', 'Now', 'set today'), o('future', 'Near future', 'Clean and strange', 'set in the near future, clean design, unfamiliar machines'), o('far', 'Far future', 'Other worlds', 'set in the far future on another world')];
export const TEMPOS = [o('still', 'Still', 'Long quiet holds', 'very slow, long still holds'), o('slow', 'Slow', 'Room to breathe', 'slow, unhurried movement'), o('steady', 'Steady', 'Normal pace', 'steady natural pace'), o('driving', 'Driving', 'Always moving', 'driving pace, constant motion'), o('frantic', 'Frantic', 'Fast and tense', 'frantic pace, quick restless motion'), o('slowmo', 'Slow motion', 'Time stretched', 'slow motion, every detail visible')];
export const STOCKS = from(RIG.stock);
export const FRAMING_SIZES = from(RIG.shot);
export const CAMERA_ANGLES = from(RIG.angle);

/** Colour palettes: four or five colours, dark to light. */
export const PALETTES: (Option & { colours: string[] })[] = (
  [
    ['night-drive', 'Night drive', ['#08090f', '#14213d', '#e0218a', '#ff7a3d', '#ffd9a0'], 'deep navy shadows, magenta and orange light'], ['dust', 'Dust and bone', ['#2a1c14', '#7a5236', '#c79a63', '#ead6b0'], 'dusty browns, bone white, no blue'],
    ['cold-coast', 'Cold coast', ['#0c1a20', '#29505c', '#7fa5ab', '#dfe9e6'], 'slate blue, sea grey, pale sky'], ['greenhouse', 'Greenhouse', ['#0c1f14', '#285c36', '#8fae4a', '#f0e7b4'], 'wet greens with soft yellow light'],
    ['rust-teal', 'Rust and teal', ['#0b2a2d', '#1f6f73', '#c4562a', '#f2b27a'], 'teal shadows, rust and skin tones'], ['milk', 'Milk and rose', ['#5b3a3f', '#c98b8b', '#f0cfc4', '#fbf3ea'], 'creamy whites, dusty rose'],
    ['one-red', 'One red thing', ['#0d0d0e', '#4a4c50', '#b9bcc0', '#d3122a'], 'grey world with a single red accent'], ['acid', 'Acid lime', ['#0a0b07', '#36402a', '#9aa83a', '#d1fe17'], 'black and grey-green with acid lime light'],
    ['velvet', 'Velvet', ['#14071f', '#48206b', '#a3479a', '#f3b7c4'], 'violet shadows, plum, soft pink highlights'], ['noon', 'Hard noon', ['#1c3f94', '#3b8fd9', '#f7d64a', '#fff7e0'], 'saturated blue sky, yellow sun, white walls'],
    ['ash', 'Ash', ['#111214', '#3b3d42', '#85888f', '#e3e4e6'], 'almost no colour, cool greys'], ['ember', 'Ember', ['#120503', '#5c1406', '#d8450f', '#ffb347'], 'black and firelight orange'],
  ] as [string, string, string[], string][]
).map(([id, name, colours, prompt]) => ({ id, name, colours, note: '', prompt: `colour palette: ${prompt}` }));

/** Everything a film setup can hold, by the names used in a project. */
export const SETUP = { camera: CAMERAS, lens: LENSES, focal: FOCALS, aperture: APERTURES, palette: PALETTES as Option[], lighting: LIGHTS, genre: GENRES, era: ERAS, tempo: TEMPOS };
export type SetupKey = keyof typeof SETUP;
export const setupOption = (key: SetupKey, id: string) => SETUP[key].find((option) => option.id === id);
