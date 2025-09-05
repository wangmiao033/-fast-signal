# 部署到 Render.com 指南

## 问题诊断
您的 Render.com 服务 `-fast-signal` 部署失败的原因是：
1. 缺少文件上传相关的依赖包（multer, cors）
2. 服务器代码缺少文件上传 API 端点

## 解决方案

### 1. 更新代码
我已经修复了以下文件：
- ✅ `render-server.js` - 添加了完整的文件上传功能
- ✅ `package.json` - 添加了必要的依赖包

### 2. 重新部署步骤

#### 方法一：通过 Render.com 控制台
1. 登录 [Render.com](https://render.com)
2. 进入您的服务 `-fast-signal` (srv-d2t5v73uibrs73efuab0)
3. 点击 "Manual Deploy" 按钮
4. 选择 "Deploy latest commit"
5. 等待部署完成

#### 方法二：通过 Git 推送
```bash
cd fast-transfer-web/fast-signal-server
git add .
git commit -m "Fix server deployment - add file upload APIs"
git push origin main
```

### 3. 验证部署
部署完成后，测试以下端点：
- 健康检查：`https://fast-signal.onrender.com/health`
- 文件上传：`https://fast-signal.onrender.com/api/upload`
- 文件下载：`https://fast-signal.onrender.com/api/download/:fileId/:shareCode`

### 4. 预期结果
部署成功后，您应该看到：
- 服务状态变为 "Live"
- 健康检查返回正常状态
- 文件上传功能正常工作

## 故障排除

如果部署仍然失败，请检查：
1. Node.js 版本是否兼容（需要 >= 18.0.0）
2. 依赖包是否正确安装
3. 服务器日志中的具体错误信息

## 联系支持
如果问题持续存在，请提供：
- Render.com 服务 ID: `srv-d2t5v73uibrs73efuab0`
- 部署日志
- 错误信息截图
