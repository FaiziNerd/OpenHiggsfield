/** Art shows one of our own photos on a card. Drawn builds a small 3D scene, for places that preview a real camera move or drawing. */
import { poseAt, REST } from '@openhiggsfield/catalog';
import { canDraw, drawScene, MOODS, sceneFor, type Scene } from '@openhiggsfield/scenes';
import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { photoFor } from './photos.ts';

const waiting: (() => boolean)[] = []; let running = false;
/** Draws a few cards per frame, so scrolling stays smooth. */
function next() { const until = performance.now() + 9; let tries = waiting.length; while (tries-- > 0 && performance.now() < until) { const job = waiting.shift()!; if (!job()) waiting.push(job); } if (waiting.length) requestAnimationFrame(next); else running = false; }
function queue(job: () => boolean) { waiting.push(job); if (!running) { running = true; requestAnimationFrame(next); } return () => { const at = waiting.indexOf(job); if (at >= 0) waiting.splice(at, 1); }; }
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface ArtProps { name: string; about?: string; scene?: Partial<Scene>; /** Camera move played on hover. */ move?: string; /** Always moving while on screen. */ live?: boolean; seconds?: number; className?: string; style?: CSSProperties }
/** A cover. It illustrates the card and is never shown as somebody's result. */
export function Art({ name, about, scene, photo, live, seconds = 6, className = '', style }: ArtProps & { /** A file in public/reel, without its ending. */ photo?: string | undefined }) {
  const file = photo ?? photoFor({ name, about, world: scene?.world });
  return <img alt="" aria-hidden loading="lazy" decoding="async" src={`./reel/${file}.avif`} className={`art photo ${live ? 'photo-live' : ''} ${className}`} style={{ '--seconds': `${seconds * 2}s`, ...style } as CSSProperties} />;
}
export function Drawn({ name, about, scene: part, move = 'dolly-in', live, seconds = 6, className = '', style }: ArtProps) {
  const ref = useRef<HTMLCanvasElement>(null); const { world, mood, seed } = part ?? {}; const scene = useMemo(() => { const base = sceneFor(name, about); return { world: world ?? base.world, mood: mood ?? base.mood, seed: seed ?? base.seed }; }, [name, about, world, mood, seed]);
  const colours = MOODS.find((m) => m.id === scene.mood);
  useEffect(() => {
    const canvas = ref.current; if (!canvas || !canDraw()) return; let cancel = () => {}; let frame = 0; let seen = false; let start = 0; let last = 0;
    const size = () => { const scale = Math.min(window.devicePixelRatio || 1, 1.5) * (live ? 0.8 : 1); const w = Math.min(1280, Math.round(canvas.clientWidth * scale)); const h = Math.round((w * canvas.clientHeight) / Math.max(1, canvas.clientWidth)); if (w > 0 && h > 0 && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; } return w > 0 && h > 0; };
    const still = () => { cancel(); cancel = queue(() => { if (!seen || !size()) return true; return drawScene(canvas, scene, { pose: REST, time: 0 }) !== 'later'; }); };
    const step = (now: number) => { frame = requestAnimationFrame(step); if (now - last < 32) return; last = now; start ||= now; const t = ((now - start) / 1000 / seconds) % 2; drawScene(canvas, scene, { pose: poseAt(move, live ? (t < 1 ? t : 2 - t) : t % 1, live ? 0.7 : 1), time: (now - start) / 1000 }); };
    const play = () => { if (!frame && !calm() && size()) { start = 0; frame = requestAnimationFrame(step); } }; const pause = () => { cancelAnimationFrame(frame); frame = 0; };
    const watch = new IntersectionObserver(([e]) => { seen = Boolean(e?.isIntersecting); if (seen) { still(); if (live) play(); } else pause(); }, { rootMargin: '160px' }); watch.observe(canvas);
    const resize = new ResizeObserver(() => { if (seen && !frame) still(); else if (frame) size(); }); resize.observe(canvas);
    const card = canvas.closest('a, button, .hover-play') ?? canvas; const enter = () => play(); const leave = () => { pause(); still(); };
    if (!live) { card.addEventListener('pointerenter', enter); card.addEventListener('pointerleave', leave); }
    return () => { watch.disconnect(); resize.disconnect(); pause(); cancel(); card.removeEventListener('pointerenter', enter); card.removeEventListener('pointerleave', leave); };
  }, [scene, move, live, seconds]);
  return <canvas ref={ref} aria-hidden className={`art ${className}`} style={{ background: `linear-gradient(170deg, ${colours?.sky ?? '#222'}, ${colours?.haze ?? '#444'} 60%, ${colours?.base ?? '#111'})`, ...style }} />;
}
