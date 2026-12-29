import type { ProviderContext } from '@openhiggsfield/contracts';

interface Launcher { token: string; origin: string; comfy: string }
declare global { interface Window { __OPEN_STUDIO__?: Launcher } }

/** Accept only the local launcher's exact loopback origins. A remote site cannot provide credentials. */
export function readLauncher(location: Pick<Location, 'origin' | 'protocol' | 'hostname'>, value?: Launcher) {
  if (!value || location.protocol !== 'http:' || location.hostname !== '127.0.0.1') return;
  if (typeof value.token !== 'string' || !value.token.trim() || typeof value.origin !== 'string') return;
  if (value.comfy !== location.origin + '/__comfy') return;
  try {
    const url = new URL(value.origin);
    if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.origin !== value.origin || !url.port) return;
  } catch { return; }
  return { token: value.token, origin: value.origin, comfy: value.comfy };
}

export const launcher = typeof window === 'undefined' ? undefined : readLauncher(window.location, window.__OPEN_STUDIO__);

/** No bearer token is needed for the local same-origin proxy. Never forward the marker on a redirect. */
export function localContext(url: string, proxy = launcher?.comfy): ProviderContext {
  const context: ProviderContext = { key: '', url };
  if (url.replace(/\/+$/, '') === proxy) {
    context.fetch = (input, init) => {
      const target = new URL(input instanceof Request ? input.url : String(input));
      if (!target.href.startsWith(proxy + '/')) throw Error('Unexpected local destination.');
      const headers = new Headers(init?.headers);
      headers.set('X-Open-Studio', '1');
      return fetch(input, { ...init, headers, redirect: 'error' });
    };
  }
  return context;
}
