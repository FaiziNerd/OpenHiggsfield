import { describe, expect, it } from 'vitest';
import {
  formatSetupDiagnostics,
  inferSetupStep,
  sanitizeDiagnosticText,
  type Device,
} from '../src/index.ts';

const baseDevice: Device = {
  gpu: 'NVIDIA GeForce RTX 4070',
  memoryGB: 32,
  vramGB: 12,
  diskGB: 28,
  unified: false,
  comfy: true,
  installing: false,
  progress: 0,
  models: [],
  reason: 'Fits this computer.',
  recommendation: {
    id: 'z-image',
    name: 'Z-Image Turbo',
    url: 'https://huggingface.co/Comfy-Org/z_image_turbo',
    license: 'Apache-2.0',
    gb: 12.2,
    installed: false,
  },
};

describe('sanitizeDiagnosticText', () => {
  it('removes macOS, Linux, Windows and file URL paths', () => {
    const raw =
      'Failed reading /Users/alice/ComfyUI/models/a.safetensors and C:\\Users\\Alice\\ComfyUI\\b.bin and file:///home/bob/c.gguf';
    const clean = sanitizeDiagnosticText(raw);
    expect(clean).not.toContain('alice');
    expect(clean).not.toContain('Alice');
    expect(clean).not.toContain('bob');
    expect(clean).not.toContain('C:\\');
    expect(clean).not.toContain('/Users/');
    expect(clean).toContain('[path]');
  });

  it('redacts Bearer tokens, provider API keys and query token parameters', () => {
    const raw =
      'Auth Bearer secret_pairing_token_12345 failed with hf_AbCdEfGhIjKlMnOpQr and sk-1234567890abcdef and ?token=xyz987654';
    const clean = sanitizeDiagnosticText(raw);
    expect(clean).not.toContain('secret_pairing_token_12345');
    expect(clean).not.toContain('hf_AbCdEfGhIjKlMnOpQr');
    expect(clean).not.toContain('sk-1234567890abcdef');
    expect(clean).not.toContain('xyz987654');
    expect(clean).toContain('[redacted]');
  });
});

describe('formatSetupDiagnostics', () => {
  it('includes GPU, memory, model variant, failed step and file while stripping paths and tokens', () => {
    const report = formatSetupDiagnostics({
      status: {
        ...baseDevice,
        error: 'The download failed verification. Please retry.',
        failure: {
          step: 'verify',
          model: 'wan-t2v',
          variant: 'compact',
          file: '/Users/alice/ComfyUI/models/unet/wan-compact.gguf',
          reason: 'Verification failed for /Users/alice/ComfyUI/models/unet/wan-compact.gguf with Bearer tok_999999',
        },
        video: {
          model: 'wan-t2v',
          name: 'Wan 2.1 VACE 1.3B · Compact',
          license: 'Apache-2.0',
          gb: 6.4,
          installed: false,
          ready: false,
          canInstall: true,
          variant: 'compact',
        },
      },
    });
    expect(report).toContain('GPU: NVIDIA GeForce RTX 4070 (12 GB VRAM)');
    expect(report).toContain('Memory: 32 GB RAM');
    expect(report).toContain('Free disk: 28 GB');
    expect(report).toContain('Model: Wan 2.1 VACE 1.3B · Compact (compact)');
    expect(report).toContain('Failed step: verify (Verifying model checksum)');
    expect(report).toContain('File: wan-compact.gguf');
    expect(report).not.toContain('/Users/alice');
    expect(report).not.toContain('tok_999999');
  });

  it('infers missing nodes, disk space, ComfyUI and hardware steps cleanly', () => {
    expect(inferSetupStep({ status: undefined })).toBe('connect');
    expect(inferSetupStep({ status: { ...baseDevice, comfy: false } })).toBe('comfyui');
    expect(
      inferSetupStep({
        status: {
          ...baseDevice,
          video: {
            model: 'wan-t2v',
            name: 'Wan 2.1 VACE 1.3B',
            license: 'Apache-2.0',
            gb: 11.3,
            installed: false,
            ready: false,
            canInstall: false,
            missingNodes: ['WanVaceToVideo'],
          },
        },
      }),
    ).toBe('nodes');
    expect(inferSetupStep({ status: { ...baseDevice, reason: 'Free at least 14 GB, then check again.' } })).toBe(
      'disk-space',
    );
    expect(
      inferSetupStep({ status: { ...baseDevice, reason: 'This computer may need more memory.' } }),
    ).toBe('hardware');
  });
});
