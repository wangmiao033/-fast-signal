# 部署信令服务器到 GitHub

## 步骤 1: 创建 GitHub 仓库

1. 访问 [GitHub](https://github.com)
2. 点击 "New repository"
3. 仓库名称：`fast-signal-server`
4. 描述：`极速传信令服务器`
5. 设置为 Public
6. 不要初始化 README（我们已经有了）

## 步骤 2: 推送代码

在 `fast-signal-server` 目录中执行：

```bash
git remote add origin https://github.com/wangmiao033/fast-signal-server.git
git branch -M main
git push -u origin main
```

## 步骤 3: 部署到 Render

1. 访问 [Render](https://render.com)
2. 登录您的账户
3. 点击 "New +" > "Web Service"
4. 连接 GitHub 仓库：`wangmiao033/fast-signal-server`
5. 配置：
   - **Name**: `fast-signal`
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Plan**: `Free`

## 步骤 4: 环境变量

在 Render 中设置：
- `NODE_ENV=production`

## 步骤 5: 部署

点击 "Create Web Service" 开始部署

## 验证部署

部署完成后，访问：
- `https://fast-signal.onrender.com/health` - 健康检查
- 应该返回 JSON 响应

## 文件结构

```
fast-signal-server/
├── render-server.js    # 主服务器文件
├── package.json        # 依赖配置
└── README.md          # 说明文档
```
