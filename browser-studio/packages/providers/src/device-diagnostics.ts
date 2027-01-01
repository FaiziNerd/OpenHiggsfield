import type { Device, SetupFailure } from './adapters/device.ts';

export interface SetupDiagnosticsInput {
  status?: Device;
  error?: string;
  step?: string;
  model?: string;
  variant?: string;
  missingNodes?: string[];
  issues?: string[];
}

const STEP_LABELS: Record<string, string> = {
  connect: 'Connecting to local runner',
  comfyui: 'Checking ComfyUI connection',
  hardware: 'Checking GPU and memory',
  'disk-space': 'Checking free disk space',
  nodes: 'Checking ComfyUI nodes',
  lock: 'Waiting for another install to finish',
  'existing-file': 'Checking existing model file',
  download: 'Downloading model files',
  verify: 'Verifying model checksum',
  publish: 'Saving verified model file',
};

export function setupStepLabel(step?: string): string {
  if (!step) return 'Model setup';
  return STEP_LABELS[step] ?? step;
}

/** Remove local filesystem paths, file URLs, tokens, and API keys before sharing setup details. */
export function sanitizeDiagnosticText(text: string): string {
  if (!text) return '';
  return text
    // Authorization headers and Bearer tokens
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{4,}/gi, 'Bearer [redacted]')
    .replace(/\b(authorization|x-api-key|api[_-]?key|token|secret)\s*[:=]\s*["']?[^\s"',;)]+["']?/gi, '$1=[redacted]')
    // Common provider API key prefixes
    .replace(/\b(?:hf|sk|r8|fal|img)_[A-Za-z0-9_-]{8,}\b/g, '[redacted]')
    .replace(/\bsk-[A-Za-z0-9_-]{12,}\b/g, '[redacted]')
    // Query parameters that may carry tokens
    .replace(/([?&](?:token|key|api_key|auth|secret)=)[^&#\s]+/gi, '$1[redacted]')
    // file:// URLs
    .replace(/\bfile:\/\/\/[^\s"'<>)]+/gi, '[path]')
    // Windows drive paths and UNC paths
    .replace(/(?:[A-Za-z]:\\|\\\\[^\s\\/"'<>|]+\\)[^\s"'<>|]*/g, '[path]')
    // Unix absolute paths (macOS/Linux home, temp, opt, volumes, etc.)
    .replace(/(^|[\s("'`])(\/(?:Users|home|var|tmp|opt|etc|Volumes|private|root|mnt|srv|usr)\/[^\s"'`<>)]*)/g, '$1[path]')
    .replace(/\s+/g, ' ')
    .trim();
}

function safeBasename(file?: string): string | undefined {
  if (!file) return undefined;
  const parts = file.split(/[/\\]/).filter(Boolean);
  const name = parts.at(-1);
  return name ? sanitizeDiagnosticText(name) : undefined;
}

export function inferSetupStep(input: SetupDiagnosticsInput): string {
  const { status, error, step, missingNodes } = input;
  if (step) return step;
  if (status?.failure?.step) return status.failure.step;
  if (missingNodes?.length || status?.video?.missingNodes?.length) return 'nodes';

  const combined = `${error ?? ''} ${status?.error ?? ''} ${status?.reason ?? ''} ${status?.video?.reason ?? ''}`.toLowerCase();
  if (!status) return 'connect';
  if (!status.comfy) return 'comfyui';
  if (/verification|sha-?256|checksum|corrupt/.test(combined)) return 'verify';
  if (/different version|already exists|regular model file/.test(combined)) return 'existing-file';
  if (/another studio is installing|lock/.test(combined)) return 'lock';
  if (/free (?:at least \d+\s*gb|up space|disk space|space)|enospc|disk space|headroom/.test(combined)) return 'disk-space';
  if (/update comfyui|missing node/.test(combined)) return 'nodes';
  if (/more memory|vram|unified memory|no automatic fit/.test(combined)) return 'hardware';
  if (status.error || /download|connection|interrupted|stopped|resume/.test(combined)) return 'download';
  return 'hardware';
}

function resolveModel(input: SetupDiagnosticsInput, failure?: SetupFailure): { model: string; variant: string } {
  const { status } = input;
  const modelId = input.model ?? failure?.model ?? status?.installingModel;
  if (modelId === 'wan-t2v' || (!modelId && status?.video && !status.video.ready)) {
    const variant = input.variant ?? failure?.variant ?? status?.video?.variant ?? 'standard';
    return {
      model: status?.video?.name ?? 'Wan 2.1 VACE 1.3B',
      variant,
    };
  }
  if (modelId === 'z-image' || (!modelId && status?.recommendation)) {
    return {
      model: status?.recommendation?.name ?? 'Z-Image Turbo',
      variant: input.variant ?? failure?.variant ?? (modelId === 'z-image' || status?.recommendation?.id === 'z-image' ? 'automatic' : 'manual'),
    };
  }
  if (modelId) {
    const listed = status?.manualOptions?.find((item) => item.id === modelId);
    return {
      model: listed?.name ?? modelId,
      variant: input.variant ?? failure?.variant ?? 'manual',
    };
  }
  return { model: 'Z-Image Turbo', variant: input.variant ?? 'automatic' };
}

/** Build a compact, path-free, token-free diagnostic report for local model setup failures. */
export function formatSetupDiagnostics(input: SetupDiagnosticsInput): string {
  const { status, error } = input;
  const failure = status?.failure;
  const step = inferSetupStep(input);
  const { model, variant } = resolveModel(input, failure);
  const missingNodes = input.missingNodes?.length
    ? input.missingNodes
    : (status?.video?.missingNodes ?? []);
  const file = safeBasename(failure?.file);

  const lines: string[] = ['OpenHiggsfield local model setup report'];
  if (status) {
    const gpuLabel = sanitizeDiagnosticText(status.gpu || 'Unknown');
    const vramText = !status.unified && status.vramGB > 0 ? ` (${status.vramGB} GB VRAM)` : '';
    lines.push(`GPU: ${gpuLabel}${vramText}`);
    lines.push(`Memory: ${status.memoryGB} GB ${status.unified ? 'unified' : 'RAM'}`);
    lines.push(`Free disk: ${status.diskGB !== null ? `${status.diskGB} GB` : 'Unknown'}`);
    lines.push(`ComfyUI: ${status.comfy ? 'Connected' : 'Not connected'}${status.desktop ? ` (${status.desktop})` : ''}`);
  } else {
    lines.push('GPU: Unknown (local runner did not respond)');
    lines.push('Memory: Unknown');
  }

  lines.push(`Model: ${sanitizeDiagnosticText(model)} (${sanitizeDiagnosticText(variant)})`);
  lines.push(`Failed step: ${step} (${setupStepLabel(step)})`);
  if (missingNodes.length) {
    lines.push(`Missing nodes: ${missingNodes.map((n) => sanitizeDiagnosticText(n)).join(', ')}`);
  }
  if (file) {
    lines.push(`File: ${file}`);
  }
  const detail = sanitizeDiagnosticText(
    error || failure?.reason || status?.error || status?.video?.reason || status?.reason || input.issues?.[0] || '',
  );
  if (detail) {
    lines.push(`Details: ${detail}`);
  }
  return lines.join('\n');
}
