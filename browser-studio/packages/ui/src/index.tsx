/** Plain building blocks. They know nothing about models, projects or pages. */
import { Check, ChevronDown, LoaderCircle, Search as SearchIcon, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type Ref } from 'react';

type Tone = 'lime' | 'soft' | 'line' | 'plain' | 'white';
export function Button({ tone = 'soft', size, wide, busy, className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; size?: 'big' | 'small'; wide?: boolean; busy?: boolean; ref?: Ref<HTMLButtonElement> }) {
  return <button type="button" {...rest} disabled={rest.disabled || busy} aria-busy={busy || undefined} className={`btn btn-${tone} ${size ? `btn-${size}` : ''} ${wide ? 'btn-wide' : ''} ${className}`}>{busy && <Spinner />}{children}</button>;
}
export function LinkButton({ tone = 'soft', size, href, className = '', children }: { tone?: Tone; size?: 'big' | 'small'; href: string; className?: string; children: ReactNode }) {
  const out = /^https?:/.test(href); return <a href={href} className={`btn btn-${tone} ${size ? `btn-${size}` : ''} ${className}`} {...(out ? { target: '_blank', rel: 'noreferrer' } : {})}>{children}</a>;
}
export function IconButton({ label, className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) { return <button type="button" title={label} aria-label={label} {...rest} className={`icon-btn ${className}`}>{children}</button>; }
export const Spinner = ({ size = 15 }: { size?: number }) => <LoaderCircle size={size} className="spin" aria-hidden />;
export const Badge = ({ tone = '', children }: { tone?: '' | 'soft' | 'pink'; children: ReactNode }) => <span className={`badge ${tone ? `badge-${tone}` : ''}`}>{children}</span>;

/** Puts the cursor into the field marked `data-focus`. React's own autoFocus runs too early for dialogs. */
export function Dialog({ open, onClose, title, width = 560, children, plain }: { open: boolean; onClose: () => void; title: string; width?: number; children: ReactNode; plain?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null); const id = useId(); const opener = useRef<Element | null>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) { opener.current = document.activeElement; d.showModal(); d.querySelector<HTMLElement>('[data-focus]')?.focus(); } if (!open && d.open) d.close(); }, [open]);
  useEffect(() => { if (!open) return; const before = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = before; }; }, [open]);
  // React removes the dialog, so the browser cannot return focus to the control that opened it.
  useEffect(() => { if (!open) return; const from = opener.current; return () => { const now = document.activeElement; if ((!now || now === document.body) && from instanceof HTMLElement && from.isConnected) from.focus(); }; }, [open]);
  if (!open) return null;
  return (
    <dialog ref={ref} className="modal" style={{ '--width': `${width}px` } as CSSProperties} aria-labelledby={id} onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose(); } }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-head"><h2 id={id}>{title}</h2><IconButton label="Close" onClick={onClose}><X size={18} /></IconButton></div>
      {plain ? children : <div className="modal-body">{children}</div>}
    </dialog>
  );
}

/** A button that opens a small panel in the top layer, so nothing can cut it off. */
export function Pop({ label, className = 'chip', face, children, width, side = 'auto', disabled }: { label: string; className?: string; face: ReactNode; children: (close: () => void) => ReactNode; width?: number; side?: 'auto' | 'up' | 'down'; disabled?: boolean }) {
  const [open, setOpen] = useState(false); const button = useRef<HTMLButtonElement>(null); const panel = useRef<HTMLDivElement>(null);
  const place = () => {
    const b = button.current?.getBoundingClientRect(); const p = panel.current; if (!b || !p) return; const up = side === 'up' || (side === 'auto' && b.top > window.innerHeight - b.bottom);
    const w = p.offsetWidth; p.style.left = `${Math.max(8, Math.min(b.left, window.innerWidth - w - 8))}px`; if (up) { p.style.top = 'auto'; p.style.bottom = `${window.innerHeight - b.top + 6}px`; p.style.maxHeight = `${Math.max(140, b.top - 16)}px`; } else { p.style.bottom = 'auto'; p.style.top = `${b.bottom + 6}px`; p.style.maxHeight = `${Math.max(140, window.innerHeight - b.bottom - 16)}px`; }
  };
  useLayoutEffect(() => { if (!open) return; panel.current?.showPopover?.(); place(); });
  useEffect(() => {
    if (!open) return; const outside = (e: Event) => { const t = e.target as Node; if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false); }; const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); button.current?.focus(); } }; const moved = (e: Event) => { if (!panel.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', key, true); window.addEventListener('resize', place); document.addEventListener('scroll', moved, true);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', key, true); window.removeEventListener('resize', place); document.removeEventListener('scroll', moved, true); };
  }, [open]);
  return <><button ref={button} type="button" className={className} aria-label={label} title={label} aria-expanded={open} disabled={disabled} onClick={() => setOpen(!open)}>{face}</button>{open && <div ref={panel} popover="manual" className="pop" style={width ? { width } : undefined}>{children(() => { setOpen(false); button.current?.focus(); })}</div>}</>;
}
/** A chip that opens a list of values. */
export function Pick({ label, value, values, names, onChange, icon, className = 'chip' }: { label: string; value: string; values: readonly string[]; names?: Record<string, string>; onChange: (v: string) => void; icon?: ReactNode; className?: string }) {
  const name = (v: string) => names?.[v] ?? v;
  return <Pop label={`${label}: ${name(value)}`} className={className} width={values.some((v) => name(v).length > 18) ? 260 : 168} face={<>{icon}<span className="cut">{name(value) || label}</span><ChevronDown size={13} className="faint" /></>}>{(close) => <Choices label={label} close={close}><div className="label" style={{ padding: '6px 10px' }}>{label}</div>{values.map((v) => <button key={v} type="button" role="menuitemradio" aria-checked={v === value} className="menu-item" onClick={() => { onChange(v); close(); }}><span>{name(v)}</span>{v === value && <Check size={14} style={{ marginLeft: 'auto' }} />}</button>)}</Choices>}</Pop>;
}
/** Opens on the current value. Arrows move, Home and End jump, and Tab closes the list and carries on from its button. */
function Choices({ label, close, children }: { label: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null); const items = () => [...ref.current!.querySelectorAll<HTMLElement>('[role=menuitemradio]')];
  useEffect(() => { const all = items(); (all.find((el) => el.getAttribute('aria-checked') === 'true') ?? all[0])?.focus(); }, []);
  const move = (e: ReactKeyboardEvent) => {
    if (e.key === 'Tab') { close(); return; }
    const all = items(); const at = all.indexOf(document.activeElement as HTMLElement);
    const next = ({ ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, Home: 0, End: all.length - 1 } as Record<string, number>)[e.key]; if (next === undefined) return;
    e.preventDefault(); all[(next + all.length) % all.length]?.focus();
  };
  return <div ref={ref} role="menu" aria-label={label} onKeyDown={move}>{children}</div>;
}
export function MenuItem({ children, onClick, href, icon, end }: { children: ReactNode; onClick?: () => void; href?: string; icon?: ReactNode; end?: ReactNode }) { const inside = <>{icon}<span>{children}</span>{end && <span className="end">{end}</span>}</>; return href ? <a className="menu-item" href={href} onClick={onClick}>{inside}</a> : <button type="button" className="menu-item" onClick={onClick}>{inside}</button>; }

export function Segments<T extends string>({ value, options, onChange, label, look = 'seg' }: { value: T; options: readonly (readonly [T, ReactNode])[]; onChange: (v: T) => void; label: string; look?: 'seg' | 'tabs' | 'pills' }) {
  // Arrows only move focus. Some choices clear a result or start work, so Enter or Space confirms.
  const stop = Math.max(0, options.findIndex(([id]) => id === value));
  const move = (e: ReactKeyboardEvent, i: number) => {
    const by = document.documentElement.dir === 'rtl' ? -1 : 1; const next = ({ ArrowLeft: i - by, ArrowRight: i + by, Home: 0, End: options.length - 1 } as Record<string, number>)[e.key]; if (next === undefined) return;
    e.preventDefault(); (e.currentTarget.parentElement?.children[(next + options.length) % options.length] as HTMLElement | undefined)?.focus();
  };
  return <div className={look} role="tablist" aria-label={label}>{options.map(([id, name], i) => <button key={id} type="button" role="tab" aria-selected={id === value} tabIndex={i === stop ? 0 : -1} onKeyDown={(e) => move(e, i)} className={look === 'pills' ? 'pill' : undefined} onClick={() => onChange(id)}>{name}</button>)}</div>;
}
export function Switch({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) { return <button type="button" role="switch" aria-checked={on} aria-label={label} title={label} className="switch" onClick={() => onChange(!on)} />; }
export function Range({ label, value, min, max, step = 1, show, onChange }: { label: string; value: number; min: number; max: number; step?: number; show?: string; onChange: (v: number) => void }) { return <label className="range"><span className="row between"><span className="label">{label}</span><span className="small">{show ?? value}</span></span><input type="range" aria-label={label} value={value} min={min} max={max} step={step} style={{ '--at': `${((value - min) / (max - min || 1)) * 100}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))} /></label>; }
export function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="field"><span>{label}</span>{children}</label>; }
export function SearchBox({ value, onChange, label = 'Search', ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & { value: string; onChange: (v: string) => void; label?: string }) { return <label className="search"><SearchIcon size={15} /><input type="search" aria-label={label} placeholder={label} {...rest} value={value} onChange={(e) => onChange(e.target.value)} /></label>; }
/** Two pictures on top of each other with a line that can be dragged. */
export function Compare({ before, after, className = '' }: { before: ReactNode; after: ReactNode; className?: string }) { const [at, setAt] = useState(50); return <div className={`compare ${className}`} style={{ '--at': `${at}%` } as CSSProperties}>{before}<div className="over">{after}</div><div className="bar" /><input type="range" aria-label="Compare before and after" value={at} onChange={(e) => setAt(Number(e.target.value))} /></div>; }
export function Empty({ icon, title, children, action, page }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode; /** True when this is all there is on the page. */ page?: boolean }) { const Title = page ? 'h1' : 'h3'; return <div className="empty">{icon}<Title>{title}</Title>{children && <p>{children}</p>}{action}</div>; }

interface Toast { id: number; text: string; bad: boolean; href?: string; link?: string }
let toasts: Toast[] = []; let count = 0; const watchers = new Set<() => void>(); const tell = () => { for (const w of watchers) w(); };
const drop = (id: number) => { toasts = toasts.filter((t) => t.id !== id); tell(); };
export function toast(text: string, { bad = false, href, link }: { bad?: boolean; href?: string; link?: string } = {}) { const id = ++count; toasts = [...toasts.filter((t) => t.text !== text), { id, text, bad, ...(href ? { href } : {}), ...(link ? { link } : {}) }].slice(-4); tell(); setTimeout(() => drop(id), bad ? 12000 : 5000); }
export function Toasts() {
  const list = useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w); }, () => toasts); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = ref.current; if (!el?.showPopover) return; if (el.matches(':popover-open')) el.hidePopover(); if (list.length) el.showPopover(); }, [list]);
  return <div ref={ref} popover="manual" className="toasts" role="status">{list.map((t) => <div key={t.id} className={`toast ${t.bad ? 'bad' : ''}`}><span className="grow">{t.text}{t.href && <> <a href={t.href} style={{ textDecoration: 'underline' }}>{t.link ?? 'Open'}</a></>}</span><button type="button" aria-label="Dismiss" onClick={() => drop(t.id)}><X size={15} /></button></div>)}</div>;
}
