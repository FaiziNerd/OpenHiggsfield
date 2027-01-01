import type { Shot } from '@openhiggsfield/contracts';
import { moveName, takesOf } from '@openhiggsfield/studio-core';
import { Dialog, Field } from '@openhiggsfield/ui';
import { useState } from 'react';
import { useAssetState } from '../../kit/live.ts';

type Version = Pick<Shot, 'imageId' | 'videoId' | 'guideId' | 'action' | 'framing' | 'move' | 'durationSec' | 'speed'>;

function CompareFrame({ version, label }: { version: Version; label: string }) {
  const id = version.videoId ?? version.imageId ?? version.guideId;
  const { url, missing } = useAssetState(id);
  return <section className="take-compare-frame" aria-label={label}>
    <h3>{label}</h3>
    <div className="take-preview">
      {url ? version.videoId
        ? <video src={url} aria-label={label + ' clip'} controls playsInline preload="metadata" />
        : <img src={url} alt={label + (version.imageId ? ' picture' : ' guide')} />
        : <span role="status">{!id ? 'No picture or clip' : missing ? 'Source is unavailable' : 'Opening source…'}</span>}
    </div>
    <dl>
      <dt>Framing</dt><dd>{version.framing}</dd>
      <dt>Move</dt><dd>{moveName(version.move)} · {version.speed.toFixed(2)}×</dd>
      <dt>Duration</dt><dd>{version.durationSec} s</dd>
      <dt>Action</dt><dd>{version.action || 'No action written'}</dd>
    </dl>
  </section>;
}

/** Compare without applying or keeping any additional take. Each clip has its own controls. */
export function TakeCompare({ shot, onClose }: { shot: Shot; onClose: () => void }) {
  const takes = takesOf(shot);
  const [leftId, selectLeft] = useState('');
  const [rightId, selectRight] = useState(takes.at(-1)?.id ?? '');
  const left = takes.find(t => t.id === leftId);
  const right = takes.find(t => t.id === rightId);
  function chooser(label: string, value: string, change: (id: string) => void) {
    return <Field label={label}><select className="input" value={value} onChange={e => change(e.target.value)}>
      <option value="">Current shot</option>{takes.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
    </select></Field>;
  }
  return <Dialog open onClose={onClose} title="Compare takes" width={900}>
    <p className="dim small">Compare the picture, clip and camera settings without replacing the shot. Close this view and choose Use in Takes when ready.</p>
    <div className="take-compare">
      <div className="stack">{chooser('Left version', left?.id ?? '', selectLeft)}<CompareFrame key={left?.id ?? 'current'} version={left ?? shot} label={left?.label ?? 'Current shot'} /></div>
      <div className="stack">{chooser('Right version', right?.id ?? '', selectRight)}<CompareFrame key={right?.id ?? 'current'} version={right ?? shot} label={right?.label ?? 'Current shot'} /></div>
    </div>
  </Dialog>;
}
