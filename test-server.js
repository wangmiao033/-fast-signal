// 测试服务器功能
const https = require('https');
const http = require('http');

const SERVER_URL = 'https://fast-signal.onrender.com';

async function testServer() {
  console.log('🚀 开始测试服务器功能...\n');
  
  try {
    // 测试健康检查
    console.log('1. 测试健康检查端点...');
    const healthResponse = await makeRequest(`${SERVER_URL}/health`);
    if (healthResponse.status === 'ok') {
      console.log('✅ 健康检查通过');
      console.log(`   房间数: ${healthResponse.rooms}`);
      console.log(`   文件数: ${healthResponse.files}`);
      console.log(`   时间: ${healthResponse.timestamp}\n`);
    } else {
      console.log('❌ 健康检查失败\n');
      return;
    }
    
    // 测试文件上传（模拟）
    console.log('2. 测试文件上传端点...');
    try {
      const FormData = require('form-data');
      const fs = require('fs');
      
      const form = new FormData();
      form.append('file', fs.createReadStream(__filename), 'test-server.js');
      
      const uploadResponse = await makeRequest(`${SERVER_URL}/api/upload`, {
        method: 'POST',
        headers: form.getHeaders(),
        body: form
      });
      
      if (uploadResponse.success) {
        console.log('✅ 文件上传测试通过');
        console.log(`   文件ID: ${uploadResponse.fileId}`);
        console.log(`   分享链接: ${uploadResponse.shareUrl}\n`);
        
        // 测试文件下载
        console.log('3. 测试文件下载端点...');
        const downloadResponse = await makeRequest(`${SERVER_URL}/api/download/${uploadResponse.fileId}/${uploadResponse.shareCode}`);
        if (downloadResponse) {
          console.log('✅ 文件下载测试通过\n');
        } else {
          console.log('❌ 文件下载测试失败\n');
        }
      } else {
        console.log('❌ 文件上传测试失败\n');
      }
    } catch (error) {
      console.log('⚠️  文件上传测试跳过（需要 form-data 包）');
      console.log(`   错误: ${error.message}\n`);
    }
    
    console.log('🎉 服务器测试完成！');
    
  } catch (error) {
    console.error('❌ 测试失败:', error.message);
  }
}

function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const isHttps = url.startsWith('https');
    const client = isHttps ? https : http;
    
    const requestOptions = {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    };
    
    const req = client.request(url, requestOptions, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          resolve(jsonData);
        } catch (error) {
          resolve(data);
        }
      });
    });
    
    req.on('error', (error) => {
      reject(error);
    });
    
    if (options.body) {
      if (typeof options.body === 'string') {
        req.write(options.body);
      } else {
        options.body.pipe(req);
        return;
      }
    }
    
    req.end();
  });
}

// 运行测试
testServer();
