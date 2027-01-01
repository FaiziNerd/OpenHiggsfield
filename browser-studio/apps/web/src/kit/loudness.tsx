import { exportLoudness, type ExportLoudness } from '@openhiggsfield/studio-core';
import { Field } from '@openhiggsfield/ui';

const names: Record<ExportLoudness, string> = {
  peak: 'Prevent distortion only',
  [-14]: 'Online video (−14 LUFS)',
  [-16]: 'Podcast or speech (−16 LUFS)',
  [-23]: 'European broadcast (−23 LUFS)',
};

/** `off` names what happens without a choice, which differs between the timeline and the quick mixer. */
export function LoudnessPick({ value, off, onChange }: { value?: ExportLoudness; off: string; onChange: (value?: ExportLoudness) => void }) {
  return <Field label="Export loudness"><select className="input" value={value ?? ''}
    onChange={e => onChange(exportLoudness.find(goal => String(goal) === e.target.value))}>
    <option value="">{off}</option>
    {exportLoudness.map(goal => <option key={goal} value={goal}>{names[goal]}</option>)}
  </select></Field>;
}
