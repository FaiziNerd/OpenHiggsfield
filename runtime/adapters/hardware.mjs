import { totalmem, platform, arch } from 'node:os';
import { statfs } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const GiB = 2 ** 30;
const defaultExec = promisify(execFile);

export function selectComfyDevice(devices) {
  if (!Array.isArray(devices) || !devices.length) return undefined;
  const valid = devices.filter((entry) => entry && typeof entry === 'object');
  if (!valid.length) return undefined;
  const accelerated = valid.filter((entry) => entry.type !== 'cpu');
  if (!accelerated.length) return valid[0];
  const mps = accelerated.find((entry) => entry.type === 'mps');
  if (mps) return mps;
  return accelerated.reduce((best, current) =>
    Number(current.vram_total || 0) > Number(best.vram_total || 0) ? current : best,
  );
}

export function parseNvidiaSmi(stdout) {
  let best = null;
  for (const line of String(stdout || '').split(/\r?\n/)) {
    const parts = line.split(',');
    if (parts.length < 2) continue;
    const name = parts[0].trim();
    const mib = Number(parts[1].trim());
    if (!name || !Number.isFinite(mib) || mib <= 0) continue;
    const vramGB = mib / 1024;
    if (!best || vramGB > best.vramGB) best = { gpu: name, vramGB };
  }
  return best;
}

export function parseRocmSmi(stdout) {
  let data;
  try {
    data = JSON.parse(String(stdout || ''));
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  let best = null;
  for (const card of Object.values(data)) {
    if (!card || typeof card !== 'object') continue;
    const rawBytes = Number(
      card['VRAM Total Memory (B)'] ?? card['vram_total'] ?? card['Total VRAM (B)'] ?? 0,
    );
    const name = String(
      card['Card Series'] || card['Card model'] || card['Device Name'] || card['Card Vendor'] || '',
    ).trim();
    if (!name || !Number.isFinite(rawBytes) || rawBytes <= 0) continue;
    const vramGB = rawBytes / GiB;
    if (!best || vramGB > best.vramGB) best = { gpu: name, vramGB };
  }
  return best;
}

export function parseWindowsGpu(stdout) {
  let data;
  try {
    data = JSON.parse(String(stdout || ''));
  } catch {
    return null;
  }
  const rows = Array.isArray(data) ? data : data && typeof data === 'object' ? [data] : [];
  let best = null;
  for (const row of rows) {
    const name = String(row?.Name || '').trim();
    const bytes = Number(row?.AdapterRAM || 0);
    if (!name || /microsoft basic display/i.test(name) || !Number.isFinite(bytes) || bytes <= 0) continue;
    const vramGB = bytes / GiB;
    if (!best || vramGB > best.vramGB) best = { gpu: name, vramGB };
  }
  return best;
}

export async function hardware(devices, directory, probe = {}) {
  const exec = probe.exec ?? defaultExec;
  const hostPlatform = probe.platform ?? platform();
  const hostArch = probe.arch ?? arch();
  const memoryBytes = probe.totalmem ? probe.totalmem() : totalmem();
  const readDisk = probe.statfs ?? statfs;

  const memoryGB = Math.round(memoryBytes / GiB);
  const diskGB = directory
    ? await readDisk(directory).then((s) => Math.floor((s.bavail * s.bsize) / 1e9), () => null)
    : null;
  const device = selectComfyDevice(devices);
  const unified = device ? device.type === 'mps' : hostPlatform === 'darwin' && hostArch === 'arm64';
  const deviceName = typeof device?.name === 'string' ? device.name.trim() : '';
  let gpu =
    device?.type === 'mps'
      ? 'Apple Silicon (MPS, shared memory)'
      : deviceName || (unified ? 'Apple Silicon (shared memory)' : 'No GPU detected');
  let vramGB = device && !unified && device.type !== 'cpu' ? (device.vram_total || 0) / GiB : 0;

  if (!device && !unified) {
    let detected = null;
    try {
      const { stdout } = await exec(
        'nvidia-smi',
        ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'],
        { timeout: 2500 },
      );
      detected = parseNvidiaSmi(stdout);
    } catch {
      /* Unsupported or missing NVIDIA driver. Try platform-specific GPU probes below. */
    }
    if (!detected && hostPlatform === 'linux') {
      try {
        const { stdout } = await exec(
          'rocm-smi',
          ['--showproductname', '--showmeminfo', 'vram', '--json'],
          { timeout: 2500 },
        );
        detected = parseRocmSmi(stdout);
      } catch {
        /* Unsupported or missing ROCm tools. */
      }
    }
    if (!detected && hostPlatform === 'win32') {
      try {
        const { stdout } = await exec(
          'powershell',
          [
            '-NoProfile',
            '-Command',
            'Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM | ConvertTo-Json -Compress',
          ],
          { timeout: 3000 },
        );
        detected = parseWindowsGpu(stdout);
      } catch {
        /* Unsupported or missing CIM query. Let ComfyUI report its device when it starts. */
      }
    }
    if (detected) {
      gpu = detected.gpu;
      vramGB = detected.vramGB;
    }
  }
  return { gpu, vramGB: Math.round(vramGB * 10) / 10, memoryGB, diskGB, unified };
}

export default {
  id: 'hardware',
  contract: 'hardware/1',
  version: '1.0.0',
  detect: hardware,
};
