<<<<<<< HEAD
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
app.use(express.static('.'));

// 文件元数据存储
const fileMetadata = new Map();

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

wss.on('connection', (ws) => {
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      handleMessage(ws, data);
    } catch (error) {
      ws.send(JSON.stringify({ type: 'error', message: '消息格式错误' }));
    }
  });
ECHO is off.
  ws.on('close', () => {
    for (const [roomCode, room] of rooms.entries()) {
      if (room.clients.includes(ws)) {
        room.clients = room.clients.filter(client => client !== ws);
        if (room.clients.length === 0) {
          rooms.delete(roomCode);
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
  }
}

function joinRoom(ws, roomCode) {
  if (!rooms.has(roomCode)) {
    rooms.set(roomCode, { clients: [] });
  }
ECHO is off.
  const room = rooms.get(roomCode);
  room.clients.push(ws);
ECHO is off.
  ws.send(JSON.stringify({ 
    type: 'joined', 
    count: room.clients.length,
    roomCode: roomCode
  }));
ECHO is off.
  if (room.clients.length > 1) {
    room.clients.forEach(client => {
      if (client !== ws && client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ type: 'peer-joined' }));
      }
    });
  }
}

function forwardToPeers(ws, data) {
  for (const [roomCode, room] of rooms.entries()) {
    if (room.clients.includes(ws)) {
      room.clients.forEach(client => {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify(data));
        }
      });
      break;
    }
  }
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`服务器运行在端口 ${PORT}`);
=======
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
>>>>>>> d8513ed4699cf3cae9be62c4f1d545e18b4716f3
});
