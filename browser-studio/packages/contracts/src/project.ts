/**
 * The storyboard project. Shot, project and character shapes started as asjad3's pull request 1 to
 * imagine-art/OpenHiggsfield and keep the same file version, so its project files still open.
 */
export const FRAMINGS = ['wide', 'medium', 'close-up', 'insert'] as const;
export type Framing = (typeof FRAMINGS)[number];

export interface Character { id: string; name: string; description: string; wardrobe: string; imageId?: string }

export type StageKind = 'person' | 'box' | 'wall' | 'car' | 'tree' | 'table' | 'chair';
export type Stance = 'stand' | 'walk' | 'sit' | 'point' | 'lie';
export interface StageItem { kind: StageKind; pose: Stance; x: number; z: number; turn: number; scale: number }
export interface StageCamera { x: number; z: number; height: number; yaw: number; pitch: number; roll: number; lens: number }
export interface Blocking {
  items: StageItem[];
  start: StageCamera;
  end: StageCamera;
  preset?: { move: string; strength: number; base: StageCamera };
}

export interface Shot {
  id: string;
  title: string;
  durationSec: number;
  framing: Framing;
  /** Id of a camera move in the catalog. */
  move: string;
  /** How far the camera travels, 0.25 (subtle) to 2 (fast). */
  speed: number;
  action: string;
  characterIds: string[];
  /** Ids of files in the asset store. */
  imageId?: string;
  videoId?: string;
  /** A snapshot used for generation, independent of the finished picture. */
  guideId?: string;
  blocking?: Blocking;
  /** Data owned by one tool, keyed by the tool's id. */
  extras: Record<string, unknown>;
}

export interface Look {
  /** Ids from the catalog. Empty means "let the model decide". */
  camera: string; lens: string; focal: string; aperture: string; palette: string; lighting: string; genre: string; era: string; tempo: string;
}

export interface Project {
  version: 1;
  id: string;
  title: string;
  /** Light, colour and mood shared by every shot, in words. */
  look: string;
  setup: Look;
  aspect: string;
  characters: Character[];
  shots: Shot[];
  updatedAt: number;
  extras: Record<string, unknown>;
}
