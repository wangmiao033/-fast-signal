// 服务器端文件存储模块
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

class FileStorage {
    constructor() {
        this.storageDir = path.join(__dirname, 'file-storage');
        this.metaDir = path.join(__dirname, 'file-meta');
        
        // 确保存储目录存在
        if (!fs.existsSync(this.storageDir)) {
            fs.mkdirSync(this.storageDir, { recursive: true });
        }
        if (!fs.existsSync(this.metaDir)) {
            fs.mkdirSync(this.metaDir, { recursive: true });
        }
    }

    // 生成文件ID和分享码
    generateFileId() {
        return crypto.randomBytes(8).toString('hex');
    }

    generateShareCode() {
        return crypto.randomBytes(12).toString('hex');
    }

    // 保存文件
    async saveFile(fileData, originalName, fileSize) {
        const fileId = this.generateFileId();
        const shareCode = this.generateShareCode();
        const fileName = `${fileId}.dat`;
        const filePath = path.join(this.storageDir, fileName);
        const metaPath = path.join(this.metaDir, `${fileId}.json`);

        // 保存文件数据
        fs.writeFileSync(filePath, fileData);

        // 保存元数据
        const metadata = {
            fileId,
            shareCode,
            originalName,
            fileSize,
            uploadTime: new Date().toISOString(),
            expireTime: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(), // 3天后过期
            downloadCount: 0
        };

        fs.writeFileSync(metaPath, JSON.stringify(metadata, null, 2));

        return metadata;
    }

    // 获取文件信息
    getFileInfo(fileId, shareCode) {
        const metaPath = path.join(this.metaDir, `${fileId}.json`);
        
        if (!fs.existsSync(metaPath)) {
            return null;
        }

        const metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        
        // 验证分享码
        if (metadata.shareCode !== shareCode) {
            return null;
        }

        // 检查是否过期
        if (new Date(metadata.expireTime) < new Date()) {
            return null;
        }

        return metadata;
    }

    // 获取文件数据
    getFileData(fileId) {
        const filePath = path.join(this.storageDir, `${fileId}.dat`);
        
        if (!fs.existsSync(filePath)) {
            return null;
        }

        return fs.readFileSync(filePath);
    }

    // 增加下载次数
    incrementDownloadCount(fileId) {
        const metaPath = path.join(this.metaDir, `${fileId}.json`);
        
        if (fs.existsSync(metaPath)) {
            const metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
            metadata.downloadCount++;
            fs.writeFileSync(metaPath, JSON.stringify(metadata, null, 2));
        }
    }

    // 删除文件
    deleteFile(fileId) {
        const filePath = path.join(this.storageDir, `${fileId}.dat`);
        const metaPath = path.join(this.metaDir, `${fileId}.json`);

        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        if (fs.existsSync(metaPath)) {
            fs.unlinkSync(metaPath);
        }
    }

    // 清理过期文件
    cleanupExpiredFiles() {
        const files = fs.readdirSync(this.metaDir);
        const now = new Date();

        files.forEach(file => {
            if (file.endsWith('.json')) {
                const metaPath = path.join(this.metaDir, file);
                const metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
                
                if (new Date(metadata.expireTime) < now) {
                    const fileId = metadata.fileId;
                    this.deleteFile(fileId);
                    console.log(`已清理过期文件: ${fileId}`);
                }
            }
        });
    }
}

module.exports = FileStorage;
