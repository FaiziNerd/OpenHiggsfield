import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hardware,
  parseNvidiaSmi,
  parseRocmSmi,
  parseWindowsGpu,
  selectComfyDevice,
} from '../adapters/hardware.mjs';

test('selectComfyDevice skips CPU and picks the discrete GPU with the most VRAM', () => {
  const chosen = selectComfyDevice([
    { name: 'CPU', type: 'cpu', vram_total: 0 },
    { name: 'Intel UHD', type: 'cuda', vram_total: 2 * 2 ** 30 },
    { name: 'NVIDIA RTX 4090', type: 'cuda', vram_total: 24 * 2 ** 30 },
  ]);
  assert.equal(chosen.name, 'NVIDIA RTX 4090');
  assert.equal(selectComfyDevice([{ name: 'CPU', type: 'cpu' }]).type, 'cpu');
  assert.equal(selectComfyDevice([]), undefined);
});

test('parseNvidiaSmi trims names and selects the highest-VRAM GPU across multiple lines', () => {
  const parsed = parseNvidiaSmi(' NVIDIA GeForce RTX 3060 , 12288 \nNVIDIA GeForce RTX 4090, 24576\n');
  assert.deepEqual(parsed, { gpu: 'NVIDIA GeForce RTX 4090', vramGB: 24 });
  assert.equal(parseNvidiaSmi('not a gpu line'), null);
});

test('parseRocmSmi extracts AMD GPU name and VRAM from rocm-smi JSON output', () => {
  const sample = JSON.stringify({
    card0: { 'Card Series': 'AMD Radeon RX 7900 XTX', 'VRAM Total Memory (B)': String(24 * 2 ** 30) },
    card1: { 'Card Series': 'AMD Radeon Graphics', 'VRAM Total Memory (B)': String(2 * 2 ** 30) },
  });
  const parsed = parseRocmSmi(sample);
  assert.deepEqual(parsed, { gpu: 'AMD Radeon RX 7900 XTX', vramGB: 24 });
  assert.equal(parseRocmSmi('{bad json'), null);
});

test('parseWindowsGpu ignores Microsoft Basic Display Adapter and picks discrete VRAM', () => {
  const sample = JSON.stringify([
    { Name: 'Microsoft Basic Display Adapter', AdapterRAM: 256 * 1024 * 1024 },
    { Name: 'AMD Radeon RX 7800 XT', AdapterRAM: 16 * 2 ** 30 },
  ]);
  assert.deepEqual(parseWindowsGpu(sample), { gpu: 'AMD Radeon RX 7800 XT', vramGB: 16 });
});

test('hardware falls back to rocm-smi on Linux and CIM on Windows when nvidia-smi is absent', async () => {
  const rocm = await hardware(undefined, null, {
    platform: 'linux',
    arch: 'x64',
    totalmem: () => 32 * 2 ** 30,
    exec: async (cmd) => {
      if (cmd === 'nvidia-smi') throw Error('ENOENT');
      if (cmd === 'rocm-smi') {
        return {
          stdout: JSON.stringify({
            card0: { 'Card Series': 'AMD Radeon RX 7900 XT', 'VRAM Total Memory (B)': String(20 * 2 ** 30) },
          }),
        };
      }
      throw Error('unexpected ' + cmd);
    },
  });
  assert.equal(rocm.gpu, 'AMD Radeon RX 7900 XT');
  assert.equal(rocm.vramGB, 20);
  assert.equal(rocm.memoryGB, 32);
  assert.equal(rocm.unified, false);

  const win = await hardware(undefined, null, {
    platform: 'win32',
    arch: 'x64',
    totalmem: () => 16 * 2 ** 30,
    exec: async (cmd) => {
      if (cmd === 'nvidia-smi') throw Error('ENOENT');
      if (cmd === 'powershell') {
        return { stdout: JSON.stringify({ Name: 'Intel Arc A770', AdapterRAM: 16 * 2 ** 30 }) };
      }
      throw Error('unexpected ' + cmd);
    },
  });
  assert.equal(win.gpu, 'Intel Arc A770');
  assert.equal(win.vramGB, 16);

  const none = await hardware(undefined, null, {
    platform: 'linux',
    arch: 'x64',
    totalmem: () => 16 * 2 ** 30,
    exec: async () => {
      throw Error('ENOENT');
    },
  });
  assert.equal(none.gpu, 'No GPU detected');
  assert.equal(none.vramGB, 0);
});
