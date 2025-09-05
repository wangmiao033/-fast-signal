const express = require('express');
const multer = require('multer');
const cors = require('cors');
const FileStorage = require('./server-storage');

const app = express();
const fileStorage = new FileStorage();

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// 配置multer用于文件上传
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 2 * 1024 * 1024 * 1024 // 2GB限制
    }
});

// 上传文件API
app.post('/api/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: '没有文件上传' });
        }

        const { originalname, buffer, size } = req.file;
        const metadata = await fileStorage.saveFile(buffer, originalname, size);

        res.json({
            success: true,
            fileId: metadata.fileId,
            shareCode: metadata.shareCode,
            originalName: metadata.originalName,
            fileSize: metadata.fileSize,
            uploadTime: metadata.uploadTime,
            expireTime: metadata.expireTime,
            shareUrl: `${req.protocol}://${req.get('host')}/${metadata.fileId}#${metadata.shareCode}`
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
        const metadata = fileStorage.getFileInfo(fileId, shareCode);

        if (!metadata) {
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
        const metadata = fileStorage.getFileInfo(fileId, shareCode);

        if (!metadata) {
            return res.status(404).json({ error: '文件不存在或已过期' });
        }

        const fileData = fileStorage.getFileData(fileId);
        if (!fileData) {
            return res.status(404).json({ error: '文件数据不存在' });
        }

        // 增加下载次数
        fileStorage.incrementDownloadCount(fileId);

        res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(metadata.originalName)}"`);
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Length', fileData.length);
        res.send(fileData);
    } catch (error) {
        console.error('下载错误:', error);
        res.status(500).json({ error: '下载失败' });
    }
});

// 删除文件API
app.delete('/api/file/:fileId/:shareCode', (req, res) => {
    try {
        const { fileId, shareCode } = req.params;
        const metadata = fileStorage.getFileInfo(fileId, shareCode);

        if (!metadata) {
            return res.status(404).json({ error: '文件不存在或已过期' });
        }

        fileStorage.deleteFile(fileId);
        res.json({ success: true, message: '文件已删除' });
    } catch (error) {
        console.error('删除错误:', error);
        res.status(500).json({ error: '删除失败' });
    }
});

// 定期清理过期文件
setInterval(() => {
    fileStorage.cleanupExpiredFiles();
}, 60 * 60 * 1000); // 每小时清理一次

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`文件存储服务器运行在端口 ${PORT}`);
});
