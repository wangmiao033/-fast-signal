@echo off
chcp 65001 >nul
echo ========================================
echo 🚀 极速传自动部署脚本
echo ========================================
echo.

echo 📋 检查项目状态...
if not exist "fast-signal-server" (
    echo ❌ 服务器目录不存在，正在创建...
    mkdir fast-signal-server
)

echo.
echo 📁 准备服务器文件...
copy render-server.js fast-signal-server\server.js >nul
copy package-render.json fast-signal-server\package.json >nul

echo.
echo 🌐 部署前端到 Netlify...
netlify deploy --prod

echo.
echo ========================================
echo ✅ 前端部署完成！
echo ========================================
echo.
echo 📋 下一步操作：
echo.
echo 1. 访问 https://github.com
echo 2. 创建新仓库：fast-signal-server
echo 3. 上传 fast-signal-server 文件夹中的所有文件
echo 4. 访问 https://render.com
echo 5. 创建新的 Web Service
echo 6. 连接 GitHub 仓库
echo 7. 使用配置：
echo    - Name: fast-signal
echo    - Environment: Node
echo    - Build Command: npm install
echo    - Start Command: npm start
echo.
echo 📖 详细步骤请查看：Render部署代码.md
echo.
echo 🌐 测试地址：
echo - 前端：https://willowy-swan-e75001.netlify.app/
echo - 测试：https://willowy-swan-e75001.netlify.app/test-connection.html
echo.
pause
