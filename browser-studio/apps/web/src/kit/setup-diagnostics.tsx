import { useState } from 'react';
import { formatSetupDiagnostics, type SetupDiagnosticsInput } from '@openhiggsfield/providers';
import { Button } from '@openhiggsfield/ui';

export function SetupDiagnostics(props: SetupDiagnosticsInput) {
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');
  const report = formatSetupDiagnostics(props);

  async function copy() {
    try {
      await navigator.clipboard.writeText(report);
      setCopied('done');
    } catch {
      setCopied('failed');
    }
  }

  return <div className="setup-diag">
    <div className="row wrap">
      <Button size="small" tone="line" onClick={() => void copy()}>
        {copied === 'done' ? 'Copied setup details' : 'Copy setup details'}
      </Button>
      <span className="dim small" aria-live="polite">
        {copied === 'done'
          ? 'Paths and tokens were removed.'
          : copied === 'failed'
            ? 'Clipboard unavailable. Open details below to copy.'
            : 'Includes GPU, memory, model variant and failed step. No paths or tokens.'}
      </span>
    </div>
    <details className="setup-diag-details">
      <summary className="small dim">View setup details</summary>
      <pre className="setup-diag-pre">{report}</pre>
    </details>
  </div>;
}
