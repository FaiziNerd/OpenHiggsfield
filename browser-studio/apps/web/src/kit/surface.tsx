import { picturePoint, type Point } from '@openhiggsfield/studio-core';
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import './surface.css';

interface Props {
  width: number; height: number; label: string; disabled?: boolean; trail?: boolean;
  render: (g: CanvasRenderingContext2D, points: Point[]) => void;
  commit: (points: Point[]) => void;
}
export const surfaceHelp = 'Arrow keys move the cursor. Shift moves faster. Press Space to start and finish.';
/** One gesture at a time. Keyboard and pointer previews use the same picture coordinates. */
export function Surface({ width, height, label, trail, disabled, render, commit }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null); const active = useRef<number | 'keys' | null>(null);
  const [keyboard, setKeyboard] = useState(true);
  const [cursor, setCursor] = useState({ x: 0.5, y: 0.5 }); const [path, setPath] = useState<Point[]>([]);
  useLayoutEffect(() => {
    const g = canvas.current!.getContext('2d')!; g.clearRect(0, 0, width, height); render(g, path);
  }, [width, height, render, path]);
  const cancel = () => { active.current = null; setPath([]); };
  const extend = (p: Point) => {
    const last = path.at(-1); if (!last || p.x === last.x && p.y === last.y) return path;
    return trail ? [...path, p] : [path[0]!, p];
  };
  const pointer = (e: PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    const c = e.currentTarget; const p = picturePoint(e.clientX, e.clientY, c.getBoundingClientRect());
    if (e.type === 'pointerdown') {
      if (active.current !== null || e.button !== 0) return;
      setKeyboard(false); c.focus({ preventScroll: true }); c.setPointerCapture(e.pointerId); active.current = e.pointerId; setCursor(p); setPath([p]);
    } else if (active.current === e.pointerId) {
      if (e.type === 'pointermove') setPath(extend(p));
      else { if (e.type === 'pointerup') { setCursor(p); commit(extend(p)); } cancel(); }
    }
  };
  const key = (e: KeyboardEvent) => {
    if (disabled || typeof active.current === 'number') return;
    setKeyboard(true); const step = e.shiftKey ? 0.05 : 0.005;
    const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
    const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
    if (dx || dy) {
      const p = { x: Math.min(1, Math.max(0, cursor.x + dx)), y: Math.min(1, Math.max(0, cursor.y + dy)) };
      setCursor(p); if (active.current) setPath(extend(p));
    } else if (e.key === ' ' || e.key === 'Enter') {
      if (!e.repeat) { if (active.current) { commit(path); cancel(); } else { active.current = 'keys'; setPath([cursor]); } }
    } else if (e.key === 'Escape' && active.current) cancel();
    else return;
    e.preventDefault(); e.stopPropagation();
  };
  return <><canvas ref={canvas} className="paint-surface" data-keyboard={keyboard} width={width} height={height} role="application" aria-label={`${label}. ${surfaceHelp}`} tabIndex={disabled ? -1 : 0} onKeyDown={key} onBlur={() => { setKeyboard(true); cancel(); }} onPointerDown={pointer} onPointerMove={pointer} onPointerUp={pointer} onPointerCancel={pointer} onLostPointerCapture={pointer} />
    <i className="paint-cursor" aria-hidden style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }} /></>;
}
