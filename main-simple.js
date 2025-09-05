// 极速传 - 简化版（参考UpFile.live设计）
let selectedFiles = [];
let uploadProgress = {};

// DOM 元素
const elements = {
    fileInput: document.getElementById('fileInput'),
    uploadArea: document.getElementById('uploadArea'),
    fileList: document.getElementById('fileList'),
    selectedFiles: document.getElementById('selectedFiles'),
    uploadBtn: document.getElementById('uploadBtn'),
    shareSection: document.getElementById('shareSection'),
    shareLink: document.getElementById('shareLink'),
    copyBtn: document.getElementById('copyBtn'),
    qrcode: document.getElementById('qrcode')
};

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    checkUrlParams();
});

// 初始化事件监听器
function initializeEventListeners() {
    // 文件选择
    elements.fileInput.addEventListener('change', handleFileSelect);
    
    // 拖拽上传
    elements.uploadArea.addEventListener('dragover', handleDragOver);
    elements.uploadArea.addEventListener('dragleave', handleDragLeave);
    elements.uploadArea.addEventListener('drop', handleDrop);
    elements.uploadArea.addEventListener('click', () => elements.fileInput.click());
    
    // 按钮事件
    elements.uploadBtn.addEventListener('click', startUpload);
    elements.copyBtn.addEventListener('click', copyShareLink);
}

// 检查URL参数
function checkUrlParams() {
    const urlParams = new URLSearchParams(window.location.search);
    const fileId = urlParams.get('file');
    if (fileId) {
        // 如果是文件下载链接，直接下载
        downloadFile(fileId);
    }
}

// 处理文件选择
function handleFileSelect(event) {
    const files = Array.from(event.target.files);
    addFiles(files);
}

// 处理拖拽
function handleDragOver(event) {
    event.preventDefault();
    elements.uploadArea.classList.add('dragover');
}

function handleDragLeave(event) {
    event.preventDefault();
    elements.uploadArea.classList.remove('dragover');
}

function handleDrop(event) {
    event.preventDefault();
    elements.uploadArea.classList.remove('dragover');
    
    const files = Array.from(event.dataTransfer.files);
    addFiles(files);
}

// 添加文件
function addFiles(files) {
    // 检查文件大小
    const maxSize = 2 * 1024 * 1024 * 1024; // 2GB
    const validFiles = files.filter(file => {
        if (file.size > maxSize) {
            showStatus(`文件 ${file.name} 超过2GB限制`, 'error');
            return false;
        }
        return true;
    });
    
    selectedFiles = [...selectedFiles, ...validFiles];
    updateFileList();
    
    if (validFiles.length > 0) {
        showStatus(`已添加 ${validFiles.length} 个文件`, 'success');
        elements.uploadBtn.disabled = false;
    }
}

// 更新文件列表
function updateFileList() {
    if (selectedFiles.length === 0) {
        elements.fileList.style.display = 'none';
        elements.uploadBtn.disabled = true;
        return;
    }
    
    elements.fileList.style.display = 'block';
    elements.uploadBtn.disabled = false;
    
    elements.selectedFiles.innerHTML = selectedFiles.map((file, index) => `
        <div class="file-item">
            <div>
                <div class="file-name">${file.name}</div>
                <div class="file-size">${formatFileSize(file.size)}</div>
                <div class="file-progress" id="progress${index}" style="display: none;">
                    <div class="file-progress-fill" id="progressFill${index}"></div>
                </div>
            </div>
        </div>
    `).join('');
}

// 格式化文件大小
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// 开始上传
async function startUpload() {
    if (selectedFiles.length === 0) {
        showStatus('请先选择文件', 'error');
        return;
    }
    
    elements.uploadBtn.disabled = true;
    elements.uploadBtn.textContent = '上传中...';
    
    try {
        // 模拟上传过程
        const uploadResults = [];
        
        for (let i = 0; i < selectedFiles.length; i++) {
            const file = selectedFiles[i];
            const result = await uploadFile(file, i);
            uploadResults.push(result);
        }
        
        // 生成分享链接
        generateShareLink(uploadResults);
        
    } catch (error) {
        showStatus('上传失败: ' + error.message, 'error');
        elements.uploadBtn.disabled = false;
        elements.uploadBtn.textContent = '开始上传';
    }
}

// 上传单个文件
async function uploadFile(file, index) {
    return new Promise((resolve, reject) => {
        // 显示进度条
        const progressElement = document.getElementById(`progress${index}`);
        const progressFillElement = document.getElementById(`progressFill${index}`);
        progressElement.style.display = 'block';
        
        // 模拟上传进度
        let progress = 0;
        const interval = setInterval(() => {
            progress += Math.random() * 20;
            if (progress > 100) progress = 100;
            
            progressFillElement.style.width = progress + '%';
            
            if (progress >= 100) {
                clearInterval(interval);
                
                // 生成文件ID
                const fileId = generateFileId();
                
                // 存储文件到本地存储（模拟服务器）
                const fileData = {
                    id: fileId,
                    name: file.name,
                    size: file.size,
                    type: file.type,
                    data: null, // 实际应用中这里会是文件数据
                    uploadTime: new Date().toISOString()
                };
                
                // 模拟读取文件
                const reader = new FileReader();
                reader.onload = function(e) {
                    fileData.data = e.target.result;
                    localStorage.setItem('file_' + fileId, JSON.stringify(fileData));
                    resolve({ fileId, fileName: file.name });
                };
                reader.readAsDataURL(file);
            }
        }, 100);
    });
}

// 生成文件ID
function generateFileId() {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

// 生成分享链接
function generateShareLink(uploadResults) {
    if (uploadResults.length === 0) {
        showStatus('没有文件上传成功', 'error');
        return;
    }
    
    // 生成分享链接
    const shareUrl = `${window.location.origin}${window.location.pathname}?file=${uploadResults[0].fileId}`;
    elements.shareLink.value = shareUrl;
    
    // 显示分享区域
    elements.shareSection.classList.add('show');
    
    // 生成二维码
    if (typeof QRCode !== 'undefined') {
        QRCode.toCanvas(elements.qrcode, shareUrl, { width: 200 }, (error) => {
            if (error) console.error('二维码生成失败:', error);
        });
    }
    
    showStatus('文件上传成功！', 'success');
    elements.uploadBtn.textContent = '上传完成';
}

// 复制分享链接
function copyShareLink() {
    elements.shareLink.select();
    document.execCommand('copy');
    showStatus('分享链接已复制到剪贴板', 'success');
}

// 下载文件
function downloadFile(fileId) {
    const fileData = localStorage.getItem('file_' + fileId);
    if (!fileData) {
        showStatus('文件不存在或已过期', 'error');
        return;
    }
    
    try {
        const file = JSON.parse(fileData);
        
        // 创建下载链接
        const link = document.createElement('a');
        link.href = file.data;
        link.download = file.name;
        link.click();
        
        showStatus(`正在下载: ${file.name}`, 'success');
        
    } catch (error) {
        showStatus('文件下载失败', 'error');
    }
}

// 显示状态消息
function showStatus(message, type = 'info') {
    // 移除现有消息
    const existingMessage = document.querySelector('.status-message');
    if (existingMessage) {
        existingMessage.remove();
    }
    
    const statusDiv = document.createElement('div');
    statusDiv.className = `status-message status-${type}`;
    statusDiv.textContent = message;
    
    document.body.appendChild(statusDiv);
    
    // 3秒后自动移除
    setTimeout(() => {
        if (statusDiv.parentNode) {
            statusDiv.parentNode.removeChild(statusDiv);
        }
    }, 3000);
}

// 页面加载完成后的处理
window.addEventListener('load', () => {
    // 检查是否是文件下载页面
    const urlParams = new URLSearchParams(window.location.search);
    const fileId = urlParams.get('file');
    
    if (fileId) {
        // 显示下载界面
        document.querySelector('.container').innerHTML = `
            <h1>📥 文件下载</h1>
            <p class="subtitle">正在准备下载文件...</p>
            <div style="margin: 40px 0;">
                <div class="upload-icon">📁</div>
                <div class="upload-text">文件下载中...</div>
            </div>
        `;
        
        // 自动下载文件
        setTimeout(() => {
            downloadFile(fileId);
        }, 1000);
    }
});