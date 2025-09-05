// Render 服务器 - 完整的文件传输服务器
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });
const rooms = new Map();

// 文件存储配置
const fileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const fileId = crypto.randomBytes(8).toString('hex');
    cb(null, fileId + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: fileStorage,
  limits: { fileSize: 2 * 1024 * 1024 * 1024 } // 2GB
});

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// 文件元数据存储
const fileMetadata = new Map();

// 健康检查端点
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    rooms: rooms.size,
    files: fileMetadata.size,
    timestamp: new Date().toISOString()
  });
});

// 文件上传API
app.post('/api/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: '没有文件上传' });
    }

    const fileId = path.basename(req.file.filename, path.extname(req.file.filename));
    const shareCode = crypto.randomBytes(12).toString('hex');
    const now = new Date();
    const expireTime = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000); // 3天后过期

    const metadata = {
      fileId,
      shareCode,
      originalName: req.file.originalname,
      fileSize: req.file.size,
      uploadTime: now.toISOString(),
      expireTime: expireTime.toISOString(),
      downloadCount: 0,
      filePath: req.file.path
    };

    fileMetadata.set(fileId, metadata);

    res.json({
      success: true,
      fileId: metadata.fileId,
      shareCode: metadata.shareCode,
      originalName: metadata.originalName,
      fileSize: metadata.fileSize,
      uploadTime: metadata.uploadTime,
      expireTime: metadata.expireTime,
      shareUrl: `${req.protocol}://${req.get('host')}/${fileId}#${shareCode}`
    });
  } catch (error) {
    console.error('上传错误:', error);
    res.status(500).json({ error: '上传失败' });
  }
});

// 获取文件信息API
app.get('/api/file/:fileId/:shareCode', (req, res) => {
  try {
    const { fileId, shareCode } = req.params;
    const metadata = fileMetadata.get(fileId);

    if (!metadata) {
      return res.status(404).json({ error: '文件不存在或已过期' });
    }

    if (metadata.shareCode !== shareCode) {
      return res.status(404).json({ error: '文件不存在或已过期' });
    }

    // 检查是否过期
    if (new Date(metadata.expireTime) < new Date()) {
      fileMetadata.delete(fileId);
      if (fs.existsSync(metadata.filePath)) {
        fs.unlinkSync(metadata.filePath);
      }
      return res.status(404).json({ error: '文件不存在或已过期' });
    }

    res.json({
      success: true,
      ...metadata,
      shareUrl: `${req.protocol}://${req.get('host')}/${fileId}#${shareCode}`
    });
  } catch (error) {
    console.error('获取文件信息错误:', error);
    res.status(500).json({ error: '获取文件信息失败' });
  }
});

// 下载文件API
app.get('/api/download/:fileId/:shareCode', (req, res) => {
  try {
    const { fileId, shareCode } = req.params;
    const metadata = fileMetadata.get(fileId);

    if (!metadata) {
      return res.status(404).json({ error: '文件不存在或已过期' });
    }

    if (metadata.shareCode !== shareCode) {
      return res.status(404).json({ error: '文件不存在或已过期' });
    }

    // 检查是否过期
    if (new Date(metadata.expireTime) < new Date()) {
      fileMetadata.delete(fileId);
      if (fs.existsSync(metadata.filePath)) {
        fs.unlinkSync(metadata.filePath);
      }
      return res.status(404).json({ error: '文件不存在或已过期' });
    }

    if (!fs.existsSync(metadata.filePath)) {
      return res.status(404).json({ error: '文件数据不存在' });
    }

    // 增加下载次数
    metadata.downloadCount++;
    fileMetadata.set(fileId, metadata);

    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(metadata.originalName)}"`);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.download(metadata.filePath, metadata.originalName);
  } catch (error) {
    console.error('下载错误:', error);
    res.status(500).json({ error: '下载失败' });
  }
});

// 删除文件API
app.delete('/api/file/:fileId/:shareCode', (req, res) => {
  try {
    const { fileId, shareCode } = req.params;
    const metadata = fileMetadata.get(fileId);

    if (!metadata) {
      return res.status(404).json({ error: '文件不存在或已过期' });
    }

    if (metadata.shareCode !== shareCode) {
      return res.status(404).json({ error: '文件不存在或已过期' });
    }

    // 删除文件
    if (fs.existsSync(metadata.filePath)) {
      fs.unlinkSync(metadata.filePath);
    }
    fileMetadata.delete(fileId);

    res.json({ success: true, message: '文件已删除' });
  } catch (error) {
    console.error('删除错误:', error);
    res.status(500).json({ error: '删除失败' });
  }
});

// WebSocket 信令服务器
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

// 定期清理过期文件
setInterval(() => {
  const now = new Date();
  for (const [fileId, metadata] of fileMetadata.entries()) {
    if (new Date(metadata.expireTime) < now) {
      if (fs.existsSync(metadata.filePath)) {
        fs.unlinkSync(metadata.filePath);
      }
      fileMetadata.delete(fileId);
      console.log(`清理过期文件: ${fileId}`);
    }
  }
}, 60 * 60 * 1000); // 每小时清理一次

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`服务器运行在端口 ${PORT}`);
  console.log(`健康检查: http://localhost:${PORT}/health`);
  console.log(`文件上传: http://localhost:${PORT}/api/upload`);
});