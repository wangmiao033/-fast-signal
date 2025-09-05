// Render 服务器 - 信令服务器
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const rooms = new Map();

// 静态文件服务
app.use(express.static('public'));

// 健康检查端点
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    rooms: rooms.size,
    timestamp: new Date().toISOString()
  });
});

console.log('信令服务器启动');

wss.on('connection', (ws, req) => {
  console.log('新连接建立，来源:', req.socket.remoteAddress);
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      console.log('收到消息:', data.type);
      handleMessage(ws, data);
    } catch (error) {
      console.error('解析消息失败:', error);
      ws.send(JSON.stringify({ type: 'error', message: '消息格式错误' }));
    }
  });
  
  ws.on('close', () => {
    console.log('连接关闭');
    // 清理房间
    for (const [roomCode, room] of rooms.entries()) {
      if (room.clients.includes(ws)) {
        room.clients = room.clients.filter(client => client !== ws);
        if (room.clients.length === 0) {
          rooms.delete(roomCode);
          console.log(`房间 ${roomCode} 已删除`);
        } else {
          // 通知其他客户端有人离开
          room.clients.forEach(client => {
            if (client !== ws && client.readyState === WebSocket.OPEN) {
              client.send(JSON.stringify({ type: 'peer-left' }));
            }
          });
        }
      }
    }
  });
  
  ws.on('error', (error) => {
    console.error('WebSocket 错误:', error);
  });
});

function handleMessage(ws, data) {
  switch (data.type) {
    case 'join':
      joinRoom(ws, data.code);
      break;
    case 'offer':
    case 'answer':
    case 'ice-candidate':
      forwardToPeers(ws, data);
      break;
    default:
      console.log('未知消息类型:', data.type);
  }
}

function joinRoom(ws, roomCode) {
  if (!rooms.has(roomCode)) {
    rooms.set(roomCode, { clients: [] });
    console.log(`创建新房间: ${roomCode}`);
  }
  
  const room = rooms.get(roomCode);
  room.clients.push(ws);
  
  // 发送加入成功消息
  ws.send(JSON.stringify({ 
    type: 'joined', 
    count: room.clients.length,
    roomCode: roomCode
  }));
  
  // 如果有其他客户端，通知他们有人加入
  if (room.clients.length > 1) {
    room.clients.forEach(client => {
      if (client !== ws && client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ type: 'peer-joined' }));
      }
    });
  }
  
  console.log(`房间 ${roomCode} 当前人数: ${room.clients.length}`);
}

function forwardToPeers(ws, data) {
  // 找到发送者所在的房间
  for (const [roomCode, room] of rooms.entries()) {
    if (room.clients.includes(ws)) {
      // 转发给房间内的其他客户端
      room.clients.forEach(client => {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify(data));
        }
      });
      console.log(`转发 ${data.type} 到房间 ${roomCode}`);
      break;
    }
  }
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`服务器运行在端口 ${PORT}`);
});
