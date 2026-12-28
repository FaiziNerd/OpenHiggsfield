/** Shapes of the preset data. The data files hold no logic. */
export interface MoveData { id: string; name: string; group: string; prompt: string }
export interface EffectData { id: string; name: string; needs: string; about: string; category: string; input: string; prompt: string; /** Label of the extra text the prompt needs, as {text}. */ asks?: string }
export interface StyleData { id: string; name: string; category: string; about: string; prompt: string }

/** Where the camera is, as changes from its resting place. Distances are fractions of the distance to the subject, angles are degrees. */
export interface Pose { forward: number; side: number; up: number; orbit: number; lift: number; pan: number; tilt: number; roll: number; /** 1 is the normal lens, below 1 is closer. */ zoom: number; /** 0 is on the subject, 1 is on the background. */ focus: number }
export const REST: Pose = { forward: 0, side: 0, up: 0, orbit: 0, lift: 0, pan: 0, tilt: 0, roll: 0, zoom: 1, focus: 0 };
export interface Path { ease?: 'smooth' | 'linear' | 'snap' | 'out'; seconds?: number; shake?: number; keys: Partial<Pose>[] }

/** What goes into one app: media, text, or a pick from a list. `{id}` in the prompt is replaced by the answer. */
export interface AppInput { id: string; label: string; type: 'image' | 'images' | 'video' | 'audio' | 'text' | 'choice'; hint?: string; options?: string[]; initial?: string; optional?: boolean }
export interface AppData { id: string; name: string; about: string; group: string; output: 'image' | 'video' | 'audio'; inputs: AppInput[]; prompt: string; aspect?: string; seconds?: string; scene?: string }
export interface Option { id: string; name: string; note?: string; prompt: string }
/** A guided studio: a few questions become a storyboard with shots that are ready to generate. */
export interface Beat { title: string; seconds: number; framing: 'wide' | 'medium' | 'close-up' | 'insert'; move: string; action: string }
export interface StudioData { id: string; name: string; title: [string, string]; about: string; card: string; group: string; accent: string; glow: string; aspect: string; look: string; inputs: AppInput[]; formats: { id: string; name: string; about: string; beats: Beat[] }[] }
