import type { MovieFormat } from '@openhiggsfield/on-device';
import type { Edit } from '@openhiggsfield/studio-core';
import { Pop } from '@openhiggsfield/ui';
import { ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { movieShape } from '../../kit/edit-renderer/transport.ts';
import { useKept } from '../../kit/live.ts';

export type FormatChoice = MovieFormat | 'auto';
type Kit = Pick<typeof import('@openhiggsfield/on-device'), 'MOVIE_FORMATS' | 'movieFormats'>;
interface Ready extends Awaited<ReturnType<Kit['movieFormats']>> { formats: Kit['MOVIE_FORMATS'] }

/** What Automatic will do here, said before anyone waits for a long export. */
export function automaticNote(codec: string) {
  if (codec === 'H.264') return 'MP4 · H.264, which opens almost everywhere';
  if (codec) return 'MP4 · ' + codec + ', because this browser cannot write H.264. Some older players will not open it';
  return 'Recorded while it plays, because this browser cannot encode frames. Long movies and Moments need Chrome or Edge';
}

export function useExportFormat() {
  const [kept, keep] = useKept<FormatChoice>('editor.format', 'auto');
  // A choice saved by a newer version should not block an export.
  return [['h264', 'webm', 'av1'].includes(kept) ? kept : 'auto', keep] as const;
}

export function ExportFormat({ aspect, value, onChange, disabled, load = () => import('@openhiggsfield/on-device') }:
  { aspect: Edit['aspect']; value: FormatChoice; onChange: (next: FormatChoice) => void; disabled?: boolean; load?: () => Promise<Kit> }) {
  return <Pop label="Export format" className="btn btn-plain btn-small" width={300} disabled={disabled} face={<ChevronDown size={14}/>}>
    {close => <Formats aspect={aspect} value={value} load={load} pick={next => { onChange(next); close(); }}/>}
  </Pop>;
}

function Formats({ aspect, value, pick, load }: { aspect: Edit['aspect']; value: FormatChoice; pick: (next: FormatChoice) => void; load: () => Promise<Kit> }) {
  const [ready, show] = useState<Ready>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    let active = true;
    void load().then(async kit => {
      const found = await kit.movieFormats({ ...movieShape(aspect), fps: 24, bitrate: 10_000_000 });
      if (active) show({ ...found, formats: kit.MOVIE_FORMATS });
    }).catch(() => { if (active) fail(true); });
    return () => { active = false; };
  }, [aspect]);
  if (!ready) return <p className="small dim export-note" role="status">{failed ? 'Could not check this browser. Export will use the automatic format.' : 'Checking what this browser can write…'}</p>;
  const options = [
    { id: 'auto' as const, name: 'Automatic', about: automaticNote(ready.automatic), able: true },
    ...(Object.keys(ready.formats) as MovieFormat[]).map(id => ({ id, name: ready.formats[id].name, about: ready.formats[id].about, able: ready.ready.includes(id) })),
  ];
  return <div role="group" aria-label="Export format">{options.map(({ id, name, about, able }) =>
    <button key={id} type="button" aria-pressed={id === value} disabled={!able} className="menu-item export-format" onClick={() => pick(id)}>
      <span><strong>{name}</strong><small>{able ? about : 'This browser cannot write it at this size'}</small></span>
    </button>)}
  </div>;
}
