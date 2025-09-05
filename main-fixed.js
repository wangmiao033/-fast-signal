// 极速传 - 点对点文件传输应用
let ws = null;
let peerConnection = null;
let dataChannel = null;
let selectedFiles = [];
let currentRoomCode = null;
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
  createRoom: document.getElementById('createRoom'),
  startSend: document.getElementById('startSend'),
  roomInfo: document.getElementById('roomInfo'),
  roomCode: document.getElementById('roomCode'),
  shareLink: document.getElementById('shareLink'),
  qrcode: document.getElementById('qrcode'),
  progressArea: document.getElementById('progressArea'),
  progressFill: document.getElementById('progressFill'),
  progressText: document.getElementById('progressText'),
  joinCode: document.getElementById('joinCode'),
  joinRoom: document.getElementById('joinRoom'),
  connectionStatus: document.getElementById('connectionStatus'),
  receivedFiles: document.getElementById('receivedFiles'),
  statusMessages: document.getElementById('statusMessages')
};

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  initializeEventListeners();
  checkUrlParams();
});

// 事件监听器
function initializeEventListeners() {
  // 文件选择
  elements.fileInput.addEventListener('change', handleFileSelect);
  
  // 拖拽上传
  elements.fileUploadArea.addEventListener('dragover', handleDragOver);
  elements.fileUploadArea.addEventListener('drop', handleDrop);
  elements.fileUploadArea.addEventListener('click', () => elements.fileInput.click());
  
  // 按钮事件
  elements.createRoom.addEventListener('click', createRoom);
  elements.startSend.addEventListener('click', startSending);
  elements.joinRoom.addEventListener('click', joinRoom);
  
  // 输入框事件
  elements.joinCode.addEventListener('input', validateJoinCode);
  elements.joinCode.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') joinRoom();
  });
}

// 检查URL参数
function checkUrlParams() {
  const urlParams = new URLSearchParams(window.location.search);
  const code = urlParams.get('code');
  if (code) {
    elements.joinCode.value = code;
    showStatus('检测到分享链接，请点击加入房间', 'info');
  }
}

// 文件选择处理
function handleFileSelect(event) {
  const files = Array.from(event.target.files);
  addFiles(files);
}

// 拖拽处理
function handleDragOver(event) {
  event.preventDefault();
  elements.fileUploadArea.style.borderColor = '#667eea';
}

function handleDrop(event) {
  event.preventDefault();
  elements.fileUploadArea.style.borderColor = '#e9ecef';
  const files = Array.from(event.dataTransfer.files);
  addFiles(files);
}

// 添加文件
function addFiles(files) {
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
  elements.startSend.disabled = selectedFiles.length === 0;
}

// 更新文件列表
function updateFileList() {
  if (selectedFiles.length === 0) {
    elements.fileList.style.display = 'none';
    return;
  }
  
  elements.fileList.style.display = 'block';
  elements.selectedFiles.innerHTML = selectedFiles.map((file, index) => 
    `<div class="file-item">
      <span>${file.name} (${formatFileSize(file.size)})</span>
      <button onclick="removeFile(${index})" style="background: #dc3545; padding: 4px 8px; font-size: 12px;">删除</button>
    </div>`
  ).join('');
}

// 删除文件
function removeFile(index) {
  selectedFiles.splice(index, 1);
  updateFileList();
  elements.startSend.disabled = selectedFiles.length === 0;
}

// 格式化文件大小
function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// 创建房间
function createRoom() {
  currentRoomCode = Math.floor(100000 + Math.random() * 900000);
  elements.roomCode.textContent = currentRoomCode;
  
  const link = window.location.origin + window.location.pathname + '?code=' + currentRoomCode;
  elements.shareLink.href = link;
  elements.shareLink.textContent = '分享链接: ' + link;
  
  elements.roomInfo.style.display = 'block';
  
  // 生成二维码
  if (typeof QRCode !== 'undefined') {
    QRCode.toCanvas(elements.qrcode, link, { width: 200 }, (error) => {
      if (error) console.error('二维码生成失败:', error);
    });
  }
  
  // 连接信令服务器
  connectToSignalingServer();
  
  showStatus('房间已创建，等待接收方加入...', 'info');
}

// 加入房间
function joinRoom() {
  const code = elements.joinCode.value.trim();
  if (!code || code.length !== 6) {
    showStatus('请输入6位接收码', 'error');
    return;
  }
  
  currentRoomCode = code;
  connectToSignalingServer();
  showStatus('正在加入房间...', 'info');
}

// 连接信令服务器
function connectToSignalingServer() {
  // 使用 wss 协议用于生产环境，ws 用于开发环境
  const wsUrl = window.location.protocol === 'https:' 
    ? 'wss://fast-signal-server.netlify.app' 
    : 'ws://localhost:8787';
  
  try {
    ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      showStatus('已连接到服务器', 'success');
      if (currentRoomCode) {
        ws.send(JSON.stringify({ type: 'join', code: currentRoomCode }));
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
      showStatus('连接服务器失败，请检查服务器是否运行', 'error');
      console.error('WebSocket error:', error);
    };
  } catch (error) {
    showStatus('无法连接到服务器', 'error');
    console.error('连接错误:', error);
  }
}

// 处理信令消息
function handleSignalingMessage(message) {
  switch (message.type) {
    case 'joined':
      showStatus(`已加入房间，当前人数: ${message.count || 1}`, 'success');
      elements.connectionStatus.style.display = 'block';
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
    if (event.candidate) {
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

// 创建Offer
async function createOffer() {
  try {
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    ws.send(JSON.stringify({ type: 'offer', offer }));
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
    ws.send(JSON.stringify({ type: 'answer', answer }));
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

// 开始发送
function startSending() {
  if (!isConnected || selectedFiles.length === 0) return;
  
  elements.progressArea.style.display = 'block';
  sendFiles();
}

// 发送文件
async function sendFiles() {
  for (let i = 0; i < selectedFiles.length; i++) {
    const file = selectedFiles[i];
    await sendFile(file, i);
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
  receivedFiles[message.index] = {
    name: message.name,
    size: message.size,
    receivedChunks: 0,
    totalChunks: Math.ceil(message.size / (64 * 1024))
  };
  
  receivedFileBuffers[message.index] = [];
  
  updateReceivedFilesList();
  showStatus(`开始接收文件: ${message.name}`, 'info');
}

// 处理文件块
function handleFileChunk(message) {
  if (!receivedFiles[message.index]) return;
  
  receivedFileBuffers[message.index][message.chunkIndex] = new Uint8Array(message.data);
  receivedFiles[message.index].receivedChunks++;
  
  const progress = (receivedFiles[message.index].receivedChunks / receivedFiles[message.index].totalChunks) * 100;
  updateFileProgress(message.index, progress);
}

// 处理文件完成
function handleFileComplete(message) {
  if (!receivedFiles[message.index]) return;
  
  const fileInfo = receivedFiles[message.index];
  const chunks = receivedFileBuffers[message.index];
  
  // 合并所有块
  const totalSize = fileInfo.size;
  const uint8Array = new Uint8Array(totalSize);
  let offset = 0;
  
  for (const chunk of chunks) {
    if (chunk) {
      uint8Array.set(chunk, offset);
      offset += chunk.length;
    }
  }
  
  // 创建Blob并下载
  const blob = new Blob([uint8Array]);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileInfo.name;
  a.click();
  URL.revokeObjectURL(url);
  
  showStatus(`文件 ${fileInfo.name} 接收完成`, 'success');
  updateFileProgress(message.index, 100);
}

// 更新接收文件列表
function updateReceivedFilesList() {
  const files = Object.values(receivedFiles);
  if (files.length === 0) {
    elements.receivedFiles.innerHTML = '<p style="text-align: center; color: #999;">等待接收文件...</p>';
    return;
  }
  
  elements.receivedFiles.innerHTML = files.map((file, index) => 
    `<div class="file-item">
      <span>${file.name} (${formatFileSize(file.size)})</span>
      <div class="progress-bar" style="width: 100px; height: 4px;">
        <div class="progress-fill" id="fileProgress${index}" style="width: 0%;"></div>
      </div>
    </div>`
  ).join('');
}

// 更新文件进度
function updateFileProgress(index, progress) {
  const progressElement = document.getElementById(`fileProgress${index}`);
  if (progressElement) {
    progressElement.style.width = progress + '%';
  }
}

// 验证加入码
function validateJoinCode() {
  const code = elements.joinCode.value;
  elements.joinRoom.disabled = !/^\d{6}$/.test(code);
}

// 显示状态消息
function showStatus(message, type = 'info') {
  const statusDiv = document.createElement('div');
  statusDiv.className = `status ${type}`;
  statusDiv.textContent = message;
  
  elements.statusMessages.appendChild(statusDiv);
  
  // 自动移除旧消息
  const messages = elements.statusMessages.children;
  if (messages.length > 5) {
    elements.statusMessages.removeChild(messages[0]);
  }
  
  // 滚动到最新消息
  statusDiv.scrollIntoView({ behavior: 'smooth' });
}

// 页面卸载时清理
window.addEventListener('beforeunload', () => {
  if (ws) {
    ws.close();
  }
  if (peerConnection) {
    peerConnection.close();
  }
});
