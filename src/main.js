const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs/promises');
const mammoth = require('mammoth');
const pdfParse = require('pdf-parse');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 900,
    minHeight: 620,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#171717', symbolColor: '#f5f5f4', height: 40 },
    backgroundColor: '#171717',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer/index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

function keyFile() {
  return path.join(app.getPath('userData'), 'claude-api-key.enc');
}

ipcMain.handle('settings:save-key', async (_event, apiKey) => {
  if (!apiKey) {
    await fs.rm(keyFile(), { force: true });
    return { ok: true };
  }
  if (!safeStorageAvailable()) throw new Error('Güvenli anahtar depolama bu cihazda kullanılamıyor.');
  await fs.writeFile(keyFile(), safeStorage().encryptString(apiKey.trim()));
  return { ok: true };
});

ipcMain.handle('settings:read-key', async () => {
  if (!safeStorageAvailable()) return '';
  try {
    return safeStorage().decryptString(await fs.readFile(keyFile()));
  } catch {
    return '';
  }
});

function safeStorageAvailable() {
  return app.isReady() && require('electron').safeStorage.isEncryptionAvailable();
}

function safeStorage() {
  return require('electron').safeStorage;
}

ipcMain.handle('files:pick', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'openDirectory', 'multiSelections'],
    title: 'Claude için dosyaları seç',
    filters: [{ name: 'Desteklenen dosyalar', extensions: ['txt', 'md', 'csv', 'json', 'js', 'ts', 'tsx', 'jsx', 'html', 'css', 'py', 'java', 'c', 'cpp', 'cs', 'go', 'rs', 'pdf', 'docx'] }]
  });
  if (result.canceled) return [];
  return result.filePaths;
});

async function walkDirectory(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walkDirectory(fullPath));
    else files.push(fullPath);
  }
  return files;
}

async function extractFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.pdf') {
    const data = await pdfParse(await fs.readFile(filePath));
    return data.text;
  }
  if (ext === '.docx') {
    const data = await mammoth.extractRawText({ path: filePath });
    return data.value;
  }
  return fs.readFile(filePath, 'utf8');
}

ipcMain.handle('files:read', async (_event, selections) => {
  const supported = new Set(['.txt', '.md', '.csv', '.json', '.js', '.ts', '.tsx', '.jsx', '.html', '.css', '.py', '.java', '.c', '.cpp', '.cs', '.go', '.rs', '.pdf', '.docx']);
  let filePaths = [];
  for (const selection of selections) {
    const stat = await fs.stat(selection);
    if (stat.isDirectory()) filePaths.push(...await walkDirectory(selection));
    else filePaths.push(selection);
  }

  const files = [];
  for (const filePath of filePaths) {
    if (!supported.has(path.extname(filePath).toLowerCase())) continue;
    const stat = await fs.stat(filePath);
    if (stat.size > 5 * 1024 * 1024) continue;
    try {
      let content = await extractFile(filePath);
      if (content.length > 300000) content = content.slice(0, 300000) + '\n\n[Dosya Claude için 300.000 karaktere kırpıldı.]';
      files.push({ name: filePath, content });
    } catch (error) {
      files.push({ name: filePath, content: '', error: error.message });
    }
  }
  return files;
});

ipcMain.handle('claude:send', async (_event, { apiKey, model, prompt, files }) => {
  if (!apiKey) throw new Error('Önce ayarlardan Claude API anahtarını gir.');

  const fileContext = files.map(file => {
    const safeName = file.name.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
    return `\n\n<file name="${safeName}">\n${file.content}\n</file>`;
  }).join('');
  const body = {
    model,
    max_tokens: 4096,
    messages: [{
      role: 'user',
      content: `${prompt}\n\n${fileContext || 'Ek dosya bulunmuyor.'}`
    }]
  };

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify(body)
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || `Claude isteği başarısız: ${response.status}`);
  }
  return data.content?.map(block => block.type === 'text' ? block.text : '').join('\n') || '';
});

ipcMain.handle('export:markdown', async (_event, content) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Analizi dışa aktar',
    defaultPath: `claude-analiz-${new Date().toISOString().slice(0, 10)}.md`,
    filters: [{ name: 'Markdown', extensions: ['md'] }]
  });
  if (result.canceled) return false;
  await fs.writeFile(result.filePath, content, 'utf8');
  return true;
});

ipcMain.handle('app:open-link', async (_event, url) => {
  await shell.openExternal(url);
});
