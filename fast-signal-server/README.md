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
