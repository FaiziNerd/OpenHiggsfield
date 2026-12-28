import { Hammer } from 'lucide-react';
import { STUBS, type StubId } from './stubs.ts';
export const REPO = 'https://github.com/imagine-art/OpenHiggsfield';
/** Says honestly that something is not built yet, and how to help. */
export function Stub({ id, small }: { id: StubId; small?: boolean }) {
  const s = STUBS[id];
  if (!s) return null;
  return <div className={`stub ${small ? 'stub-small' : ''}`} data-stub={id}><span className="stub-tag"><Hammer size={12} /> To do</span><div className="grow"><h3>{s.title}</h3><p>{s.what}</p>{!small && <p className="faint">How to start: {s.how}</p>}</div><a className="btn btn-line btn-small" href={`#/todo?id=${id}`}>Build this</a></div>;
}
