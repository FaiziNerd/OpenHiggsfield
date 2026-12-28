import { useEffect, useState, useSyncExternalStore } from 'react';
import { assetLink, type Live } from '@openhiggsfield/studio-core';
export const useLive = <T,>(value: Live<T>): T => useSyncExternalStore(value.subscribe, value.get, value.get);
/** A link to a saved file, or undefined while it is read. */
export function useAsset(id: string | undefined) { const [link, setLink] = useState<{ id: string; url: string }>(); useEffect(() => { let here = true; if (id) void assetLink(id).then((url) => { if (here && url) setLink({ id, url }); }); return () => { here = false; }; }, [id]); return link && link.id === id ? link.url : undefined; }
/** Remembers a small choice in this browser. */
export function useKept<T>(key: string, first: T): [T, (v: T | ((now: T) => T)) => void] {
  const name = `openhiggsfield.${key}`; const [value, setValue] = useState<T>(() => { try { const saved = localStorage.getItem(name); return saved === null ? first : (JSON.parse(saved) as T); } catch { return first; } });
  return [value, (next) => setValue((now) => { const v = typeof next === 'function' ? (next as (n: T) => T)(now) : next; try { localStorage.setItem(name, JSON.stringify(v)); } catch { /* Not remembered, still works. */ } return v; })];
}
