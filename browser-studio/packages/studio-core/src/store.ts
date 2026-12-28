/** The smallest possible live value. React reads it through useSyncExternalStore. */
export interface Live<T> { get(): T; set(next: T | ((now: T) => T)): void; subscribe(listener: () => void): () => void }
export function live<T>(value: T): Live<T> {
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next) { const result = typeof next === 'function' ? (next as (now: T) => T)(value) : next; if (Object.is(result, value)) return; value = result; for (const listener of [...listeners]) listener(); },
    subscribe(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
  };
}
export const newId = (prefix: string) => `${prefix}_${crypto.randomUUID().slice(0, 13)}`;
