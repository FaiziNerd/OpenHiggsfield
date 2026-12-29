import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';

const probe = createServer();
probe.listen(0, '127.0.0.1');
await once(probe, 'listening');
const port = String(probe.address().port);
probe.close();
await once(probe, 'close');
const relay = spawn(process.execPath, ['scripts/rooms.mjs'], {
  env: { ...process.env, ROOM_PORT: port, HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit']
});
const timer = setTimeout(() => { relay.kill(); process.exit(1); }, 6000);
const peers = [];
try {
  await once(relay.stdout, 'data');
  const script = new Y.Doc(), board = new Y.Doc();
  for (const [prefix, a] of [['studio', script], ['canvas', board]]) {
    const b = new Y.Doc();
    for (const d of [a,b]) peers.push(new WebsocketProvider('ws://127.0.0.1:' + port, prefix + '-00000000-0000-0000-0000-000000000000', d, { disableBc: true }));
    a.getText('t').insert(0, prefix);
    for (let i = 0; i < 50 && !b.getText('t').length; i++) await wait(50);
    assert.equal(b.getText('t').toString(), prefix);
  }
  assert.equal(script.getText('t').toString(), 'studio');
  assert.equal(board.getText('t').toString(), 'canvas');
  console.log('Relay sync and room separation passed.');
} finally {
  for (const p of peers) { p.destroy(); p.awareness.destroy(); }
  relay.kill();
  clearTimeout(timer);
}
