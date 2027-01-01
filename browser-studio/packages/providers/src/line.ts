/**
 * Waits when a service answers "too many requests" (429) and then sends the same request again.
 * That answer means the job was refused, so nothing was started or charged. No other answer, and no lost connection,
 * ever leads here to a second request. Refused jobs wait in one line per account, so they do not crowd the service together.
 */
import { PlainError, type ProviderContext } from '@openhiggsfield/contracts';

interface Line { active: number; waiting: number; tail: Promise<void>; /** Nobody sends before this time. */ next: number; /** When the service last took a job. */ moved: number }
const lines = new Map<string, Line>();
/** A longer wait means a used-up daily limit, so say so instead of keeping the job open. */
const LONGEST = 5 * 60_000;
/** Give up when the service took nothing from this line for so long. */
const PATIENCE = 10 * 60_000;
/** Refusals come back at once. A service that is silent for this long is working, and the next job may try. */
const TAKEN = 2000;
const STEPS = [5, 10, 20, 30];

/** Milliseconds until the service takes requests again: from its headers, its message, or growing pauses. */
export async function delay(response: Response, tries: number): Promise<number> {
  const after = response.headers.get('retry-after')?.trim();
  const at = Number(response.headers.get('x-ratelimit-reset') || NaN);
  let ms = after ? /^\d+(\.\d+)?$/.test(after) ? Number(after) * 1000 : Date.parse(after) - Date.now() : NaN;
  // A moment in milliseconds or seconds, or a number of seconds from now.
  if (!Number.isFinite(ms) && Number.isFinite(at)) ms = at > 1e11 ? at - Date.now() : at > 1e9 ? at * 1000 - Date.now() : at * 1000;
  if (!Number.isFinite(ms)) {
    // Replicate: "Your rate limit resets in ~30s."
    const said = /\b(?:in|after)\s+~?(\d+(?:\.\d+)?)\s*(ms|s|sec|seconds?|m|min|minutes?|h|hours?)\b/i.exec(await response.clone().text().catch(() => ''));
    if (said) ms = Number(said[1]) * (/^ms/i.test(said[2]!) ? 1 : /^s/i.test(said[2]!) ? 1000 : /^m/i.test(said[2]!) ? 60_000 : 3_600_000);
  }
  return Math.max(1000, Number.isFinite(ms) ? ms : STEPS[Math.min(tries, STEPS.length - 1)]! * 1000);
}

/** Resolves false when the person stops the job first. */
const unless = (signal: AbortSignal | undefined, work: Promise<unknown>) => new Promise<boolean>(resolve => {
  const stop = () => resolve(false);
  if (signal?.aborted) return stop();
  signal?.addEventListener('abort', stop, { once: true });
  void work.then(() => { signal?.removeEventListener('abort', stop); resolve(true); });
});
const span = (ms: number) => ms < 90_000 ? `${Math.ceil(ms / 1000)} seconds` : `${Math.ceil(ms / 60_000)} minutes`;

/** Returns the first answer that is not a refusal, or the refusal when waiting longer makes no sense. */
export async function inLine(service: string, context: ProviderContext, send: () => Promise<Response>): Promise<Response> {
  const account = service + '\n' + context.key;
  const line = lines.get(account) ?? { active: 0, waiting: 0, tail: Promise.resolve(), next: 0, moved: 0 };
  lines.set(account, line);
  line.active++;
  try {
    return await sendInOrder(line, service, context, send);
  } finally {
    // Count in-flight requests too. Release the account key after the last caller exits.
    if (--line.active === 0) lines.delete(account);
  }
}

async function sendInOrder(line: Line, service: string, context: ProviderContext, send: () => Promise<Response>): Promise<Response> {
  const { signal } = context;
  let refused: Response | undefined;
  let tries = 0;
  const joined = Date.now();
  /** Plans the next attempt. False when the service asks for too much time. */
  const plan = async (response: Response) => {
    refused = response;
    const ms = context.pause ?? await delay(response, tries++);
    if (ms > LONGEST || Date.now() + ms - Math.max(joined, line.moved) > PATIENCE) return false;
    line.next = Math.max(line.next, Date.now() + ms);
    return true;
  };
  const stopped = () => Object.assign(new PlainError(`Stopped while waiting for ${service}. This request was not sent again, so it is not charged.`), { name: 'AbortError' });

  if (!line.waiting && Date.now() >= line.next) {
    const response = await send();
    if (response.status !== 429) { line.moved = Date.now(); return response; }
    if (!await plan(response)) return response;
  }
  const turn = line.tail;
  let leave = () => {};
  const mine = new Promise<void>(resolve => { leave = resolve; });
  line.tail = turn.then(() => mine);
  line.waiting++;
  try {
    context.onStatus?.(line.waiting > 1 ? `Waiting in line for ${service}` : `${service} is busy`);
    if (!await unless(signal, turn)) throw stopped();
    for (;;) {
      const ms = line.next - Date.now();
      if (ms > 0) {
        context.onStatus?.(`${service} takes no more requests right now. Trying again in ${span(ms)}`);
        let timer: ReturnType<typeof setTimeout> | undefined;
        const waited = await unless(signal, new Promise(resolve => { timer = setTimeout(resolve, ms); }));
        clearTimeout(timer);
        if (!waited) throw stopped();
        continue; // Another job may have been refused meanwhile.
      }
      if (signal?.aborted) throw stopped();
      if (context.connected?.() === false) throw new PlainError(`The ${service} connection changed while this request was waiting, so it was not sent. Check Sources and try again.`);
      context.onStatus?.('Sending');
      const free = setTimeout(leave, TAKEN);
      let response: Response;
      try { response = await send(); } finally { clearTimeout(free); }
      if (response.status !== 429) { line.moved = Date.now(); return response; }
      if (!await plan(response)) return refused!;
    }
  } finally {
    line.waiting--;
    leave();
  }
}
