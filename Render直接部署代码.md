# 🚀 Render 直接部署代码

由于网络问题，我为您准备了可以直接在 Render 中部署的完整代码。

## 📋 部署步骤

### 1. 访问 Render
- 打开 https://render.com
- 登录您的账户

### 2. 创建新服务
- 点击 "New +" > "Web Service"
- 选择 "Deploy without connecting a repository"

### 3. 配置服务
- **Name**: `fast-signal`
- **Environment**: `Node`
- **Build Command**: `npm install`
- **Start Command**: `npm start`
- **Plan**: `Free`

### 4. 创建文件

在 Render 中创建以下文件：

---

## 📁 文件 1: package.json

```json
{
  "name": "fast-signal-server",
  "version": "1.0.0",
  "description": "信令服务器 for 极速传",
  "main": "server.js",
  "scripts": {
    "start": "node server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "ws": "^8.14.2"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
```

## 📁 文件 2: server.js

```javascript
const express = require('express');
const http = require('http');
const WebSocket = require('ws');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });
const rooms = new Map();

app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    rooms: rooms.size,
    timestamp: new Date().toISOString()
  });
});

wss.on('connection', (ws) => {
  console.log('新连接建立');
  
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
    for (const [roomCode, room] of rooms.entries()) {
      if (room.clients.includes(ws)) {
        room.clients = room.clients.filter(client => client !== ws);
        if (room.clients.length === 0) {
          rooms.delete(roomCode);
          console.log(`房间 ${roomCode} 已删除`);
        } else {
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
  
  ws.send(JSON.stringify({ 
    type: 'joined', 
    count: room.clients.length,
    roomCode: roomCode
  }));
  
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
  for (const [roomCode, room] of rooms.entries()) {
    if (room.clients.includes(ws)) {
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
```

## 📁 文件 3: README.md

```markdown
# 极速传信令服务器

这是极速传文件传输应用的信令服务器。

## 功能特性

- WebSocket 信令服务器
- 房间管理
- 消息转发
- 健康检查

## API 端点

- `GET /health` - 健康检查
- `WebSocket /` - 信令连接

## 消息类型

- `join` - 加入房间
- `offer` - WebRTC offer
- `answer` - WebRTC answer
- `ice-candidate` - ICE 候选
- `peer-joined` - 对等方加入
- `peer-left` - 对等方离开
```

---

## 🚀 部署完成后

### 1. 验证部署
访问：`https://fast-signal.onrender.com/health`
应该返回 JSON 响应

### 2. 测试连接
访问：https://willowy-swan-e75001.netlify.app/test-connection.html
点击"测试连接"按钮

### 3. 开始使用
访问：https://willowy-swan-e75001.netlify.app/
开始使用文件传输功能

---

## ✅ 完成！

一旦部署成功，您的极速传应用就能正常工作了！

### 服务地址
- **前端**: https://willowy-swan-e75001.netlify.app/
- **服务器**: https://fast-signal.onrender.com
- **服务编号**: srv-d2t5v73uibrs73efuab0










