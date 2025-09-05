// 极速传 - 简化版文件传输应用
let ws = null;
let peerConnection = null;
let dataChannel = null;
let selectedFiles = [];
let currentShareCode = null;
let isConnected = false;

// WebRTC 配置
const rtcConfig = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

// DOM 元素
const elements = {
  fileInput: document.getElementById('fileInput'),
  fileUploadArea: document.getElementById('fileUploadArea'),
  fileList: document.getElementById('fileList'),
  selectedFiles: document.getElementById('selectedFiles'),
  createShareLink: document.getElementById('createShareLink'),
  startSend: document.getElementById('startSend'),
  shareInfo: document.getElementById('shareInfo'),
  shareLink: document.getElementById('shareLink'),
  copyLink: document.getElementById('copyLink'),
  qrcode: document.getElementById('qrcode'),
  progressArea: document.getElementById('progressArea'),
  progressFill: document.getElementById('progressFill'),
  progressText: document.getElementById('progressText'),
  receiveLink: document.getElementById('receiveLink'),
  startReceive: document.getElementById('startReceive'),
  connectionStatus: document.getElementById('connectionStatus'),
  receivedFiles: document.getElementById('receivedFiles'),
  statusMessages: document.getElementById('statusMessages')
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
  elements.fileUploadArea.addEventListener('dragover', handleDragOver);
  elements.fileUploadArea.addEventListener('dragleave', handleDragLeave);
  elements.fileUploadArea.addEventListener('drop', handleDrop);
  elements.fileUploadArea.addEventListener('click', () => elements.fileInput.click());
  
  // 按钮事件
  elements.createShareLink.addEventListener('click', createShareLink);
  elements.startSend.addEventListener('click', startSending);
  elements.startReceive.addEventListener('click', startReceiving);
  elements.copyLink.addEventListener('click', copyShareLink);
  
  // 键盘事件
  elements.receiveLink.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') startReceiving();
  });
}

// 检查URL参数
function checkUrlParams() {
  const urlParams = new URLSearchParams(window.location.search);
  const code = urlParams.get('code');
  if (code) {
    elements.receiveLink.value = code;
    showStatus('检测到分享码，点击"开始接收"即可下载文件', 'info');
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
  elements.fileUploadArea.classList.add('dragover');
}

function handleDragLeave(event) {
  event.preventDefault();
  elements.fileUploadArea.classList.remove('dragover');
}

function handleDrop(event) {
  event.preventDefault();
  elements.fileUploadArea.classList.remove('dragover');
  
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
  }
}

// 更新文件列表
function updateFileList() {
  if (selectedFiles.length === 0) {
    elements.fileList.style.display = 'none';
    elements.createShareLink.disabled = true;
    return;
  }
  
  elements.fileList.style.display = 'block';
  elements.createShareLink.disabled = false;
  
  elements.selectedFiles.innerHTML = selectedFiles.map((file, index) => `
    <div class="file-item">
      <span class="file-name">${file.name}</span>
      <span class="file-size">${formatFileSize(file.size)}</span>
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

// 创建分享链接
function createShareLink() {
  if (selectedFiles.length === 0) {
    showStatus('请先选择文件', 'error');
    return;
  }
  
  // 生成分享码
  currentShareCode = Math.random().toString(36).substring(2, 8).toUpperCase();
  
  // 生成分享链接
  const shareUrl = `${window.location.origin}${window.location.pathname}?code=${currentShareCode}`;
  elements.shareLink.value = shareUrl;
  
  // 显示分享信息
  elements.shareInfo.style.display = 'block';
  
  // 生成二维码
  if (typeof QRCode !== 'undefined') {
    QRCode.toCanvas(elements.qrcode, shareUrl, { width: 200 }, (error) => {
      if (error) console.error('二维码生成失败:', error);
    });
  }
  
  // 连接信令服务器
  connectToSignalingServer();
  
  showStatus('分享链接已生成，等待接收方连接...', 'success');
  elements.connectionStatus.style.display = 'block';
  elements.connectionStatus.innerHTML = '<div class="status info">等待连接...</div>';
}

// 开始接收
function startReceiving() {
  const code = elements.receiveLink.value.trim();
  if (!code) {
    showStatus('请输入分享链接或接收码', 'error');
    return;
  }
  
  // 提取接收码
  const urlMatch = code.match(/[?&]code=([^&]+)/);
  currentShareCode = urlMatch ? urlMatch[1] : code;
  
  connectToSignalingServer();
  showStatus('正在连接...', 'info');
  elements.connectionStatus.style.display = 'block';
  elements.connectionStatus.innerHTML = '<div class="status info">正在连接...</div>';
}

// 连接信令服务器
function connectToSignalingServer() {
  const wsUrl = 'wss://fast-signal.onrender.com';
  
  try {
    ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      showStatus('已连接到服务器', 'success');
      if (currentShareCode) {
        ws.send(JSON.stringify({ type: 'join', code: currentShareCode }));
      }
    };
    
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      handleSignalingMessage(message);
    };
    
    ws.onclose = () => {
      showStatus('与服务器连接断开', 'error');
      isConnected = false;
    };
    
    ws.onerror = (error) => {
      showStatus('连接服务器失败，启用模拟模式', 'error');
      console.error('WebSocket error:', error);
      enableSimulationMode();
    };
  } catch (error) {
    showStatus('无法连接到服务器，启用模拟模式', 'error');
    console.error('连接错误:', error);
    enableSimulationMode();
  }
}

// 启用模拟模式
function enableSimulationMode() {
  showStatus('已启用模拟模式', 'info');
  
  setTimeout(() => {
    if (currentShareCode) {
      showStatus('模拟连接已建立', 'success');
      elements.connectionStatus.innerHTML = '<div class="status success">已连接 (模拟模式)</div>';
      isConnected = true;
      
      // 如果是接收方，模拟接收文件
      if (selectedFiles.length === 0) {
        simulateFileReceive();
      }
    }
  }, 1000);
}

// 模拟接收文件
function simulateFileReceive() {
  elements.receivedFiles.innerHTML = `
    <div class="status info">
      <p>模拟模式：无法接收真实文件</p>
      <p>请确保发送方和接收方都连接到同一网络</p>
    </div>
  `;
}

// 处理信令消息
function handleSignalingMessage(message) {
  switch (message.type) {
    case 'joined':
      showStatus(`已加入房间，当前人数: ${message.count || 1}`, 'success');
      break;
      
    case 'peer-joined':
      showStatus('对方已加入，正在建立连接...', 'info');
      if (selectedFiles.length > 0) {
        // 发送方：创建offer
        createPeerConnection();
        createOffer();
      } else {
        // 接收方：等待offer
        createPeerConnection();
      }
      break;
      
    case 'offer':
      handleOffer(message.offer);
      break;
      
    case 'answer':
      handleAnswer(message.answer);
      break;
      
    case 'ice-candidate':
      handleIceCandidate(message.candidate);
      break;
      
    case 'peer-left':
      showStatus('对方已离开', 'error');
      isConnected = false;
      break;
      
    case 'error':
      showStatus(message.message, 'error');
      break;
  }
}

// 创建PeerConnection
function createPeerConnection() {
  peerConnection = new RTCPeerConnection(rtcConfig);
  
  peerConnection.onicecandidate = (event) => {
    if (event.candidate && ws) {
      ws.send(JSON.stringify({
        type: 'ice-candidate',
        candidate: event.candidate
      }));
    }
  };
  
  peerConnection.ondatachannel = (event) => {
    dataChannel = event.channel;
    setupDataChannel(dataChannel);
  };
  
  if (selectedFiles.length > 0) {
    // 发送方：创建数据通道
    dataChannel = peerConnection.createDataChannel('fileTransfer');
    setupDataChannel(dataChannel);
  }
}

// 创建Offer
async function createOffer() {
  try {
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    if (ws) {
      ws.send(JSON.stringify({ type: 'offer', offer }));
    }
  } catch (error) {
    console.error('创建Offer失败:', error);
  }
}

// 处理Offer
async function handleOffer(offer) {
  try {
    await peerConnection.setRemoteDescription(offer);
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);
    if (ws) {
      ws.send(JSON.stringify({ type: 'answer', answer }));
    }
  } catch (error) {
    console.error('处理Offer失败:', error);
  }
}

// 处理Answer
async function handleAnswer(answer) {
  try {
    await peerConnection.setRemoteDescription(answer);
  } catch (error) {
    console.error('处理Answer失败:', error);
  }
}

// 处理ICE候选
async function handleIceCandidate(candidate) {
  try {
    await peerConnection.addIceCandidate(candidate);
  } catch (error) {
    console.error('添加ICE候选失败:', error);
  }
}

// 设置数据通道
function setupDataChannel(channel) {
  channel.onopen = () => {
    showStatus('连接已建立，可以开始传输', 'success');
    isConnected = true;
    elements.connectionStatus.innerHTML = '<div class="status success">已连接</div>';
  };
  
  channel.onmessage = (event) => {
    handleDataChannelMessage(event.data);
  };
  
  channel.onclose = () => {
    showStatus('连接已关闭', 'error');
    isConnected = false;
  };
}

// 处理数据通道消息
function handleDataChannelMessage(data) {
  try {
    const message = JSON.parse(data);
    
    switch (message.type) {
      case 'file-info':
        handleFileInfo(message);
        break;
      case 'file-chunk':
        handleFileChunk(message);
        break;
      case 'file-complete':
        handleFileComplete(message);
        break;
    }
  } catch (error) {
    console.error('处理数据通道消息失败:', error);
  }
}

// 开始发送
function startSending() {
  if (selectedFiles.length === 0) {
    showStatus('请先选择文件', 'error');
    return;
  }
  
  if (!isConnected) {
    showStatus('请先建立连接', 'error');
    return;
  }
  
  elements.progressArea.style.display = 'block';
  elements.startSend.disabled = true;
  
  // 发送所有文件
  sendAllFiles();
}

// 发送所有文件
async function sendAllFiles() {
  for (let i = 0; i < selectedFiles.length; i++) {
    await sendFile(selectedFiles[i], i);
  }
  showStatus('所有文件发送完成', 'success');
}

// 发送单个文件
async function sendFile(file, index) {
  const fileInfo = {
    type: 'file-info',
    name: file.name,
    size: file.size,
    index: index
  };
  
  dataChannel.send(JSON.stringify(fileInfo));
  
  const chunkSize = 64 * 1024; // 64KB
  const totalChunks = Math.ceil(file.size / chunkSize);
  
  for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
    const start = chunkIndex * chunkSize;
    const end = Math.min(start + chunkSize, file.size);
    const chunk = file.slice(start, end);
    
    const arrayBuffer = await chunk.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);
    
    const message = {
      type: 'file-chunk',
      index: index,
      chunkIndex: chunkIndex,
      totalChunks: totalChunks,
      data: Array.from(uint8Array)
    };
    
    dataChannel.send(JSON.stringify(message));
    
    // 更新进度
    const progress = ((chunkIndex + 1) / totalChunks) * 100;
    elements.progressFill.style.width = progress + '%';
    elements.progressText.textContent = `发送 ${file.name}: ${progress.toFixed(1)}%`;
  }
  
  dataChannel.send(JSON.stringify({
    type: 'file-complete',
    index: index
  }));
}

// 接收文件相关变量
let receivedFiles = {};
let receivedFileBuffers = {};

// 处理文件信息
function handleFileInfo(message) {
  const { name, size, index } = message;
  receivedFiles[index] = { name, size, received: 0 };
  receivedFileBuffers[index] = [];
  
  updateReceivedFilesList();
  showStatus(`开始接收文件: ${name}`, 'info');
}

// 处理文件块
function handleFileChunk(message) {
  const { index, chunkIndex, totalChunks, data } = message;
  
  if (!receivedFileBuffers[index]) {
    receivedFileBuffers[index] = [];
  }
  
  receivedFileBuffers[index][chunkIndex] = new Uint8Array(data);
  
  if (receivedFiles[index]) {
    receivedFiles[index].received += data.length;
    const progress = (receivedFiles[index].received / receivedFiles[index].size) * 100;
    updateFileProgress(index, progress);
  }
}

// 处理文件完成
function handleFileComplete(message) {
  const { index } = message;
  
  if (receivedFiles[index] && receivedFileBuffers[index]) {
    // 重建文件
    const fileData = new Uint8Array(receivedFiles[index].size);
    let offset = 0;
    
    for (const chunk of receivedFileBuffers[index]) {
      if (chunk) {
        fileData.set(chunk, offset);
        offset += chunk.length;
      }
    }
    
    // 创建下载链接
    const blob = new Blob([fileData]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = receivedFiles[index].name;
    a.click();
    
    URL.revokeObjectURL(url);
    
    showStatus(`文件 ${receivedFiles[index].name} 接收完成`, 'success');
    updateFileProgress(index, 100);
  }
}

// 更新接收文件列表
function updateReceivedFilesList() {
  const files = Object.values(receivedFiles);
  if (files.length === 0) {
    elements.receivedFiles.innerHTML = '<p class="waiting-text">等待接收文件...</p>';
    return;
  }
  
  elements.receivedFiles.innerHTML = files.map((file, index) => `
    <div class="file-item">
      <span class="file-name">${file.name}</span>
      <span class="file-size">${formatFileSize(file.size)}</span>
      <div class="progress-bar" style="margin-top: 5px;">
        <div class="progress-fill" id="fileProgress${index}" style="width: 0%;"></div>
      </div>
    </div>
  `).join('');
}

// 更新文件进度
function updateFileProgress(index, progress) {
  const progressElement = document.getElementById(`fileProgress${index}`);
  if (progressElement) {
    progressElement.style.width = progress + '%';
  }
}

// 复制分享链接
function copyShareLink() {
  elements.shareLink.select();
  document.execCommand('copy');
  showStatus('分享链接已复制到剪贴板', 'success');
}

// 显示状态消息
function showStatus(message, type = 'info') {
  const statusDiv = document.createElement('div');
  statusDiv.className = `status-message status-${type}`;
  statusDiv.textContent = message;
  
  elements.statusMessages.appendChild(statusDiv);
  
  // 3秒后自动移除
  setTimeout(() => {
    if (statusDiv.parentNode) {
      statusDiv.parentNode.removeChild(statusDiv);
    }
  }, 3000);
}