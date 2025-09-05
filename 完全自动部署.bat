@echo off
chcp 65001 >nul
echo ========================================
echo 🚀 极速传完全自动部署脚本
echo ========================================
echo.

echo 📋 步骤 1: 检查项目状态...
if not exist "server.js" (
    echo ❌ 服务器文件不存在，正在创建...
    goto :create_server
) else (
    echo ✅ 服务器文件已存在
)

:create_server
echo.
echo 📁 步骤 2: 准备服务器文件...
echo 正在创建 server.js...

(
echo const express = require^('express'^);
echo const http = require^('http'^);
echo const WebSocket = require^('ws'^);
echo.
echo const app = express^(^);
echo const server = http.createServer^(app^);
echo const wss = new WebSocket.Server^(^{ server }^);
echo const rooms = new Map^(^);
echo.
echo app.get^('/health', ^(req, res^) =^> ^{
echo   res.json^({ 
echo     status: 'ok', 
echo     rooms: rooms.size,
echo     timestamp: new Date^(^).toISOString^(^)
echo   }^);
echo }^);
echo.
echo wss.on^('connection', ^(ws^) =^> ^{
echo   ws.on^('message', ^(message^) =^> ^{
echo     try ^{
echo       const data = JSON.parse^(message^);
echo       handleMessage^(ws, data^);
echo     } catch ^(error^) ^{
echo       ws.send^(JSON.stringify^({ type: 'error', message: '消息格式错误' }^)^);
echo     }
echo   }^);
echo   
echo   ws.on^('close', ^(^) =^> ^{
echo     for ^(const [roomCode, room] of rooms.entries^(^)^) ^{
echo       if ^(room.clients.includes^(ws^)^) ^{
echo         room.clients = room.clients.filter^(client =^> client !== ws^);
echo         if ^(room.clients.length === 0^) ^{
echo           rooms.delete^(roomCode^);
echo         } else ^{
echo           room.clients.forEach^(client =^> ^{
echo             if ^(client !== ws ^&^& client.readyState === WebSocket.OPEN^) ^{
echo               client.send^(JSON.stringify^({ type: 'peer-left' }^)^);
echo             }
echo           }^);
echo         }
echo       }
echo     }
echo   }^);
echo }^);
echo.
echo function handleMessage^(ws, data^) ^{
echo   switch ^(data.type^) ^{
echo     case 'join':
echo       joinRoom^(ws, data.code^);
echo       break;
echo     case 'offer':
echo     case 'answer':
echo     case 'ice-candidate':
echo       forwardToPeers^(ws, data^);
echo       break;
echo   }
echo }
echo.
echo function joinRoom^(ws, roomCode^) ^{
echo   if ^(!rooms.has^(roomCode^)^) ^{
echo     rooms.set^(roomCode, { clients: [] }^);
echo   }
echo   
echo   const room = rooms.get^(roomCode^);
echo   room.clients.push^(ws^);
echo   
echo   ws.send^(JSON.stringify^({ 
echo     type: 'joined', 
echo     count: room.clients.length,
echo     roomCode: roomCode
echo   }^)^);
echo   
echo   if ^(room.clients.length ^> 1^) ^{
echo     room.clients.forEach^(client =^> ^{
echo       if ^(client !== ws ^&^& client.readyState === WebSocket.OPEN^) ^{
echo         client.send^(JSON.stringify^({ type: 'peer-joined' }^)^);
echo       }
echo     }^);
echo   }
echo }
echo.
echo function forwardToPeers^(ws, data^) ^{
echo   for ^(const [roomCode, room] of rooms.entries^(^)^) ^{
echo     if ^(room.clients.includes^(ws^)^) ^{
echo       room.clients.forEach^(client =^> ^{
echo         if ^(client !== ws ^&^& client.readyState === WebSocket.OPEN^) ^{
echo           client.send^(JSON.stringify^(data^)^);
echo         }
echo       }^);
echo       break;
echo     }
echo   }
echo }
echo.
echo const PORT = process.env.PORT ^|^| 3000;
echo server.listen^(PORT, ^(^) =^> ^{
echo   console.log^(`服务器运行在端口 ${PORT}`^);
echo }^);
) > server.js

echo 正在创建 package.json...

(
echo {
echo   "name": "fast-signal-server",
echo   "version": "1.0.0",
echo   "description": "信令服务器 for 极速传",
echo   "main": "server.js",
echo   "scripts": {
echo     "start": "node server.js"
echo   },
echo   "dependencies": {
echo     "express": "^4.18.2",
echo     "ws": "^8.14.2"
echo   },
echo   "engines": {
echo     "node": ">=18.0.0"
echo   }
echo }
) > package.json

echo 正在创建 README.md...

(
echo # 极速传信令服务器
echo.
echo 这是极速传文件传输应用的信令服务器。
echo.
echo ## 部署到 Render
echo.
echo 1. 在 Render 中创建新的 Web Service
echo 2. 连接 GitHub 仓库或直接部署
echo 3. 使用配置：Node 环境，npm install，npm start
echo.
echo ## API 端点
echo.
echo - `GET /health` - 健康检查
echo - `WebSocket /` - 信令连接
) > README.md

echo.
echo ✅ 服务器文件创建完成！

echo.
echo 📋 步骤 3: 初始化 Git 仓库...
git init
git add .
git commit -m "初始提交 - 极速传信令服务器"

echo.
echo 📋 步骤 4: 尝试推送到 GitHub...
echo 正在尝试推送到 GitHub...

git remote add origin https://github.com/wangmiao033/fast-signal-server.git 2>nul
git branch -M main
git push -u origin main

if %errorlevel% neq 0 (
    echo.
    echo ⚠️  GitHub 推送失败，可能仓库不存在
    echo.
    echo 📋 步骤 5: 创建 GitHub 仓库...
    echo.
    echo 请按照以下步骤创建 GitHub 仓库：
    echo.
    echo 1. 访问 https://github.com
    echo 2. 点击 "New repository"
    echo 3. 仓库名：fast-signal-server
    echo 4. 设置为 Public
    echo 5. 不要初始化 README
    echo 6. 点击 "Create repository"
    echo.
    echo 创建完成后，运行以下命令：
    echo git push -u origin main
    echo.
) else (
    echo.
    echo ✅ GitHub 推送成功！
    echo.
    echo 📋 步骤 5: 部署到 Render...
    echo.
    echo 请按照以下步骤部署到 Render：
    echo.
    echo 1. 访问 https://render.com
    echo 2. 点击 "New +" ^> "Web Service"
    echo 3. 连接 GitHub 仓库：wangmiao033/fast-signal-server
    echo 4. 配置：
    echo    - Name: fast-signal
    echo    - Environment: Node
    echo    - Build Command: npm install
    echo    - Start Command: npm start
    echo 5. 点击 "Create Web Service"
    echo.
)

echo.
echo ========================================
echo ✅ 自动部署准备完成！
echo ========================================
echo.
echo 📁 已创建的文件：
echo - server.js (信令服务器)
echo - package.json (依赖配置)
echo - README.md (说明文档)
echo.
echo 🌐 测试地址：
echo - 前端：https://willowy-swan-e75001.netlify.app/
echo - 测试：https://willowy-swan-e75001.netlify.app/test-connection.html
echo.
echo 📖 详细步骤请查看：完全自动部署指南.md
echo.
pause
