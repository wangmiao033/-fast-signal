// Minimal WebSocket signaling server for 1:1 rooms
import http from 'http';
import { WebSocketServer } from 'ws';
import dotenv from 'dotenv';

dotenv.config();
const PORT = process.env.PORT || 8787;
const server = http.createServer();
const wss = new WebSocketServer({ server });

// roomCode -> Set<ws>
const rooms = new Map();
function joinRoom(code, ws) {
  if (!rooms.has(code)) rooms.set(code, new Set());
  const room = rooms.get(code);
  if (room.size >= 2) {
    ws.send(JSON.stringify({ type: 'error', message: 'Room full' }));
    ws.close();
    return;
  }
  room.add(ws);
  ws.roomCode = code;
  ws.send(JSON.stringify({ type: 'joined', size: room.size }));
  room.forEach(client => {
    if (client !== ws && client.readyState === 1) {
      client.send(JSON.stringify({ type: 'peer-joined' }));
    }
  });
}
function leaveRoom(ws) {
  const code = ws.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  if (!room) return;
  room.delete(ws);
  if (room.size === 0) rooms.delete(code);
  else {
    room.forEach(client => {
      if (client.readyState === 1) client.send(JSON.stringify({ type: 'peer-left' }));
    });
  }
}

wss.on('connection', (ws) => {
  ws.on('message', (data) => {
    let msg = {};
    try { msg = JSON.parse(data.toString()); } catch { return; }

    if (msg.type === 'join' && msg.code) {
      joinRoom(msg.code, ws); return;
    }
    if (ws.roomCode) {
      const room = rooms.get(ws.roomCode);
      if (!room) return;
      room.forEach(client => {
        if (client !== ws && client.readyState === 1) client.send(JSON.stringify({ ...msg }));
      });
    }
  });
  ws.on('close', () => leaveRoom(ws));
});

server.listen(PORT, () => {
  console.log(`Signaling server listening on :${PORT}`);
});
