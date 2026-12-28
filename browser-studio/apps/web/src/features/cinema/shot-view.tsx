import type { Shot } from '@openhiggsfield/contracts';
import { moveId, poseAt } from '@openhiggsfield/catalog';
import { previewSize, shotDrawing } from '@openhiggsfield/studio-core';
import { paint } from '../../kit/paint.ts';
import { useEffect, useRef, useState } from 'react';
import { useAsset } from '../../kit/live.ts';
import { Art } from '../../kit/scene.tsx';

const SIZE = { wide: 'dunes walk horizon', medium: 'person portrait jacket', 'close-up': 'face portrait eye', insert: 'product object close' };
/** What a shot shows right now: its clip, its picture, or a drawn stand-in. `t` moves the camera from 0 to 1. */
export function ShotView({ shot, t, className = '', guides = false }: { shot: Shot; t?: number; className?: string; guides?: boolean }) {
  const image = useAsset(shot.imageId ?? shot.guideId); const video = useAsset(shot.videoId); const film = useRef<HTMLVideoElement>(null);
  useEffect(() => { const v = film.current; if (!v || t === undefined || !Number.isFinite(v.duration)) return; const want = t * Math.min(shot.durationSec, v.duration); if (Math.abs(v.currentTime - want) > 0.25) v.currentTime = want; if (v.paused) void v.play().catch(() => {}); }, [t, shot.durationSec, video]);
  const [ratio, setRatio] = useState(1); const drawing = guides && t === undefined ? shotDrawing(shot) : undefined;
  if (video) return <video ref={film} className={`shot-media ${className}`} src={video} muted playsInline loop={t === undefined} />;
  if (image) { const p = t === undefined ? undefined : poseAt(moveId(shot.move), t, shot.speed); const zoom = p ? Math.max(1.06, (1.12 + Math.max(-0.05, p.forward) * 0.7) / p.zoom) : 1; return <span className={`shot-media shot-still ${className}`}><img src={image} alt="" onLoad={guides ? (e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight) : undefined} style={p ? { transform: `scale(${zoom}) translate(${Math.max(-4, Math.min(4, -p.side * 12 - p.orbit * 0.12 - p.pan * 0.4))}%, ${Math.max(-4, Math.min(4, p.up * 12 + p.lift * 0.1 + p.tilt * 0.4))}%) rotate(${p.roll * 0.6}deg)` } : undefined} />{drawing?.send && <canvas aria-hidden {...previewSize(ratio)} ref={(c) => {
    if (c) { const g = c.getContext('2d')!; g.clearRect(0, 0, c.width, c.height); paint(g, drawing.marks); }
  }} />}</span>; }
  return <span className={`shot-media shot-draft ${className}`}><Art name={shot.id} about={SIZE[shot.framing]} move={moveId(shot.move)} {...(t !== undefined ? { live: true, seconds: shot.durationSec } : {})} /><em>Stand-in</em></span>;
}
