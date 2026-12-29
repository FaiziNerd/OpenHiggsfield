import { promisifyRequest, type UseStore } from 'idb-keyval';

/** One saved draft that several tabs may have open. A tab only writes over the copy it has seen. */
export interface SharedDraft<T> {
  load(): Promise<T | undefined>;
  /** False when another tab saved first. Followers have then been given that newer copy. */
  save(value: T): Promise<boolean>;
  /** Calls back with copies saved by other tabs, until the returned function is called. */
  follow(show: (value: T) => void): () => void;
}

export function sharedDraft<T>(open: () => UseStore, name: string, key: string): SharedDraft<T> {
  // The draft keeps its place and shape, so books saved before revisions existed still open.
  const mark = key + '.revision';
  const followers = new Set<(value: T) => void>();
  let channel: BroadcastChannel | undefined;
  let seen: string | undefined;
  let shown: T | undefined;

  async function load() {
    const [value, latest] = await open()('readonly', store => Promise.all([
      promisifyRequest<T | undefined>(store.get(key)),
      promisifyRequest<{ revision: string } | undefined>(store.get(mark)),
    ]));
    seen = latest?.revision;
    shown = value;
    return value;
  }
  async function refresh() {
    const value = await load();
    if (value !== undefined) for (const show of followers) show(value);
  }
  return {
    load,
    async save(value) {
      if (value === shown) return true;
      const before = seen;
      const revision = crypto.randomUUID();
      let stale = false;
      try {
        await open()('readwrite', store => new Promise<void>((resolve, reject) => {
          promisifyRequest(store.transaction).then(resolve, reject);
          const check = store.get(mark);
          check.onsuccess = () => {
            stale = check.result?.revision !== seen;
            if (stale) return;
            try {
              store.put(value, key);
              store.put({ revision }, mark);
              // The next save of this tab may already be queued behind this one.
              seen = revision;
            } catch (error) { reject(error); store.transaction.abort(); }
          };
        }));
      } catch (error) {
        if (seen === revision) seen = before;
        throw error;
      }
      if (stale) { await refresh(); return false; }
      if (seen === revision) shown = value;
      channel?.postMessage(revision);
      return true;
    },
    follow(show) {
      followers.add(show);
      if (!channel && typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(name + '/' + key);
        channel.onmessage = () => void refresh().catch(() => {});
      }
      return () => {
        followers.delete(show);
        if (followers.size) return;
        channel?.close();
        channel = undefined;
      };
    },
  };
}
export const newerDraft = 'Another tab saved a newer version, so it is shown here. Repeat your last change if it is missing.';
