@echo off
echo ========================================
echo 极速传完整部署脚本
echo ========================================

echo.
echo 1. 准备服务器文件...
if not exist "fast-signal-server" mkdir fast-signal-server
copy render-server.js fast-signal-server\
copy package-render.json fast-signal-server\package.json

echo.
echo 2. 更新前端代码...
echo 前端代码已更新，连接到 wss://fast-signal.onrender.com

echo.
echo 3. 部署到 Netlify...
netlify deploy --prod

echo.
echo ========================================
echo 部署完成！
echo ========================================
echo.
echo 下一步操作：
echo 1. 将 fast-signal-server 文件夹上传到 GitHub
echo 2. 在 Render 中部署服务器
echo 3. 测试连接
echo.
echo 前端地址: https://willowy-swan-e75001.netlify.app/
echo 测试页面: https://willowy-swan-e75001.netlify.app/test-connection.html
echo.
pause
