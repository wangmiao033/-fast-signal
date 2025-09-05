// 极速传 - 优化版
class FastTransfer {
    constructor() {
        this.selectedFiles = [];
        this.uploadProgress = {};
        this.init();
    }

    init() {
        this.bindEvents();
        this.checkUrlParams();
    }

    bindEvents() {
        const fileInput = document.getElementById('fileInput');
        const uploadZone = document.getElementById('uploadZone');
        const uploadBtn = document.getElementById('uploadBtn');
        const copyBtn = document.getElementById('copyBtn');

        // 文件选择
        fileInput.addEventListener('change', (e) => this.handleFileSelect(e));

        // 拖拽上传
        uploadZone.addEventListener('dragover', (e) => this.handleDragOver(e));
        uploadZone.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        uploadZone.addEventListener('drop', (e) => this.handleDrop(e));
        uploadZone.addEventListener('click', () => fileInput.click());

        // 按钮事件
        uploadBtn.addEventListener('click', () => this.startUpload());
        copyBtn.addEventListener('click', () => this.copyShareLink());
    }

    checkUrlParams() {
        const urlParams = new URLSearchParams(window.location.search);
        const fileId = urlParams.get('file');
        if (fileId) {
            this.downloadFile(fileId);
        }
    }

    handleFileSelect(event) {
        const files = Array.from(event.target.files);
        this.addFiles(files);
    }

    handleDragOver(event) {
        event.preventDefault();
        event.currentTarget.classList.add('dragover');
    }

    handleDragLeave(event) {
        event.preventDefault();
        event.currentTarget.classList.remove('dragover');
    }

    handleDrop(event) {
        event.preventDefault();
        event.currentTarget.classList.remove('dragover');
        const files = Array.from(event.dataTransfer.files);
        this.addFiles(files);
    }

    addFiles(files) {
        const maxSize = 2 * 1024 * 1024 * 1024; // 2GB
        const validFiles = files.filter(file => {
            if (file.size > maxSize) {
                this.showStatus(`文件 ${file.name} 超过2GB限制`, 'error');
                return false;
            }
            return true;
        });

        this.selectedFiles = [...this.selectedFiles, ...validFiles];
        this.updateFileList();

        if (validFiles.length > 0) {
            this.showStatus(`已添加 ${validFiles.length} 个文件`, 'success');
            document.getElementById('uploadBtn').disabled = false;
        }
    }

    updateFileList() {
        const fileList = document.getElementById('fileList');
        const selectedFiles = document.getElementById('selectedFiles');
        const uploadBtn = document.getElementById('uploadBtn');

        if (this.selectedFiles.length === 0) {
            fileList.style.display = 'none';
            uploadBtn.disabled = true;
            return;
        }

        fileList.style.display = 'block';
        uploadBtn.disabled = false;

        selectedFiles.innerHTML = this.selectedFiles.map((file, index) => `
            <div class="file-item">
                <div class="file-info">
                    <div class="file-name">${this.truncateFileName(file.name, 30)}</div>
                    <div class="file-size">${this.formatFileSize(file.size)}</div>
                    <div class="file-progress" id="progress${index}" style="display: none;">
                        <div class="file-progress-fill" id="progressFill${index}"></div>
                    </div>
                </div>
            </div>
        `).join('');
    }

    truncateFileName(name, maxLength) {
        if (name.length <= maxLength) return name;
        const ext = name.split('.').pop();
        const nameWithoutExt = name.substring(0, name.lastIndexOf('.'));
        const truncated = nameWithoutExt.substring(0, maxLength - ext.length - 4);
        return `${truncated}...${ext}`;
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    async startUpload() {
        if (this.selectedFiles.length === 0) {
            this.showStatus('请先选择文件', 'error');
            return;
        }

        const uploadBtn = document.getElementById('uploadBtn');
        uploadBtn.disabled = true;
        uploadBtn.innerHTML = '<span class="loading"></span> 上传中...';

        try {
            const uploadResults = [];
            
            for (let i = 0; i < this.selectedFiles.length; i++) {
                const file = this.selectedFiles[i];
                const result = await this.uploadFile(file, i);
                uploadResults.push(result);
            }

            this.generateShareLink(uploadResults);
            uploadBtn.innerHTML = '上传完成';
            uploadBtn.classList.add('btn-success');

        } catch (error) {
            this.showStatus('上传失败: ' + error.message, 'error');
            uploadBtn.disabled = false;
            uploadBtn.innerHTML = '开始上传';
        }
    }

    uploadFile(file, index) {
        return new Promise((resolve, reject) => {
            // 显示进度条
            const progressElement = document.getElementById(`progress${index}`);
            const progressFillElement = document.getElementById(`progressFill${index}`);
            progressElement.style.display = 'block';

            // 模拟上传进度
            let progress = 0;
            const interval = setInterval(() => {
                progress += Math.random() * 15 + 5; // 更快的进度
                if (progress > 100) progress = 100;

                progressFillElement.style.width = progress + '%';

                if (progress >= 100) {
                    clearInterval(interval);
                    
                    // 生成文件ID
                    const fileId = this.generateFileId();
                    
                    // 存储文件到本地存储
                    const fileData = {
                        id: fileId,
                        name: file.name,
                        size: file.size,
                        type: file.type,
                        data: null,
                        uploadTime: new Date().toISOString()
                    };

                    // 读取文件
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        fileData.data = e.target.result;
                        localStorage.setItem('file_' + fileId, JSON.stringify(fileData));
                        resolve({ fileId, fileName: file.name });
                    };
                    reader.onerror = () => reject(new Error('文件读取失败'));
                    reader.readAsDataURL(file);
                }
            }, 50); // 更快的更新频率
        });
    }

    generateFileId() {
        return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    }

    generateShareLink(uploadResults) {
        if (uploadResults.length === 0) {
            this.showStatus('没有文件上传成功', 'error');
            return;
        }

        const shareUrl = `${window.location.origin}${window.location.pathname}?file=${uploadResults[0].fileId}`;
        document.getElementById('shareLink').value = shareUrl;

        // 显示分享区域
        document.getElementById('shareSection').classList.add('show');

        // 生成二维码
        if (typeof QRCode !== 'undefined') {
            QRCode.toCanvas(document.getElementById('qrcode'), shareUrl, { 
                width: 150,
                margin: 1,
                color: {
                    dark: '#333333',
                    light: '#FFFFFF'
                }
            }, (error) => {
                if (error) console.error('二维码生成失败:', error);
            });
        }

        this.showStatus('文件上传成功！', 'success');
    }

    copyShareLink() {
        const shareLink = document.getElementById('shareLink');
        shareLink.select();
        document.execCommand('copy');
        this.showStatus('分享链接已复制', 'success');
    }

    downloadFile(fileId) {
        const fileData = localStorage.getItem('file_' + fileId);
        if (!fileData) {
            this.showStatus('文件不存在或已过期', 'error');
            return;
        }

        try {
            const file = JSON.parse(fileData);
            const link = document.createElement('a');
            link.href = file.data;
            link.download = file.name;
            link.click();
            this.showStatus(`正在下载: ${file.name}`, 'success');
        } catch (error) {
            this.showStatus('文件下载失败', 'error');
        }
    }

    showStatus(message, type = 'info') {
        // 移除现有消息
        const existingMessage = document.querySelector('.status-message');
        if (existingMessage) {
            existingMessage.remove();
        }

        const statusDiv = document.createElement('div');
        statusDiv.className = `status-message status-${type}`;
        statusDiv.textContent = message;

        document.body.appendChild(statusDiv);

        // 自动移除
        setTimeout(() => {
            if (statusDiv.parentNode) {
                statusDiv.parentNode.removeChild(statusDiv);
            }
        }, 3000);
    }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    new FastTransfer();
});

// 如果是文件下载页面
window.addEventListener('load', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const fileId = urlParams.get('file');
    
    if (fileId) {
        document.querySelector('.container').innerHTML = `
            <div class="header">
                <h1>📥 文件下载</h1>
                <p>正在准备下载文件...</p>
            </div>
            <div class="content" style="text-align: center; padding: 60px 20px;">
                <div class="upload-icon">📁</div>
                <div class="upload-text">文件下载中...</div>
            </div>
        `;
        
        setTimeout(() => {
            const app = new FastTransfer();
            app.downloadFile(fileId);
        }, 500);
    }
});

