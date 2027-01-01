import { soundFades, type Clip } from '@openhiggsfield/studio-core';
import { Field, Range } from '@openhiggsfield/ui';

const depths = [[6, 'A little (−6 dB)'], [12, 'Clearly (−12 dB)'], [18, 'Strongly (−18 dB)']] as const;

/** Fades at the edges of a sound, and music that makes room for a voice. */
export function SoundShape({ sound, change }: { sound: Clip; change: (patch: Partial<Clip>, group?: boolean) => void }) {
  const { enter, leave } = soundFades(sound);
  const fade = (label: string, value: number, other: number, set: (seconds: number) => void) => {
    const max = Math.max(0, Math.round(Math.min(10, sound.length - other) * 10) / 10);
    return <Range label={label} min={0} max={Math.max(0.1, max)} step={0.1} value={value} show={value ? value.toFixed(1) + ' s' : 'Off'} onChange={v => set(Math.min(v, max))} />;
  };
  return <>
    {fade('Fade in', enter, leave, v => change({ fadeIn: v || undefined, fadeOut: leave || undefined }, true))}
    {fade('Fade out', leave, enter, v => change({ fadeOut: v || undefined, fadeIn: enter || undefined }, true))}
    <Field label="Lower under voices"><select className="input" value={sound.lower ?? ''} onChange={e => change({ lower: Number(e.target.value) || undefined })}>
      <option value="">Off</option>
      {depths.map(([dB, name]) => <option key={dB} value={dB}>{name}</option>)}
      {sound.lower && !depths.some(([dB]) => dB === sound.lower) && <option value={sound.lower}>−{sound.lower} dB</option>}
    </select></Field>
    <p className="small dim">For music. It goes down while your clips or other sounds are heard, in the preview and the export.</p>
  </>;
}

export function fadeStyle(clip: Clip, zoom: number): Record<string, string> {
  if (!clip.fadeIn && !clip.fadeOut) return {};
  const { enter, leave } = soundFades(clip);
  return { '--fade-in': enter * zoom + 'px', '--fade-out': leave * zoom + 'px' };
}
