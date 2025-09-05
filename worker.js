// Cloudflare Worker 信令服务器
export default {
  async fetch(request, env, ctx) {
    return new Response('WebSocket server not available in this environment', { status: 501 });
  },
  
  async webSocket(ws, env) {
    const rooms = new Map();
    
    ws.accept();
    
    ws.addEventListener('message', (event) => {
      try {
        const data = JSON.parse(event.data);
        handleMessage(ws, data, rooms);
      } catch (error) {
        console.error('解析消息失败:', error);
      }
    });
    
    ws.addEventListener('close', () => {
      console.log('连接关闭');
      // 清理房间
      for (const [roomCode, room] of rooms.entries()) {
        if (room.clients.includes(ws)) {
          room.clients = room.clients.filter(client => client !== ws);
          if (room.clients.length === 0) {
            rooms.delete(roomCode);
          } else {
            // 通知其他客户端有人离开
            room.clients.forEach(client => {
              if (client !== ws) {
                client.send(JSON.stringify({ type: 'peer-left' }));
              }
            });
          }
        }
      }
    });
  }
};

function handleMessage(ws, data, rooms) {
  switch (data.type) {
    case 'join':
      joinRoom(ws, data.code, rooms);
      break;
    case 'offer':
    case 'answer':
    case 'ice-candidate':
      forwardToPeers(ws, data, rooms);
      break;
  }
}

function joinRoom(ws, roomCode, rooms) {
  if (!rooms.has(roomCode)) {
    rooms.set(roomCode, { clients: [] });
  }
  
  const room = rooms.get(roomCode);
  room.clients.push(ws);
  
  // 发送加入成功消息
  ws.send(JSON.stringify({ 
    type: 'joined', 
    count: room.clients.length 
  }));
  
  // 如果有其他客户端，通知他们有人加入
  if (room.clients.length > 1) {
    room.clients.forEach(client => {
      if (client !== ws) {
        client.send(JSON.stringify({ type: 'peer-joined' }));
      }
    });
  }
  
  console.log(`房间 ${roomCode} 当前人数: ${room.clients.length}`);
}

function forwardToPeers(ws, data, rooms) {
  // 找到发送者所在的房间
  for (const [roomCode, room] of rooms.entries()) {
    if (room.clients.includes(ws)) {
      // 转发给房间内的其他客户端
      room.clients.forEach(client => {
        if (client !== ws) {
          client.send(JSON.stringify(data));
        }
      });
      break;
    }
  }
}
