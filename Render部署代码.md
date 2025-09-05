# 🚀 Render 部署代码

## 方法一：直接在 Render 中创建服务

### 1. 访问 Render
- 打开 https://render.com
- 登录您的账户
- 点击 "New +" > "Web Service"

### 2. 选择 "Build and deploy from a Git repository"
- 点击 "Connect account" 连接 GitHub
- 选择仓库：`wangmiao033/fast-signal-server`

### 3. 如果仓库不存在，使用以下代码直接创建：

#### 创建新仓库步骤：
1. 在 GitHub 创建新仓库：`fast-signal-server`
2. 将以下文件上传到仓库：

---

## 📁 文件 1: package.json
```json
{
  "name": "fast-signal-server",
  "version": "1.0.0",
  "description": "信令服务器 for 极速传",
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "dev": "nodemon server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "ws": "^8.14.2"
  },
  "devDependencies": {
    "nodemon": "^3.0.1"
  },
  "keywords": ["webrtc", "signaling", "file-transfer"],
  "author": "wangmiao033",
  "license": "MIT",
  "engines": {
    "node": ">=18.0.0"
  }
}
```

## 📁 文件 2: server.js
```javascript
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
```

## 📁 文件 3: README.md
```markdown
# 极速传信令服务器

这是极速传文件传输应用的信令服务器，用于处理 WebRTC 连接的信令交换。

## 功能特性

- WebSocket 信令服务器
- 房间管理
- 消息转发
- 健康检查
- 错误处理

## 部署到 Render

1. 将此代码推送到 GitHub 仓库
2. 在 Render 中创建新的 Web Service
3. 连接 GitHub 仓库
4. 使用以下配置：
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Environment: Node

## 环境变量

- `NODE_ENV=production`
- `PORT=3000` (Render 自动设置)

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

## 🚀 Render 配置步骤

### 1. 创建服务
- **Name**: `fast-signal`
- **Environment**: `Node`
- **Region**: `Oregon (US West)`
- **Branch**: `main`
- **Root Directory**: 留空
- **Build Command**: `npm install`
- **Start Command**: `npm start`

### 2. 环境变量
- `NODE_ENV=production`

### 3. 部署
点击 "Create Web Service" 开始部署

### 4. 验证
部署完成后，访问：
- `https://fast-signal.onrender.com/health`
- 应该返回 JSON 响应

---

## ✅ 部署完成后

1. 访问测试页面：https://willowy-swan-e75001.netlify.app/test-connection.html
2. 点击"测试连接"按钮
3. 如果显示"✅ 连接成功！"，说明部署成功
4. 您的极速传应用就能正常工作了！

---

**注意**: 如果 GitHub 仓库不存在，请先创建仓库并上传这些文件。
