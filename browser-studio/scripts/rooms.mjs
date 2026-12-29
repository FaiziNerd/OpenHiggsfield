// Forward Yjs sync and awareness messages only while participants are connected.
import { WebSocketServer, WebSocket } from 'ws';
const relay = new WebSocketServer({
  host: '127.0.0.1', port: Number(process.env.ROOM_PORT || 1234), maxPayload: 2 ** 20,
  verifyClient: ({ origin }) => !origin || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
});
relay.on('listening', () => console.log('Script and Canvas relay on loopback port ' + relay.address().port));
relay.on('connection', (client, request) => {
  if (!/^\/(?:studio|canvas)-[a-f0-9-]{36}$/.test(request.url)) return client.close();
  client.room = request.url;
  client.on('error', () => client.terminate());
  client.on('message', (message, binary) => {
    if (!binary) return;
    for (const peer of relay.clients) {
      if (peer !== client && peer.room === client.room && peer.readyState === WebSocket.OPEN) peer.send(message);
    }
  });
});
